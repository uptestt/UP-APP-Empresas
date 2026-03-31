import { supabase } from './supabase';

export type ExtraType = 'adicional' | 'opcao';

export interface ProductExtra {
  id: string;
  product_id: string;
  name: string;
  price: number;
  type: ExtraType;
  image_url?: string | null;
  in_stock: boolean;
  created_at?: string;
}

// Track whether the new columns (type, image_url, in_stock) exist
let columnsChecked = false;
let hasNewColumns = false;

async function checkColumns(): Promise<boolean> {
  if (columnsChecked) return hasNewColumns;
  const { error } = await supabase
    .from('product_extras')
    .select('id,type,image_url,in_stock')
    .limit(0);
  hasNewColumns = !error;
  columnsChecked = true;
  return hasNewColumns;
}

export async function resetColumnCache() {
  columnsChecked = false;
}

export async function fetchExtras(productId: string) {
  const newCols = await checkColumns();

  const selectFields = newCols
    ? 'id,product_id,name,price,type,image_url,in_stock,created_at'
    : 'id,product_id,name,price,created_at';

  const { data, error } = await supabase
    .from('product_extras')
    .select(selectFields)
    .eq('product_id', productId)
    .order('created_at', { ascending: true });

  const normalized = (data || []).map((e: any) => ({
    ...e,
    type: (e.type as ExtraType) || 'adicional',
    in_stock: e.in_stock !== false,
    image_url: e.image_url || null,
  }));

  return { data: normalized as ProductExtra[], error };
}

export async function createExtra(extra: Omit<ProductExtra, 'id' | 'created_at'>) {
  const newCols = await checkColumns();

  const payload: Record<string, any> = {
    product_id: extra.product_id,
    name: extra.name,
    price: extra.price,
  };

  if (newCols) {
    payload.type = extra.type || 'adicional';
    payload.in_stock = extra.in_stock !== false;
    if (extra.image_url) payload.image_url = extra.image_url;
  }

  return await supabase.from('product_extras').insert(payload).select().single();
}

export async function updateExtra(id: string, updates: Partial<ProductExtra>) {
  const newCols = await checkColumns();

  const payload: Record<string, any> = {};
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.price !== undefined) payload.price = updates.price;

  if (newCols) {
    if (updates.type !== undefined) payload.type = updates.type;
    if (updates.image_url !== undefined) payload.image_url = updates.image_url;
    if (updates.in_stock !== undefined) payload.in_stock = updates.in_stock;
  }

  return await supabase.from('product_extras').update(payload).eq('id', id).select().single();
}

export async function toggleExtraStock(id: string, in_stock: boolean) {
  const newCols = await checkColumns();
  if (!newCols) return { error: null };
  return await supabase.from('product_extras').update({ in_stock }).eq('id', id);
}

export async function deleteExtra(id: string) {
  return await supabase.from('product_extras').delete().eq('id', id);
}
