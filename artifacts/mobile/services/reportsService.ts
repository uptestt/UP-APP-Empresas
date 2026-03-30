import { supabase } from './supabase';
import { OrderItem, OrderItemExtra } from './ordersService';
export type { OrderItemExtra };

export interface ReportOrder {
  id: string;
  restaurant_id: string;
  status: string;
  total: number;
  delivery_fee?: number;
  delivery_address?: string;
  payment_method?: string;
  created_at?: string;
  accepted_at?: string;
  estimated_minutes?: number;
  order_items?: OrderItem[];
}

export interface DailyEarnings {
  gross: number;
  net: number;
  fees: number;
  count: number;
}

const REVENUE_STATUSES = ['accepted', 'preparing', 'ready', 'delivering', 'delivered'];

export async function fetchAllOrders(restaurantId: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*, products(name), order_item_extras(name, price))')
    .eq('restaurant_id', restaurantId)
    .order('id', { ascending: false });
  if (error) console.error('[Reports] fetchAllOrders error:', error.message);
  return { data: data as ReportOrder[] | null, error };
}

export async function fetchTodayEarnings(restaurantId: string): Promise<{ data: DailyEarnings; error: any }> {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from('orders')
    .select('total, delivery_fee, status')
    .eq('restaurant_id', restaurantId)
    .in('status', REVENUE_STATUSES)
    .gte('created_at', todayStart.toISOString());

  if (error) {
    console.error('[Reports] fetchTodayEarnings error:', error.message);
    return { data: { gross: 0, net: 0, fees: 0, count: 0 }, error };
  }

  const rows = (data || []) as { total: number; delivery_fee?: number; status: string }[];
  const gross = rows.reduce((s, r) => s + Number(r.total), 0);
  const fees = rows.reduce((s, r) => s + Number(r.delivery_fee || 0), 0);

  return {
    data: { gross, net: gross - fees, fees, count: rows.length },
    error: null,
  };
}
