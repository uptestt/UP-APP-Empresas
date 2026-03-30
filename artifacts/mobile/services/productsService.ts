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
  created_at?: string;
  product_extras?: ProductExtra[];
}

export async function fetchProducts(restaurantId: string) {
  const { data, error } = await supabase
    .from('products')
    .select('*, product_extras(id, name, price)')
    .eq('restaurant_id', restaurantId)
    .order('id', { ascending: true });
  return { data: data as Product[] | null, error };
}

export async function createProduct(product: Omit<Product, 'id' | 'created_at'>) {
  const { data, error } = await supabase
    .from('products')
    .insert(product)
    .select()
    .single();
  return { data: data as Product | null, error };
}

export async function updateProduct(id: string, updates: Partial<Product>) {
  const { data, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  return { data: data as Product | null, error };
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from('products').delete().eq('id', id);
  return { error };
}
