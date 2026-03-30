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

export async function sendNewOrderNotification(restaurantId: string, orderNumber?: number) {
  const { data: tokens, error } = await supabase
    .from("push_tokens")
    .select("token")
    .in(
      "user_id",
      supabase
        .from("restaurants")
        .select("owner_id")
        .eq("id", restaurantId)
    );

  if (error || !tokens?.length) {
    const { data: restaurant } = await supabase
      .from("restaurants")
      .select("owner_id")
      .eq("id", restaurantId)
      .single();

    if (!restaurant?.owner_id) return;

    const { data: ownerTokens } = await supabase
      .from("push_tokens")
      .select("token")
      .eq("user_id", restaurant.owner_id);

    if (!ownerTokens?.length) return;

    const tokenList = ownerTokens.map((t: { token: string }) => t.token).filter(Boolean);
    if (!tokenList.length) return;

    await sendExpoPush(
      tokenList,
      "🍽️ Novo Pedido!",
      orderNumber ? `Pedido #${orderNumber} chegou. Toque para ver.` : "Você recebeu um novo pedido!",
      { restaurantId, type: "new_order" }
    );
    return;
  }

  const tokenList = tokens.map((t: { token: string }) => t.token).filter(Boolean);
  if (!tokenList.length) return;

  await sendExpoPush(
    tokenList,
    "🍽️ Novo Pedido!",
    orderNumber ? `Pedido #${orderNumber} chegou. Toque para ver.` : "Você recebeu um novo pedido!",
    { restaurantId, type: "new_order" }
  );
}

export function startOrderNotificationListener() {
  const channel = supabase
    .channel("server-order-watcher")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "orders" },
      async (payload) => {
        const order = payload.new as { restaurant_id?: string; id?: string; order_number?: number };
        if (!order.restaurant_id) return;
        logger.info({ orderId: order.id }, "New order detected, sending push");
        await sendNewOrderNotification(order.restaurant_id, order.order_number);
      }
    )
    .subscribe((status) => {
      logger.info({ status }, "Order notification listener status");
    });

  return channel;
}
