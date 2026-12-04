import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import type { DbAccess } from "../src/lib/db/core";
import { authenticate, MAX_FAILED_ATTEMPTS } from "../src/lib/auth/login";
import { hashPassword, passwordSchema, verifyPassword } from "../src/lib/auth/password";
import { safeNext } from "../src/lib/auth/roles";
import { freshDatabase } from "./helpers";

let db: DbAccess;
let pool: Pool;
const meta = { ip: "10.0.0.1", userAgent: "vitest" };

beforeAll(async () => {
  ({ db, pool } = await freshDatabase("phoenix_auth"));
  const hash = await hashPassword("Correct-pass1");
  await db.asSystem((q) =>
    q.query(
      `insert into users (email, username, password_hash, full_name, role) values
        ('rep@phoenix.test', 'rep.one', $1, 'Rep One', 'sales_rep'),
        ('off@phoenix.test', null, $1, 'Disabled', 'sales_rep')`,
      [hash],
    ),
  );
  await db.asSystem((q) => q.query("update users set is_active = false where email = 'off@phoenix.test'"));
});
afterAll(() => pool?.end());

describe("Password hashing", () => {
  it("uses Argon2id and verifies correctly", async () => {
    const h = await hashPassword("Some-pass9");
    expect(h.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(h, "Some-pass9")).toBe(true);
    expect(await verifyPassword(h, "some-pass9")).toBe(false);
  });
  it("enforces the password policy", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletters").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
    expect(passwordSchema.safeParse("Phoenix2026").success).toBe(true);
  });
});

describe("Sign-in", () => {
  it("accepts e-mail or username (case-insensitive) and records the login", async () => {
    expect((await authenticate(db, "REP@phoenix.test", "Correct-pass1", meta)).ok).toBe(true);
    expect((await authenticate(db, "rep.one", "Correct-pass1", meta)).ok).toBe(true);
    const n = await db.asSystem((q) => q.one<{ n: number }>("select count(*)::int as n from login_events where success"));
    expect(n!.n).toBe(2);
  });

  it("respects the company login-identifier setting", async () => {
    await db.asSystem((q) => q.query("update company_settings set login_identifier = 'email'"));
    expect(await authenticate(db, "rep.one", "Correct-pass1", meta)).toEqual({ ok: false, reason: "invalid" });
    await db.asSystem((q) => q.query("update company_settings set login_identifier = 'both'"));
  });

  it("does not reveal whether an account exists", async () => {
    expect(await authenticate(db, "nobody@phoenix.test", "whatever1", meta)).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses deactivated accounts", async () => {
    expect(await authenticate(db, "off@phoenix.test", "Correct-pass1", meta)).toEqual({ ok: false, reason: "inactive" });
  });

  it(`locks the account after ${MAX_FAILED_ATTEMPTS} wrong passwords, even for the right password`, async () => {
    const m = { ip: "10.0.0.2", userAgent: "vitest" };
    for (let i = 1; i < MAX_FAILED_ATTEMPTS; i++) {
      expect((await authenticate(db, "rep.one", "wrong-pass" + i, m)).ok).toBe(false);
    }
    expect(await authenticate(db, "rep.one", "wrong-final1", m)).toEqual({ ok: false, reason: "locked" });
    expect(await authenticate(db, "rep.one", "Correct-pass1", m)).toEqual({ ok: false, reason: "locked" });
    await db.asSystem((q) => q.query("update users set locked_until = null where username = 'rep.one'"));
    expect((await authenticate(db, "rep.one", "Correct-pass1", m)).ok).toBe(true);
  });

  it("throttles an IP that keeps failing", async () => {
    const m = { ip: "10.9.9.9", userAgent: "bot" };
    for (let i = 0; i < 20; i++) await authenticate(db, `user${i}@x.test`, "nope12345", m);
    expect(await authenticate(db, "rep.one", "Correct-pass1", m)).toEqual({ ok: false, reason: "rate_limited" });
  });

  it("the app role can never read password hashes or sessions", async () => {
    const id = (await db.asSystem((q) => q.one<{ id: string }>("select id from users where username = 'rep.one'")))!.id;
    await expect(db.asUser(id, (q) => q.query("select password_hash from users"))).rejects.toThrow(/permission denied/);
    await expect(db.asUser(id, (q) => q.query("select * from sessions"))).rejects.toThrow(/permission denied/);
    await expect(db.asUser(id, (q) => q.query("select * from password_reset_tokens"))).rejects.toThrow(/permission denied/);
  });
});

describe("Redirect safety", () => {
  it("only allows same-site relative paths after login", () => {
    expect(safeNext("/admin/users", "/x")).toBe("/admin/users");
    expect(safeNext("https://evil.com", "/x")).toBe("/x");
    expect(safeNext("//evil.com", "/x")).toBe("/x");
    expect(safeNext("/\\evil.com", "/x")).toBe("/x");
  });
});
