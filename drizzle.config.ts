import { defineConfig } from "drizzle-kit";

const url = process.env.TURSO_DATABASE_URL || "file:local.db";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "turso",
  dbCredentials: {
    url,
    // drizzle-kit requires a token for the turso dialect; local files ignore it.
    authToken:
      process.env.TURSO_AUTH_TOKEN ||
      (url.startsWith("file:") ? "local-file-no-auth" : undefined),
  },
});

