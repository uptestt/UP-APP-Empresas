import { Router } from "express";
import { Pool } from "pg";
import { logger } from "../lib/logger";
import { supabaseAdmin } from "../lib/supabaseAdmin";

const router = Router();

// Run the migration once to add columns to product_extras
router.post("/migrate/product-extras", async (_req, res) => {
  const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";

  const pool = new Pool({
    connectionString: `postgresql://postgres.kvxdegmegjiouizxqkuq:${serviceRoleKey}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`,
    ssl: { rejectUnauthorized: false },
  });

  try {
    const client = await pool.connect();
    const queries = [
      `ALTER TABLE product_extras ADD COLUMN IF NOT EXISTS type text DEFAULT 'adicional' NOT NULL`,
      `ALTER TABLE product_extras ADD COLUMN IF NOT EXISTS image_url text`,
      `ALTER TABLE product_extras ADD COLUMN IF NOT EXISTS in_stock boolean DEFAULT true NOT NULL`,
    ];
    const results: string[] = [];
    for (const sql of queries) {
      try {
        await client.query(sql);
        results.push(`OK: ${sql.slice(0, 70)}`);
      } catch (e: any) {
        results.push(`ERR: ${sql.slice(0, 70)} → ${e.message}`);
      }
    }
    client.release();
    await pool.end();
    logger.info({ results }, "Migration done");
    res.json({ ok: true, results });
  } catch (err: any) {
    await pool.end().catch(() => {});
    logger.error({ err }, "Migration connection error");
    res.status(500).json({ error: err.message });
  }
});

// Add video columns to stories table — direct DB connection
router.post("/migrate/stories-video", async (_req, res) => {
  const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";

  // Try direct connection first (not pooler)
  const pool = new Pool({
    connectionString: `postgresql://postgres:${serviceRoleKey}@db.kvxdegmegjiouizxqkuq.supabase.co:5432/postgres`,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
  });

  try {
    const client = await pool.connect();
    const queries = [
      `ALTER TABLE stories ADD COLUMN IF NOT EXISTS video_url text`,
      `ALTER TABLE stories ADD COLUMN IF NOT EXISTS media_type text DEFAULT 'image'`,
      `ALTER TABLE stories ADD COLUMN IF NOT EXISTS duration_sec integer`,
    ];
    const results: string[] = [];
    for (const sql of queries) {
      try {
        await client.query(sql);
        results.push(`OK: ${sql.slice(0, 70)}`);
      } catch (e: any) {
        results.push(`ERR: ${sql.slice(0, 70)} → ${e.message}`);
      }
    }
    client.release();
    await pool.end();
    logger.info({ results }, "Stories migration done");
    res.json({ ok: true, results });
  } catch (err: any) {
    await pool.end().catch(() => {});
    logger.error({ err }, "Stories migration connection error");

    // Fallback: verify via supabaseAdmin if columns already exist
    const { error: checkErr } = await supabaseAdmin
      .from("stories")
      .select("id, video_url, media_type, duration_sec")
      .limit(1);

    if (!checkErr) {
      res.json({ ok: true, results: ["Columns already exist"], skipped: true });
    } else {
      res.status(500).json({ error: err.message, hint: "Run migration manually in Supabase SQL Editor" });
    }
  }
});

export default router;
