-- ============================================================
-- CORREÇÃO: itens de pedidos e acesso a motoristas
-- Execute no SQL Editor do Supabase (dashboard.supabase.com)
-- → Seu projeto → SQL Editor → New Query → Cole e Execute
-- ============================================================

-- 1. Habilitar RLS nas tabelas de itens (seguro re-executar)
ALTER TABLE public.order_items       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_extras ENABLE ROW LEVEL SECURITY;

-- 2. Política para order_items:
--    O dono do restaurante vê todos os itens dos pedidos do seu restaurante
DROP POLICY IF EXISTS "order_items: restaurant owner" ON public.order_items;
CREATE POLICY "order_items: restaurant owner" ON public.order_items
  FOR ALL USING (
    order_id IN (
      SELECT o.id FROM public.orders o
      JOIN public.restaurants r ON r.id = o.restaurant_id
      WHERE r.user_id = auth.uid()
    )
  );

-- 3. Política para order_item_extras:
--    Segue a mesma cadeia order_item → order → restaurant
DROP POLICY IF EXISTS "order_item_extras: restaurant owner" ON public.order_item_extras;
CREATE POLICY "order_item_extras: restaurant owner" ON public.order_item_extras
  FOR ALL USING (
    order_item_id IN (
      SELECT oi.id FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      JOIN public.restaurants r ON r.id = o.restaurant_id
      WHERE r.user_id = auth.uid()
    )
  );

-- 4. Política para users:
--    Além do próprio perfil, o dono do restaurante pode ler
--    dados de qualquer usuário que seja motorista de seus pedidos
DROP POLICY IF EXISTS "users: own row" ON public.users;
CREATE POLICY "users: own row" ON public.users
  FOR ALL USING (id = auth.uid());

DROP POLICY IF EXISTS "users: driver lookup" ON public.users;
CREATE POLICY "users: driver lookup" ON public.users
  FOR SELECT USING (
    id IN (
      SELECT o.driver_id FROM public.orders o
      JOIN public.restaurants r ON r.id = o.restaurant_id
      WHERE r.user_id = auth.uid()
        AND o.driver_id IS NOT NULL
    )
  );

-- ============================================================
-- FIM — Volte ao app e atualize a tela de pedidos
-- ============================================================
