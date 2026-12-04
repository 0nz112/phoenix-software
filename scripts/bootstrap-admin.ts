/**
 * Creates the first Super Admin from environment variables — only if none exists yet.
 *   SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD, SUPER_ADMIN_NAME (optional)
 * Runs automatically on Railway before each deploy (after migrations). Safe to run repeatedly.
 * The account is created with "must change password" so the env password is only a one-time key.
 */
import { Client } from "pg";
import { hashPassword, passwordSchema } from "../src/lib/auth/password";
import { sslFor } from "./migrate";

export async function bootstrapAdmin() {
  const url = process.env.DATABASE_URL;
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = new Client({ connectionString: url, ssl: sslFor(url) });
  await client.connect();
  try {
    const exists = await client.query("select 1 from users where role = 'super_admin' and deleted_at is null limit 1");
    if (exists.rowCount) {
      console.log("✓ super admin already exists — nothing to do");
      return;
    }
    if (!email || !password) {
      console.warn("⚠ No super admin yet. Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD, then redeploy.");
      return;
    }
    const check = passwordSchema.safeParse(password);
    if (!check.success) throw new Error("SUPER_ADMIN_PASSWORD is too weak: " + check.error.issues[0]?.message);
    await client.query(
      `insert into users (email, password_hash, full_name, role, must_change_password) values ($1, $2, $3, 'super_admin', true)`,
      [email, await hashPassword(password), process.env.SUPER_ADMIN_NAME?.trim() || "مدير Phoenix"],
    );
    console.log(`✓ super admin created: ${email} (must change password at first sign-in)`);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && /bootstrap-admin\.ts$/.test(process.argv[1])) {
  bootstrapAdmin().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
