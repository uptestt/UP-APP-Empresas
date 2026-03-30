import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabaseAdmin';

const router = Router();

router.get('/order-extras', async (req, res) => {
  const { orderIds } = req.query;

  if (!orderIds) {
    return res.status(400).json({ error: 'orderIds query param required' });
  }

  const ids: string[] = Array.isArray(orderIds)
    ? (orderIds as string[])
    : String(orderIds).split(',').filter(Boolean);

  if (ids.length === 0) {
    return res.json({ data: [] });
  }

  // 1. Get order_items for these orders (bypassing RLS with service role)
  const { data: items, error: itemsError } = await supabaseAdmin
    .from('order_items')
    .select('id, order_id, product_id, quantity, price')
    .in('order_id', ids);

  if (itemsError) {
    return res.status(500).json({ error: itemsError.message });
  }

  if (!items || items.length === 0) {
    return res.json({ data: [] });
  }

  const itemIds = items.map((i: any) => i.id);

  // 2. Get order_item_extras for those items (bypassing RLS)
  const { data: extras, error: extrasError } = await supabaseAdmin
    .from('order_item_extras')
    .select('*')
    .in('order_item_id', itemIds);

  if (extrasError) {
    return res.status(500).json({ error: extrasError.message, hint: 'check order_item_id column name' });
  }

  return res.json({ data: extras || [] });
});

export default router;
