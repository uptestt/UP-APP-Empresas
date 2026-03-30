-- ============================================================
-- UP Empresas — Apenas o que está faltando no Supabase
-- Todas as tabelas já existem. Este script adiciona:
--   1. Gatilho de criação automática de perfil (users)
--   2. RLS em todas as tabelas
--   3. Realtime para orders e restaurants
-- Execute no SQL Editor do Supabase
-- ============================================================


-- ============================================================
-- 1. GATILHO: cria perfil em "users" ao criar conta no Auth
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.users (id, email, name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();


-- ============================================================
-- 2. HABILITAR RLS em todas as tabelas
-- ============================================================
ALTER TABLE public.users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_extras   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_extras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens      ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 3. POLÍTICAS RLS
-- ============================================================

-- users: cada usuário acessa só o próprio perfil
DROP POLICY IF EXISTS "users: own row" ON public.users;
CREATE POLICY "users: own row" ON public.users
  FOR ALL USING (id = auth.uid());

-- restaurants: dono acessa só o seu restaurante
DROP POLICY IF EXISTS "restaurants: owner" ON public.restaurants;
CREATE POLICY "restaurants: owner" ON public.restaurants
  FOR ALL USING (user_id = auth.uid());

-- products: dono do restaurante gerencia os próprios produtos
DROP POLICY IF EXISTS "products: restaurant owner" ON public.products;
CREATE POLICY "products: restaurant owner" ON public.products
  FOR ALL USING (
    restaurant_id IN (
      SELECT id FROM public.restaurants WHERE user_id = auth.uid()
    )
  );

-- product_extras: via produto → restaurante do usuário
DROP POLICY IF EXISTS "product_extras: restaurant owner" ON public.product_extras;
CREATE POLICY "product_extras: restaurant owner" ON public.product_extras
  FOR ALL USING (
    product_id IN (
      SELECT p.id FROM public.products p
      JOIN public.restaurants r ON r.id = p.restaurant_id
      WHERE r.user_id = auth.uid()
    )
  );

-- orders: dono do restaurante vê/edita os próprios pedidos
DROP POLICY IF EXISTS "orders: restaurant owner" ON public.orders;
CREATE POLICY "orders: restaurant owner" ON public.orders
  FOR ALL USING (
    restaurant_id IN (
      SELECT id FROM public.restaurants WHERE user_id = auth.uid()
    )
  );

-- order_items: via pedido → restaurante do usuário
DROP POLICY IF EXISTS "order_items: restaurant owner" ON public.order_items;
CREATE POLICY "order_items: restaurant owner" ON public.order_items
  FOR ALL USING (
    order_id IN (
      SELECT o.id FROM public.orders o
      JOIN public.restaurants r ON r.id = o.restaurant_id
      WHERE r.user_id = auth.uid()
    )
  );

-- order_item_extras: via order_item → pedido → restaurante do usuário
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

-- stories: dono do restaurante gerencia os próprios stories
DROP POLICY IF EXISTS "stories: restaurant owner" ON public.stories;
CREATE POLICY "stories: restaurant owner" ON public.stories
  FOR ALL USING (
    restaurant_id IN (
      SELECT id FROM public.restaurants WHERE user_id = auth.uid()
    )
  );

-- push_tokens: cada usuário gerencia o próprio token
DROP POLICY IF EXISTS "push_tokens: own row" ON public.push_tokens;
CREATE POLICY "push_tokens: own row" ON public.push_tokens
  FOR ALL USING (user_id = auth.uid());


-- ============================================================
-- 4. REALTIME — updates em tempo real para pedidos e restaurante
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurants;

-- ============================================================
-- FIM
-- ============================================================
