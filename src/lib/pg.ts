import { Pool } from "pg";

// ponytail: one pool shared by db.ts and auth.ts — no need for separate connections
declare global {
  var _pgPool: Pool | undefined;
}

export const pool =
  global._pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
  });

if (process.env.NODE_ENV !== "production") global._pgPool = pool;
