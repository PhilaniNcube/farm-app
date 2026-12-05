import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db, libsqlClient } from "./index";

/**
 * Applies the versioned migrations in ./drizzle to whatever TURSO_DATABASE_URL points at.
 *
 *   npm run db:migrate:prod            # uses .env.production.local
 *   npx tsx --env-file=.env.x src/db/migrate.ts
 *
 * TURSO_DATABASE_URL must be set explicitly so this can never silently fall back to
 * file:local.db (the default used by the app in development).
 */
async function main() {
  const url = (process.env.TURSO_DATABASE_URL || "").trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim();

  if (!url) {
    throw new Error(
      "TURSO_DATABASE_URL is not set or is empty. " +
        "If .env.production.local came from `vercel env pull`, variables marked " +
        "\"Sensitive\" in Vercel are written as empty strings because they cannot be " +
        "decrypted. Copy the libsql:// URL and token from the Turso dashboard into " +
        ".env.production.local (or export them in this shell) and run again."
    );
  }

  if (!url.startsWith("file:") && !authToken) {
    throw new Error(
      "TURSO_AUTH_TOKEN is empty. A remote libsql/Turso database needs its auth token; " +
        "create one in the Turso dashboard or with `turso db tokens create <database>`."
    );
  }

  let host = url;
  try {
    host = new URL(url).host || url;
  } catch {
    // Keep the raw value if it is not a URL we can parse.
  }

  console.log(`Applying migrations from ./drizzle to ${host} ...`);
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  console.log("✅ Migrations applied successfully.");

  libsqlClient.close();
}

main().catch((err) => {
  console.error("❌ Migration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
