import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { logger } from "../lib/logger";

const router = Router();

const supabase = createClient(
  "https://kvxdegmegjiouizxqkuq.supabase.co",
  process.env["SUPABASE_SERVICE_ROLE_KEY"] || ""
);

router.patch("/order-status", async (req, res) => {
  const { orderId, status, accepted_at, estimated_minutes } = req.body;

  if (!orderId) {
    res.status(400).json({ error: "orderId is required" });
    return;
  }

  const updatePayload: Record<string, unknown> = {};
  if (status) updatePayload.status = status;
  if (accepted_at !== undefined) updatePayload.accepted_at = accepted_at;
  if (estimated_minutes !== undefined) updatePayload.estimated_minutes = estimated_minutes;

  if (Object.keys(updatePayload).length === 0) {
    res.status(400).json({ error: "Nothing to update" });
    return;
  }

  logger.info({ orderId, updatePayload }, "Updating order status");

  const { error, data } = await supabase
    .from("orders")
    .update(updatePayload)
    .eq("id", orderId)
    .select("id, status");

  if (error) {
    logger.error({ error, orderId, updatePayload }, "Failed to update order");
    res.status(500).json({ error: error.message });
    return;
  }

  logger.info({ orderId, data }, "Order updated successfully");
  res.json({ success: true, data });
});

export default router;
