import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL?.startsWith('http')
    ? process.env.EXPO_PUBLIC_SUPABASE_URL
    : 'https://kvxdegmegjiouizxqkuq.supabase.co';

const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.length ?? 0 > 50
    ? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!
    : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2eGRlZ21lZ2ppb3Vpenhxa3VxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NjgzNzksImV4cCI6MjA5MDE0NDM3OX0.1QnDXW6AiH5UrrpqWRfwgLyq5HVFQhpY2fCgGYntUHY';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
