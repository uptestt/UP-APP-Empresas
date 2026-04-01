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
  user_id?: string;
  client_phone?: string;
  client_name?: string;
  created_at: string;
  status: 'pending' | 'preparing' | 'ready' | 'delivering' | 'delivered' | 'cancelled';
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
  preparing: 1,
  ready: 2,
  delivering: 3,
  cancelled: 4,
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

  // 2. Fetch order_items (flat) + drivers + client phones in parallel
  const [itemsRes, driversRes, clientsRes] = await Promise.all([
    orderIds.length > 0
      ? supabase.from('order_items').select('*').in('order_id', orderIds)
      : Promise.resolve({ data: [] as any[], error: null }),
    (() => {
      const ids = [...new Set(ordersRaw.map((o: any) => o.driver_id).filter(Boolean))];
      return ids.length > 0
        ? supabase.from('users').select('id, name, email, phone').in('id', ids)
        : Promise.resolve({ data: [] as any[], error: null });
    })(),
    (() => {
      const ids = [...new Set(ordersRaw.map((o: any) => o.user_id).filter(Boolean))];
      return ids.length > 0
        ? supabase.from('users').select('id, name, phone').in('id', ids)
        : Promise.resolve({ data: [] as any[], error: null });
    })(),
  ]);

  const items: any[] = itemsRes.data || [];

  const itemIds = items.map((i: any) => i.id);

  // 3. Fetch product names + extras via API server (service role — bypasses RLS)
  const apiDomain = process.env['EXPO_PUBLIC_DOMAIN'] || '';
  const apiBase = apiDomain ? `https://${apiDomain}/api` : '/api';

  const [productsRes, extrasApiRes] = await Promise.all([
    (() => {
      const ids = [...new Set(items.map((i: any) => i.product_id).filter(Boolean))];
      return ids.length > 0
        ? supabase.from('products').select('id, name').in('id', ids)
        : Promise.resolve({ data: [] as any[] });
    })(),
    orderIds.length > 0
      ? fetch(`${apiBase}/order-extras?orderIds=${orderIds.join(',')}`)
          .then(r => r.json())
          .catch(() => ({ data: [] }))
      : Promise.resolve({ data: [] }),
  ]);

  const productMap: Record<string, string> = {};
  (productsRes.data || []).forEach((p: any) => { productMap[p.id] = p.name; });

  const extrasRaw: any[] = extrasApiRes.data || [];

  // Build extras map keyed by order_item_id
  const extrasByItemId: Record<string, any[]> = {};
  extrasRaw.forEach((ex: any) => {
    const key = ex.order_item_id || ex.item_id;
    if (key) {
      if (!extrasByItemId[key]) extrasByItemId[key] = [];
      extrasByItemId[key].push(ex);
    }
  });

  // 4. Build items map keyed by order_id
  const itemsMap: Record<string, any[]> = {};
  items.forEach((item: any) => {
    if (!itemsMap[item.order_id]) itemsMap[item.order_id] = [];
    itemsMap[item.order_id].push({
      ...item,
      products: { name: productMap[item.product_id] || 'Produto' },
      order_item_extras: extrasByItemId[item.id] || [],
    });
  });

  // 5. Build driver map + client map
  const driverMap: Record<string, Driver> = {};
  (driversRes.data || []).forEach((d: any) => { driverMap[d.id] = d; });

  const clientMap: Record<string, { phone?: string; name?: string }> = {};
  (clientsRes.data || []).forEach((u: any) => { clientMap[u.id] = { phone: u.phone, name: u.name }; });

  // 6. Merge everything
  const orders = ordersRaw.map((o: any) => ({
    ...o,
    order_items: itemsMap[o.id] || [],
    driver: o.driver_id ? driverMap[o.driver_id] : undefined,
    client_phone: o.user_id ? (clientMap[o.user_id]?.phone || undefined) : undefined,
    client_name: o.user_id ? (clientMap[o.user_id]?.name || undefined) : undefined,
  })) as Order[];

  return { data: orders, error: null };
}

/** Fetches a single order with full items + extras — used when a real-time INSERT arrives */
export async function fetchSingleOrder(orderId: string): Promise<Order | null> {
  const { data: orderRaw } = await supabase.from('orders').select('*').eq('id', orderId).single();
  if (!orderRaw) return null;

  const apiDomain = process.env['EXPO_PUBLIC_DOMAIN'] || '';
  const apiBase = apiDomain ? `https://${apiDomain}/api` : '/api';

  const [itemsRes, productsRes, extrasApiRes] = await Promise.all([
    supabase.from('order_items').select('*').eq('order_id', orderId),
    supabase.from('products').select('id, name'),
    fetch(`${apiBase}/order-extras?orderIds=${orderId}`).then(r => r.json()).catch(() => ({ data: [] })),
  ]);

  const items: any[] = itemsRes.data || [];
  const productMap: Record<string, string> = {};
  (productsRes.data || []).forEach((p: any) => { productMap[p.id] = p.name; });

  const extrasByItemId: Record<string, any[]> = {};
  ((extrasApiRes as any).data || []).forEach((ex: any) => {
    const key = ex.order_item_id || ex.item_id;
    if (key) {
      if (!extrasByItemId[key]) extrasByItemId[key] = [];
      extrasByItemId[key].push(ex);
    }
  });

  const order_items = items.map((item: any) => ({
    ...item,
    products: { name: productMap[item.product_id] || 'Produto' },
    order_item_extras: extrasByItemId[item.id] || [],
  }));

  return { ...orderRaw, order_items } as Order;
}

const getApiBase = () => {
  const domain = process.env['EXPO_PUBLIC_DOMAIN'] || '';
  return domain ? `https://${domain}/api` : '/api';
};

export async function updateOrderStatus(
  orderId: string,
  status: string,
  extra?: { accepted_at?: string; estimated_minutes?: number }
) {
  try {
    const res = await fetch(`${getApiBase()}/order-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, status, ...extra }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { error: { message: text } };
    }
    return { error: null };
  } catch (e: unknown) {
    return { error: { message: e instanceof Error ? e.message : 'Network error' } };
  }
}

export async function updateOrderExtras(orderId: string, extra: { accepted_at?: string; estimated_minutes?: number }) {
  try {
    const res = await fetch(`${getApiBase()}/order-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, ...extra }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { error: { message: text } };
    }
    return { error: null };
  } catch (e: unknown) {
    return { error: { message: e instanceof Error ? e.message : 'Network error' } };
  }
}
