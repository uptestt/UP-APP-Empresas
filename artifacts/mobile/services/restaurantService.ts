import { supabase } from './supabase';

export async function createRestaurant(data: {
  user_id: string;
  name: string;
  description?: string;
  address?: string;
  status: string;
  is_open: boolean;
}) {
  return await supabase.from('restaurants').insert(data).select().single();
}

export async function updateRestaurant(
  id: string,
  data: Partial<{
    name: string;
    description: string;
    address: string;
    banner_url: string;
    latitude: number;
    longitude: number;
    is_open: boolean;
  }>
) {
  return await supabase.from('restaurants').update(data).eq('id', id);
}

export async function toggleRestaurantOpen(id: string, is_open: boolean) {
  return await supabase.from('restaurants').update({ is_open }).eq('id', id);
}
