import { supabase } from './supabase';
import { ProductExtra } from './extrasService';

export interface Product {
  id: string;
  restaurant_id: string;
  name: string;
  description?: string;
  price: number;
  image_url?: string;
  category?: string;
  active: boolean;
  product_type?: 'normal' | 'opcoes';
  created_at?: string;
  product_extras?: ProductExtra[];
}

export async function fetchProducts(restaurantId: string) {
  const { data, error } = await supabase
    .from('products')
    .select('*, product_extras(id, name, price, type)')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: true });
  return { data: data as Product[] | null, error };
}

export async function createProduct(product: Omit<Product, 'id' | 'created_at'>) {
  const payload: Record<string, unknown> = { ...product };
  const { data, error } = await supabase
    .from('products')
    .insert(payload)
    .select()
    .single();
  if (error?.message?.includes('product_type')) {
    const { product_type: _ignored, ...fallback } = payload as Record<string, unknown>;
    const { data: d2, error: e2 } = await supabase.from('products').insert(fallback).select().single();
    return { data: d2 as Product | null, error: e2 };
  }
  return { data: data as Product | null, error };
}

export async function updateProduct(id: string, updates: Partial<Product>) {
  const { data, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error?.message?.includes('product_type')) {
    const { product_type: _ignored, ...fallback } = updates as Record<string, unknown>;
    const { data: d2, error: e2 } = await supabase.from('products').update(fallback).eq('id', id).select().single();
    return { data: d2 as Product | null, error: e2 };
  }
  return { data: data as Product | null, error };
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from('products').delete().eq('id', id);
  return { error };
}
