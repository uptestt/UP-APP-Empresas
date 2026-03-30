import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const supabaseUrl = 'https://kvxdegmegjiouizxqkuq.supabase.co';
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2eGRlZ21lZ2ppb3Vpenhxa3VxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NjgzNzksImV4cCI6MjA5MDE0NDM3OX0.1QnDXW6AiH5UrrpqWRfwgLyq5HVFQhpY2fCgGYntUHY';

// Safe storage that works even in sandboxed iframes (Replit preview)
const safeWebStorage = {
  getItem: (key: string): Promise<string | null> => {
    try {
      return Promise.resolve(localStorage.getItem(key));
    } catch {
      return Promise.resolve(null);
    }
  },
  setItem: (key: string, value: string): Promise<void> => {
    try {
      localStorage.setItem(key, value);
    } catch {}
    return Promise.resolve();
  },
  removeItem: (key: string): Promise<void> => {
    try {
      localStorage.removeItem(key);
    } catch {}
    return Promise.resolve();
  },
};

const storage = Platform.OS === 'web' ? safeWebStorage : AsyncStorage;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
