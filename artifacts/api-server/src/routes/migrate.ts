import { Router } from "express";
import { Pool } from "pg";
import { logger } from "../lib/logger";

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

export default router;
