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
  // 1. Fetch orders
  const { data: ordersRaw, error } = await supabase
    .from('orders')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('id', { ascending: false });

  if (error) { console.error('[Reports] fetchAllOrders error:', error.message); return { data: null, error }; }
  if (!ordersRaw || ordersRaw.length === 0) return { data: [] as ReportOrder[], error: null };

  // 2. Fetch order_items with extras embedded
  const orderIds = ordersRaw.map((o: any) => o.id);
  const { data: itemsRaw } = await supabase
    .from('order_items')
    .select('*, order_item_extras(name, price)')
    .in('order_id', orderIds);

  const itemList: any[] = itemsRaw || [];

  // 3. Fetch product names
  const productIds = [...new Set(itemList.map((i: any) => i.product_id).filter(Boolean))];
  const { data: productsData } = productIds.length > 0
    ? await supabase.from('products').select('id, name').in('id', productIds)
    : { data: [] as any[] };

  const productMap: Record<string, string> = {};
  (productsData || []).forEach((p: any) => { productMap[p.id] = p.name; });

  // 4. Build items map
  const itemsMap: Record<string, any[]> = {};
  itemList.forEach((item: any) => {
    if (!itemsMap[item.order_id]) itemsMap[item.order_id] = [];
    itemsMap[item.order_id].push({
      ...item,
      products: { name: productMap[item.product_id] || 'Produto' },
      order_item_extras: item.order_item_extras || [],
    });
  });

  // 5. Merge
  const orders = ordersRaw.map((o: any) => ({
    ...o,
    order_items: itemsMap[o.id] || [],
  })) as ReportOrder[];

  return { data: orders, error: null };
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
