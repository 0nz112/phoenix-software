/**
 * Runs before the server starts (npm start): applies pending migrations, then makes sure
 * a Super Admin exists. This makes Railway deployments zero-configuration.
 */
import { bootstrapAdmin } from "./bootstrap-admin";
import { migrate } from "./migrate";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("✗ DATABASE_URL is not set. On Railway add a PostgreSQL database and set DATABASE_URL=${{Postgres.DATABASE_URL}}");
    process.exit(1);
  }
  await migrate(url);
  await bootstrapAdmin();
}
main().catch((e) => {
  console.error("✗ predeploy failed:", e.message);
  process.exit(1);
});
