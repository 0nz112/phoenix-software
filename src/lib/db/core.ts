import { Pool, types, type PoolClient, type QueryResultRow } from "pg";

// DATE columns stay "YYYY-MM-DD" strings (no timezone shifting).
types.setTypeParser(1082, (v) => v);

/**
 * Database access with three explicit trust levels:
 *   asUser(userId)  → SET LOCAL ROLE phoenix_app + app.user_id  (RLS enforced)  ← default for app code
 *   asPublic()      → SET LOCAL ROLE phoenix_app, no user       (RLS enforced)  ← public website
 *   asSystem()      → owner connection, bypasses RLS            ← ONLY auth internals & cron
 */
export type Db = {
  query<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<T[]>;
  one<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<T | null>;
};

function wrap(client: PoolClient): Db {
  return {
    async query(text, params) {
      return (await client.query(text, params as unknown[])).rows;
    },
    async one(text, params) {
      return (await client.query(text, params as unknown[])).rows[0] ?? null;
    },
  };
}

export function createPool(connectionString: string) {
  const local = /localhost|127\.0\.0\.1|\.railway\.internal/.test(connectionString) || /sslmode=disable/.test(connectionString);
  return new Pool({
    connectionString,
    ssl: local ? undefined : { rejectUnauthorized: false },
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
  });
}

async function tx<T>(pool: Pool, setup: (c: PoolClient) => Promise<void>, fn: (db: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await setup(client);
    const result = await fn(wrap(client));
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export function makeDb(pool: Pool) {
  return {
    asUser<T>(userId: string, fn: (db: Db) => Promise<T>) {
      if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("invalid user id");
      return tx(pool, async (c) => {
        await c.query("set local role phoenix_app");
        await c.query("select set_config('app.user_id', $1, true)", [userId]);
        await c.query("set local timezone = 'Asia/Baghdad'");
      }, fn);
    },
    asPublic<T>(fn: (db: Db) => Promise<T>) {
      return tx(pool, async (c) => {
        await c.query("set local role phoenix_app");
        await c.query("set local timezone = 'Asia/Baghdad'");
      }, fn);
    },
    asSystem<T>(fn: (db: Db) => Promise<T>) {
      return tx(pool, async (c) => {
        await c.query("set local timezone = 'Asia/Baghdad'");
      }, fn);
    },
  };
}

export type DbAccess = ReturnType<typeof makeDb>;

/** Maps Postgres errors raised by our functions to safe, user-facing categories. */
export function dbErrorKind(e: unknown): "forbidden" | "invalid" | "not_found" | "rate_limited" | "conflict" | "unknown" {
  const code = (e as { code?: string })?.code;
  switch (code) {
    case "42501":
      return "forbidden";
    case "22023":
    case "22P02":
    case "23514":
    case "23502":
      return "invalid";
    case "P0002":
      return "not_found";
    case "54000":
      return "rate_limited";
    case "23505":
    case "23P01":
      return "conflict";
    default:
      return "unknown";
  }
}
