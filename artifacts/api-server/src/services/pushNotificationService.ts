import { createClient } from "@supabase/supabase-js";
import { logger } from "../lib/logger";

const SUPABASE_URL = "https://kvxdegmegjiouizxqkuq.supabase.co";
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

const supabase = createClient(SUPABASE_URL, process.env["SUPABASE_SERVICE_ROLE_KEY"] || "");

async function sendExpoPush(tokens: string[], title: string, body: string, data?: Record<string, unknown>) {
  const messages = tokens.map((token) => ({
    to: token,
    title,
    body,
    data: data || {},
    sound: "new-order.wav",
    channelId: "orders",
    priority: "high",
    badge: 1,
  }));

  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });
    const json = await res.json();
    logger.info({ json }, "Expo push sent");
  } catch (err) {
    logger.error({ err }, "Failed to send Expo push");
  }
}

interface NewOrderPayload {
  id?: string;
  restaurant_id?: string;
  order_number?: number;
  order_items?: Array<{ quantity?: number; products?: { name?: string } }>;
}

export async function sendNewOrderNotification(restaurantId: string, order: NewOrderPayload) {
  // Look up the restaurant owner using user_id (not owner_id)
  const { data: restaurant } = await supabase
    .from("restaurants")
    .select("user_id")
    .eq("id", restaurantId)
    .single();

  if (!restaurant?.user_id) {
    logger.warn({ restaurantId }, "No user_id found for restaurant — skipping push");
    return;
  }

  const { data: ownerTokens } = await supabase
    .from("push_tokens")
    .select("token")
    .eq("user_id", restaurant.user_id);

  const tokenList = (ownerTokens || []).map((t: { token: string }) => t.token).filter(Boolean);
  if (!tokenList.length) return;

  // Build detail line — no monetary value
  const items = order.order_items ?? [];
  const itemCount = items.reduce((acc, it) => acc + (it.quantity ?? 1), 0);
  const firstItem = items[0]?.products?.name;
  const detailLine = firstItem
    ? `${firstItem}${itemCount > 1 ? ` + ${itemCount - 1} item${itemCount - 1 !== 1 ? "s" : ""}` : ""}`
    : `${itemCount > 0 ? `${itemCount} item${itemCount !== 1 ? "s" : ""}` : "Novo pedido recebido"}`;

  const orderCode = order.id ? order.id.slice(0, 8).toUpperCase() : "";
  const orderLabel = order.order_number ? `#${order.order_number}` : orderCode ? `#${orderCode}` : "";

  await sendExpoPush(
    tokenList,
    `Novo Pedido${orderLabel ? ` ${orderLabel}` : ""}`,
    detailLine,
    { restaurantId, type: "new_order", orderId: order.id }
  );
}

export function startOrderNotificationListener() {
  const channel = supabase
    .channel("server-order-watcher")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "orders" },
      async (payload) => {
        const order = payload.new as NewOrderPayload;
        if (!order.restaurant_id) return;
        logger.info({ orderId: order.id }, "New order detected, sending push");

        // Fetch full order with items for rich notification
        const { data: fullOrder } = await supabase
          .from("orders")
          .select("id, order_number, restaurant_id, order_items(quantity, products(name))")
          .eq("id", order.id)
          .single();

        await sendNewOrderNotification(order.restaurant_id, fullOrder ?? order);
      }
    )
    .subscribe((status) => {
      logger.info({ status }, "Order notification listener status");
    });

  return channel;
}
