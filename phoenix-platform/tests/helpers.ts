import { Client } from "pg";
import { createPool, makeDb, type DbAccess } from "../src/lib/db/core";
import { migrate } from "../scripts/migrate";

const ADMIN_URL = process.env.TEST_DATABASE_ADMIN_URL ?? "postgresql://postgres:postgres@localhost:5432/postgres";

/** Creates a fresh, fully-migrated database for a test file. */
export async function freshDatabase(name: string) {
  const admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`drop database if exists ${name} with (force)`);
  await admin.query(`create database ${name}`);
  await admin.end();
  const url = ADMIN_URL.replace(/\/[^/]*$/, `/${name}`);
  await migrate(url, () => {});
  const pool = createPool(url);
  const db = makeDb(pool);
  return { db, pool, url };
}

export const FAKE_HASH = "$argon2id$v=19$m=19456,t=2,p=1$dGVzdHNhbHQ$dGVzdGhhc2h0ZXN0aGFzaA";

export async function createSuperAdmin(db: DbAccess) {
  return db.asSystem(async (q) => {
    const row = await q.one<{ id: string }>(
      `insert into users (email, password_hash, full_name, role) values ('root@phoenix.test', $1, 'Root Admin', 'super_admin') returning id`,
      [FAKE_HASH],
    );
    return row!.id;
  });
}

export async function expectDenied(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "42501") return;
    throw new Error(`expected permission error (42501) but got ${code}: ${(e as Error).message}`);
  }
  throw new Error("expected the operation to be denied, but it succeeded");
}
