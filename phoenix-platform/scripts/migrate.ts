/**
 * Minimal, safe SQL migration runner.
 *   npm run db:migrate          → applies pending files from db/migrations in order
 * Each file runs in its own transaction; a checksum guards against edited history.
 * Runs as the database owner (DATABASE_URL). Railway runs it automatically before each deploy.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

const dir = path.join(process.cwd(), "db", "migrations");

export async function migrate(connectionString: string, log = console.log) {
  const client = new Client({ connectionString, ssl: sslFor(connectionString) });
  await client.connect();
  try {
    await client.query("select pg_advisory_lock(hashtext('phoenix_migrations'))");
    await client.query(`create table if not exists public._migrations (
      name text primary key, checksum text not null, applied_at timestamptz not null default now())`);
    const applied = new Map<string, string>(
      (await client.query("select name, checksum from public._migrations")).rows.map((r) => [r.name, r.checksum]),
    );
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    let count = 0;
    for (const file of files) {
      const sql = readFileSync(path.join(dir, file), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const prev = applied.get(file);
      if (prev) {
        if (prev !== checksum) throw new Error(`Migration ${file} was modified after being applied. Create a new migration instead.`);
        continue;
      }
      log(`→ applying ${file}`);
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into public._migrations (name, checksum) values ($1, $2)", [file, checksum]);
        await client.query("commit");
        count++;
      } catch (e) {
        await client.query("rollback");
        throw new Error(`Migration ${file} failed: ${(e as Error).message}`);
      }
    }
    await client.query("revoke all on public._migrations from phoenix_app").catch(() => {});
    log(count ? `✓ ${count} migration(s) applied` : "✓ database is up to date");
  } finally {
    await client.query("select pg_advisory_unlock(hashtext('phoenix_migrations'))").catch(() => {});
    await client.end();
  }
}

export function sslFor(url: string) {
  // Railway's private network (postgres.railway.internal) and localhost don't use TLS; public proxies do.
  if (/localhost|127\.0\.0\.1|\.railway\.internal/.test(url) || /sslmode=disable/.test(url)) return undefined;
  return { rejectUnauthorized: false };
}

if (process.argv[1] && /migrate\.ts$/.test(process.argv[1])) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  migrate(url).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
