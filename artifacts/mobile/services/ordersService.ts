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
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*, products(name), order_item_extras(name, price))')
    .eq('restaurant_id', restaurantId)
    .not('status', 'in', '("cancelled","delivered")')
    .order('id', { ascending: false });

  if (error || !data) return { data: data as Order[] | null, error };

  const driverIds = [...new Set(data.map((o: any) => o.driver_id).filter(Boolean))];
  let driverMap: Record<string, Driver> = {};
  if (driverIds.length > 0) {
    const { data: drivers } = await supabase
      .from('users')
      .select('id, name, email, phone')
      .in('id', driverIds);
    (drivers || []).forEach((d: any) => { driverMap[d.id] = d; });
  }

  const orders = data.map((o: any) => ({
    ...o,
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
