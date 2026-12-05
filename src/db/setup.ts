import fs from "node:fs";
import path from "node:path";
import { libsqlClient } from "./index";

export async function ensureSchemaInitialized() {
  const sqlPath = path.join(process.cwd(), "src", "db", "raw-schema.sql");
  const rawSql = fs.readFileSync(sqlPath, "utf-8");

  await libsqlClient.executeMultiple(rawSql);
}

const isDirectRun =
  (typeof require !== "undefined" &&
    typeof module !== "undefined" &&
    require.main === module) ||
  (typeof process !== "undefined" &&
    Boolean(
      process.argv?.[1] &&
        process.argv[1].replace(/\\/g, "/").includes("db/setup")
    ));

if (isDirectRun) {
  ensureSchemaInitialized()
    .then(() => {
      console.log("✅ Database schema initialized successfully.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Failed to initialize database schema:", err);
      process.exit(1);
    });
}

