import { supabase } from './supabase';

export interface MenuSection {
  id: string;
  restaurant_id: string;
  name: string;
  emoji: string;
  description?: string;
  image_url?: string;
  sort_order: number;
  active: boolean;
  created_at?: string;
}

export async function fetchSections(restaurantId: string) {
  const { data, error } = await supabase
    .from('menu_sections')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('sort_order', { ascending: true });
  return { data: data as MenuSection[] | null, error };
}

export async function createSection(section: Omit<MenuSection, 'id' | 'created_at'>) {
  const { data, error } = await supabase
    .from('menu_sections')
    .insert(section)
    .select()
    .single();
  return { data: data as MenuSection | null, error };
}

export async function updateSection(id: string, updates: Partial<MenuSection>) {
  const { data, error } = await supabase
    .from('menu_sections')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  return { data: data as MenuSection | null, error };
}

export async function deleteSection(id: string) {
  const { error } = await supabase.from('menu_sections').delete().eq('id', id);
  return { error };
}

export async function reorderSections(sections: { id: string; sort_order: number }[]) {
  const updates = sections.map(({ id, sort_order }) =>
    supabase.from('menu_sections').update({ sort_order }).eq('id', id)
  );
  await Promise.all(updates);
}
