-- ============================================================
-- UP Empresas — Schema Completo do Supabase
-- Execute este script no SQL Editor do Supabase
-- (https://supabase.com/dashboard → SQL Editor)
-- ============================================================

-- ============================================================
-- 1. TABELA: users (perfil do dono do restaurante)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.users (
  id        uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name      text NOT NULL DEFAULT '',
  email     text NOT NULL DEFAULT '',
  phone     text,
  role      text NOT NULL DEFAULT 'restaurant',
  status    text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Gatilho: cria o perfil automaticamente ao criar uma conta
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
-- 2. TABELA: restaurants
-- ============================================================
CREATE TABLE IF NOT EXISTS public.restaurants (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        text NOT NULL,
  description text,
  address     text,
  banner_url  text,
  latitude    double precision,
  longitude   double precision,
  status      text NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
  is_open     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS restaurants_user_id_idx ON public.restaurants(user_id);

-- ============================================================
-- 3. TABELA: products (itens do cardápio)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.products (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name          text NOT NULL,
  description   text,
  price         numeric(10,2) NOT NULL DEFAULT 0,
  image_url     text,
  category      text,
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_restaurant_id_idx ON public.products(restaurant_id);

-- ============================================================
-- 4. TABELA: product_extras (adicionais dos produtos)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.product_extras (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name       text NOT NULL,
  price      numeric(10,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_extras_product_id_idx ON public.product_extras(product_id);

-- ============================================================
-- 5. TABELA: orders (pedidos — fonte dos dados financeiros)
--
--   Receita Bruta   = SUM(total)         WHERE status IN (accepted, preparing, ready, delivering)
--   Taxa de Entrega = SUM(delivery_fee)  WHERE status IN (...)
--   Receita Líquida = Bruta - Taxas
--   Ticket Médio    = Bruta / COUNT(*)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id     uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  status            text NOT NULL DEFAULT 'pending',
    -- pending | accepted | preparing | ready | delivering | cancelled
  total             numeric(10,2) NOT NULL DEFAULT 0,
  delivery_fee      numeric(10,2) NOT NULL DEFAULT 0,
  accepted_at       timestamptz,
  estimated_minutes integer,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_restaurant_id_idx ON public.orders(restaurant_id);
CREATE INDEX IF NOT EXISTS orders_status_idx        ON public.orders(status);
CREATE INDEX IF NOT EXISTS orders_created_at_idx    ON public.orders(created_at);

-- ============================================================
-- 6. TABELA: order_items (itens de cada pedido)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.order_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  quantity   integer NOT NULL DEFAULT 1,
  price      numeric(10,2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items(order_id);

-- ============================================================
-- 7. TABELA: order_item_extras (adicionais escolhidos no pedido)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.order_item_extras (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  name          text NOT NULL,
  price         numeric(10,2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS order_item_extras_order_item_id_idx ON public.order_item_extras(order_item_id);

-- ============================================================
-- 8. TABELA: stories (stories do restaurante)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.stories (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  image_url     text NOT NULL,
  title         text,
  expires_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stories_restaurant_id_idx ON public.stories(restaurant_id);

-- ============================================================
-- 9. TABELA: push_tokens (notificações push mobile)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.push_tokens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token      text NOT NULL,
  platform   text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- ============================================================
-- RLS (Row Level Security) — cada restaurante só vê os próprios dados
-- ============================================================

ALTER TABLE public.users           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_extras  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_extras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens     ENABLE ROW LEVEL SECURITY;

-- users: cada usuário lê/edita só o seu próprio perfil
DROP POLICY IF EXISTS "users: own row" ON public.users;
CREATE POLICY "users: own row" ON public.users
  USING (id = auth.uid());

-- restaurants: dono lê e edita o próprio restaurante
DROP POLICY IF EXISTS "restaurants: owner" ON public.restaurants;
CREATE POLICY "restaurants: owner" ON public.restaurants
  USING (user_id = auth.uid());

-- products: dono do restaurante gerencia os próprios produtos
DROP POLICY IF EXISTS "products: restaurant owner" ON public.products;
CREATE POLICY "products: restaurant owner" ON public.products
  USING (
    restaurant_id IN (
      SELECT id FROM public.restaurants WHERE user_id = auth.uid()
    )
  );

-- product_extras: via produto do restaurante do usuário
DROP POLICY IF EXISTS "product_extras: restaurant owner" ON public.product_extras;
CREATE POLICY "product_extras: restaurant owner" ON public.product_extras
  USING (
    product_id IN (
      SELECT p.id FROM public.products p
      JOIN public.restaurants r ON r.id = p.restaurant_id
      WHERE r.user_id = auth.uid()
    )
  );

-- orders: dono do restaurante vê/edita os próprios pedidos
DROP POLICY IF EXISTS "orders: restaurant owner" ON public.orders;
CREATE POLICY "orders: restaurant owner" ON public.orders
  USING (
    restaurant_id IN (
      SELECT id FROM public.restaurants WHERE user_id = auth.uid()
    )
  );

-- order_items: via pedidos do restaurante do usuário
DROP POLICY IF EXISTS "order_items: restaurant owner" ON public.order_items;
CREATE POLICY "order_items: restaurant owner" ON public.order_items
  USING (
    order_id IN (
      SELECT o.id FROM public.orders o
      JOIN public.restaurants r ON r.id = o.restaurant_id
      WHERE r.user_id = auth.uid()
    )
  );

-- order_item_extras: via order_items do restaurante do usuário
DROP POLICY IF EXISTS "order_item_extras: restaurant owner" ON public.order_item_extras;
CREATE POLICY "order_item_extras: restaurant owner" ON public.order_item_extras
  USING (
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
  USING (
    restaurant_id IN (
      SELECT id FROM public.restaurants WHERE user_id = auth.uid()
    )
  );

-- push_tokens: cada usuário gerencia o próprio token
DROP POLICY IF EXISTS "push_tokens: own row" ON public.push_tokens;
CREATE POLICY "push_tokens: own row" ON public.push_tokens
  USING (user_id = auth.uid());

-- ============================================================
-- Realtime — habilita updates em tempo real nas tabelas críticas
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurants;

-- ============================================================
-- FIM DO SCRIPT
-- ============================================================
