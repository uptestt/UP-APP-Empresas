import { supabase } from './supabase';

export interface Story {
  id: string;
  restaurant_id: string;
  image_url: string;
  title?: string;
  expires_at?: string;
  created_at?: string;
}

export async function fetchStories(restaurantId: string) {
  const { data, error } = await supabase
    .from('stories')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('id', { ascending: false });
  return { data: data as Story[] | null, error };
}

export async function createStory(story: Omit<Story, 'id' | 'created_at'>) {
  const { data, error } = await supabase
    .from('stories')
    .insert(story)
    .select()
    .single();
  return { data: data as Story | null, error };
}

export async function deleteStory(id: string) {
  const { error } = await supabase.from('stories').delete().eq('id', id);
  return { error };
}
