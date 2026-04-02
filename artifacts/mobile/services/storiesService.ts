import { supabase } from './supabase';

export type StoryMedia = 'image' | 'video';

export interface Story {
  id: string;
  restaurant_id: string;
  image_url: string;          // kept for images
  video_url?: string | null;  // new: videos
  media_type?: StoryMedia;    // 'image' | 'video'
  duration_sec?: number | null;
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
  // Try with video fields first; fall back to image-only if columns don't exist
  const { data, error } = await supabase
    .from('stories')
    .insert(story)
    .select()
    .single();

  if (error && error.message?.includes('column') && error.message?.includes('does not exist')) {
    // Schema hasn't been migrated yet — insert image-only fallback
    const { video_url, media_type, duration_sec, ...imageOnly } = story;
    const { data: d2, error: e2 } = await supabase
      .from('stories')
      .insert({ ...imageOnly, image_url: imageOnly.image_url || '' })
      .select()
      .single();
    return { data: d2 as Story | null, error: e2 };
  }

  return { data: data as Story | null, error };
}

export async function deleteStory(id: string) {
  const { error } = await supabase.from('stories').delete().eq('id', id);
  return { error };
}
