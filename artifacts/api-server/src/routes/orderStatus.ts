import { Router } from "express";
import { createClient } from "@supabase/supabase-js";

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

  const { error } = await supabase
    .from("orders")
    .update(updatePayload)
    .eq("id", orderId);

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json({ success: true });
});

export default router;
