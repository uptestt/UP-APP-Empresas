import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://kvxdegmegjiouizxqkuq.supabase.co';
const serviceRoleKey = process.env['SUPABASE_SERVICE_ROLE_KEY'];

if (!serviceRoleKey) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY environment variable is required');
}

export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
