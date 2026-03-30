import { supabase } from './supabase';

export interface ProductExtra {
  id: string;
  product_id: string;
  name: string;
  price: number;
  created_at?: string;
}

export async function fetchExtras(productId: string) {
  const { data, error } = await supabase
    .from('product_extras')
    .select('*')
    .eq('product_id', productId)
    .order('id', { ascending: true });
  return { data: data as ProductExtra[] | null, error };
}

export async function createExtra(extra: Omit<ProductExtra, 'id' | 'created_at'>) {
  return await supabase.from('product_extras').insert(extra).select().single();
}

export async function deleteExtra(id: string) {
  return await supabase.from('product_extras').delete().eq('id', id);
}
