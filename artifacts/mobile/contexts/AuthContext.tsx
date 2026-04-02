
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';

export interface Profile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  status?: string;
}

export interface Restaurant {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  address?: string;
  phone?: string;
  category?: string;
  banner_url?: string;
  latitude?: number;
  longitude?: number;
  status: 'pending' | 'approved' | 'rejected' | 'active' | 'ativo' | string;
  is_open: boolean;
}

export function isRestaurantApproved(restaurant: Restaurant | null): boolean {
  if (!restaurant) return false;
  return ['approved', 'active', 'ativo'].includes(restaurant.status);
}

interface RefreshResult {
  data: Restaurant | null;
  error: string | null;
}

interface AuthContextType {
  session: Session | null;
  profile: Profile | null;
  restaurant: Restaurant | null;
  loading: boolean;
  refreshRestaurant: () => Promise<RefreshResult>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();
    setProfile(data || null);
    return data;
  };

  const fetchRestaurant = async (userId: string) => {
    const { data } = await supabase
      .from('restaurants')
      .select('*')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle();
    setRestaurant(data || null);
    return data;
  };

  const refreshRestaurant = async (): Promise<RefreshResult> => {
    if (!session?.user?.id) {
      return { data: null, error: 'sem_sessao' };
    }
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .eq('user_id', session.user.id)
      .limit(1)
      .maybeSingle();
    if (error) {
      return { data: null, error: error.message };
    }
    const rest = (data as Restaurant) || null;
    setRestaurant(rest);
    return { data: rest, error: null };
  };

  const loadUserData = async (userId: string) => {
    await Promise.all([fetchProfile(userId), fetchRestaurant(userId)]);
    setLoading(false);
  };

  useEffect(() => {
    let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
    let loadingTimedOut = false;

    // Safety net: never stay in loading state more than 8 seconds
    const safetyTimer = setTimeout(() => {
      loadingTimedOut = true;
      setLoading(false);
    }, 8000);

    const setupRealtime = (userId: string) => {
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
      realtimeChannel = supabase
        .channel(`restaurant-status-${userId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'restaurants',
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            if (payload.new) {
              setRestaurant(payload.new as Restaurant);
            }
          }
        )
        .subscribe();
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      clearTimeout(safetyTimer);
      setSession(session);
      if (session?.user) {
        loadUserData(session.user.id);
        setupRealtime(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      // TOKEN_REFRESHED only updates the JWT — no user change, no reload needed
      if (event === 'TOKEN_REFRESHED') {
        setSession(newSession);
        return;
      }
      setSession(newSession);
      if (newSession?.user) {
        setLoading(true);
        loadUserData(newSession.user.id);
        setupRealtime(newSession.user.id);
      } else {
        setProfile(null);
        setRestaurant(null);
        setLoading(false);
        if (realtimeChannel) {
          supabase.removeChannel(realtimeChannel);
          realtimeChannel = null;
        }
      }
    });

    return () => {
      subscription.unsubscribe();
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, []);

  return (
    <AuthContext.Provider value={{ session, profile, restaurant, loading, refreshRestaurant }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
