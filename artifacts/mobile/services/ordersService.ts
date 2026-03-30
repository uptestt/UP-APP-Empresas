import { supabase } from './supabase';

export interface OrderItemExtra {
  name: string;
  price: number;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  price: number;
  products?: { name: string };
  order_item_extras?: OrderItemExtra[];
}

export interface Driver {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface Order {
  id: string;
  restaurant_id: string;
  created_at: string;
  status: 'pending' | 'accepted' | 'preparing' | 'ready' | 'delivering' | 'delivered' | 'cancelled';
  total: number;
  delivery_fee?: number;
  driver_id?: string;
  driver?: Driver;
  accepted_at?: string;
  estimated_minutes?: number;
  order_items?: OrderItem[];
}

const STATUS_PRIORITY: Record<string, number> = {
  pending: 0,
  accepted: 1,
  preparing: 2,
  ready: 3,
  delivering: 4,
  cancelled: 5,
};

export function sortOrders(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => {
    const pa = STATUS_PRIORITY[a.status] ?? 9;
    const pb = STATUS_PRIORITY[b.status] ?? 9;
    if (pa !== pb) return pa - pb;
    return (a.created_at || '').localeCompare(b.created_at || '');
  });
}

export async function fetchOrders(restaurantId: string) {
  // 1. Fetch orders
  const { data: ordersRaw, error } = await supabase
    .from('orders')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .not('status', 'in', '("cancelled","delivered")')
    .order('id', { ascending: false });

  if (error || !ordersRaw) return { data: null, error };

  const orderIds = ordersRaw.map((o: any) => o.id);

  // 2. Fetch order_items (flat) + drivers in parallel
  const [itemsRes, driversRes] = await Promise.all([
    orderIds.length > 0
      ? supabase.from('order_items').select('*').in('order_id', orderIds)
      : Promise.resolve({ data: [] as any[], error: null }),
    (() => {
      const ids = [...new Set(ordersRaw.map((o: any) => o.driver_id).filter(Boolean))];
      return ids.length > 0
        ? supabase.from('users').select('id, name, email, phone').in('id', ids)
        : Promise.resolve({ data: [] as any[], error: null });
    })(),
  ]);

  const items: any[] = itemsRes.data || [];
  console.log('[fetchOrders] items error:', JSON.stringify(itemsRes.error), '| count:', items.length);

  const itemIds = items.map((i: any) => i.id);

  // 3. Fetch product names + extras in parallel (try order_id first, then order_item_id)
  const [productsRes, extrasByOrderRes, extrasByItemRes] = await Promise.all([
    (() => {
      const ids = [...new Set(items.map((i: any) => i.product_id).filter(Boolean))];
      return ids.length > 0
        ? supabase.from('products').select('id, name').in('id', ids)
        : Promise.resolve({ data: [] as any[] });
    })(),
    // Strategy A: order_item_extras has order_id column (denormalized)
    orderIds.length > 0
      ? supabase.from('order_item_extras').select('*').in('order_id', orderIds)
      : Promise.resolve({ data: [] as any[], error: null }),
    // Strategy B: order_item_extras links via order_item_id
    itemIds.length > 0
      ? supabase.from('order_item_extras').select('*').in('order_item_id', itemIds)
      : Promise.resolve({ data: [] as any[], error: null }),
  ]);

  const productMap: Record<string, string> = {};
  (productsRes.data || []).forEach((p: any) => { productMap[p.id] = p.name; });

  console.log('[fetchOrders] extrasByOrder:', extrasByOrderRes.data?.length, 'err:', JSON.stringify(extrasByOrderRes.error));
  console.log('[fetchOrders] extrasByItem:', extrasByItemRes.data?.length, 'err:', JSON.stringify(extrasByItemRes.error));

  // Pick whichever extras query returned data
  const extrasRaw: any[] = (extrasByItemRes.data && extrasByItemRes.data.length > 0)
    ? extrasByItemRes.data
    : (extrasByOrderRes.data || []);

  // Build extras map — key by order_item_id (or item_id) and by order_id as fallback
  const extrasByItemId: Record<string, any[]> = {};
  const extrasByOrderId: Record<string, any[]> = {};
  extrasRaw.forEach((ex: any) => {
    const itemKey = ex.order_item_id || ex.item_id;
    if (itemKey) {
      if (!extrasByItemId[itemKey]) extrasByItemId[itemKey] = [];
      extrasByItemId[itemKey].push(ex);
    }
    const orderKey = ex.order_id;
    if (orderKey) {
      if (!extrasByOrderId[orderKey]) extrasByOrderId[orderKey] = [];
      extrasByOrderId[orderKey].push(ex);
    }
  });

  // 4. Build items map keyed by order_id
  const itemsMap: Record<string, any[]> = {};
  items.forEach((item: any) => {
    if (!itemsMap[item.order_id]) itemsMap[item.order_id] = [];
    const itemExtras = extrasByItemId[item.id] || [];
    itemsMap[item.order_id].push({
      ...item,
      products: { name: productMap[item.product_id] || 'Produto' },
      order_item_extras: itemExtras,
    });
  });

  // 5. Build driver map
  const driverMap: Record<string, Driver> = {};
  (driversRes.data || []).forEach((d: any) => { driverMap[d.id] = d; });

  // 6. Merge everything
  const orders = ordersRaw.map((o: any) => ({
    ...o,
    order_items: itemsMap[o.id] || [],
    driver: o.driver_id ? driverMap[o.driver_id] : undefined,
  })) as Order[];

  return { data: orders, error: null };
}

export async function updateOrderStatus(orderId: string, status: string) {
  return await supabase.from('orders').update({ status }).eq('id', orderId);
}

export async function updateOrderExtras(orderId: string, extra: { accepted_at?: string; estimated_minutes?: number }) {
  return await supabase.from('orders').update(extra).eq('id', orderId);
}
