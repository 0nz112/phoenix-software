import "server-only";
import { createPool, makeDb, type DbAccess } from "./core";

const globalForDb = globalThis as unknown as { __phoenixDb?: DbAccess };

function init(): DbAccess {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and configure it.");
  return makeDb(createPool(url));
}

/** Lazily-created singleton (survives hot reloads in development). */
export const db: DbAccess = new Proxy({} as DbAccess, {
  get(_t, prop) {
    globalForDb.__phoenixDb ??= init();
    return globalForDb.__phoenixDb[prop as keyof DbAccess];
  },
});

export { dbErrorKind } from "./core";
export type { Db } from "./core";
