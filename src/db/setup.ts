import fs from "node:fs";
import path from "node:path";
import { libsqlClient } from "./index";

const ENTERPRISE_TABLES = [
  "purchase_line_items",
  "sale_line_items",
  "machinery_usage_logs",
  "labor_allocation_logs",
];

const LEGACY_BU_INDEXES = [
  "idx_crop_catalog_bu",
  "idx_plantings_bu",
  "idx_livestock_bu",
  "idx_yields_bu",
  "idx_purchase_lines_bu",
  "idx_machinery_usage_bu",
  "idx_labor_bu",
  "idx_sale_lines_bu",
  "idx_business_units_farm",
];

const LEGACY_BU_TABLES = [
  "crop_catalog",
  "crop_plantings",
  "livestock_groups",
  "production_yields",
  "machinery_usage_logs",
  "labor_allocation_logs",
];

async function ensureEnterpriseColumnsBeforeSql() {
  for (const table of ENTERPRISE_TABLES) {
    const info = await libsqlClient.execute(`PRAGMA table_info(${table});`);
    if (info.rows.length === 0) continue;

    const hasCatalog = info.rows.some((r) => r.name === "crop_catalog_id");
    if (!hasCatalog) {
      await libsqlClient.execute(
        `ALTER TABLE ${table} ADD COLUMN crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL;`
      );
    }

    const hasSpecies = info.rows.some((r) => r.name === "livestock_species");
    if (!hasSpecies) {
      await libsqlClient.execute(
        `ALTER TABLE ${table} ADD COLUMN livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish'));`
      );
    }
  }
}

async function upgradeExistingTablesAndCleanupBusinessUnits() {
  // 1. Rebuild purchase_line_items if it still references business_unit_id or old CHECK
  const pliMeta = await libsqlClient.execute(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'purchase_line_items';"
  );
  const pliSql = String(pliMeta.rows[0]?.sql || "");
  if (
    pliSql &&
    (pliSql.includes("business_unit_id") || !pliSql.includes("crop_catalog_id"))
  ) {
    await libsqlClient.executeMultiple(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE purchase_line_items_new (
          id TEXT PRIMARY KEY,
          purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
          line_destination TEXT NOT NULL CHECK (line_destination IN (
              'inventory_stock', 'direct_crop', 'direct_livestock', 'farm_overhead'
          )),
          description TEXT NOT NULL,
          quantity REAL NOT NULL CHECK (quantity > 0),
          unit_of_measure TEXT NOT NULL,
          unit_price_net REAL NOT NULL,
          tax_rate REAL DEFAULT 0.15,
          line_total_net REAL GENERATED ALWAYS AS (ROUND(quantity * unit_price_net, 2)) STORED,
          inventory_item_id TEXT REFERENCES inventory_items(id) ON DELETE SET NULL,
          created_inventory_batch_id TEXT REFERENCES inventory_batches(id) ON DELETE SET NULL,
          crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
          crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
          livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
          livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
          land_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
          account_id TEXT NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
          CHECK (
              (line_destination = 'inventory_stock' AND inventory_item_id IS NOT NULL) OR
              (line_destination = 'direct_crop' AND (crop_planting_id IS NOT NULL OR crop_catalog_id IS NOT NULL)) OR
              (line_destination = 'direct_livestock' AND (livestock_group_id IS NOT NULL OR livestock_species IS NOT NULL)) OR
              (line_destination = 'farm_overhead')
          )
      );
      INSERT INTO purchase_line_items_new (
          id, purchase_id, line_destination, description, quantity, unit_of_measure,
          unit_price_net, tax_rate, inventory_item_id, created_inventory_batch_id,
          crop_planting_id, crop_catalog_id, livestock_group_id, livestock_species,
          land_parcel_id, account_id, created_at
      )
      SELECT
          id, purchase_id,
          CASE WHEN line_destination = 'direct_business_unit' THEN 'farm_overhead' ELSE line_destination END,
          description, quantity, unit_of_measure,
          unit_price_net, tax_rate, inventory_item_id, created_inventory_batch_id,
          crop_planting_id, crop_catalog_id, livestock_group_id, livestock_species,
          land_parcel_id, account_id, created_at
      FROM purchase_line_items;
      DROP TABLE purchase_line_items;
      ALTER TABLE purchase_line_items_new RENAME TO purchase_line_items;
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_parent ON purchase_line_items(purchase_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_crop ON purchase_line_items(crop_planting_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_catalog ON purchase_line_items(crop_catalog_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_livestock ON purchase_line_items(livestock_group_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_species ON purchase_line_items(livestock_species);
      PRAGMA foreign_keys = ON;
    `);
  }

  // 2. Rebuild sale_line_items if it still has business_unit_id
  const sliMeta = await libsqlClient.execute(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'sale_line_items';"
  );
  const sliSql = String(sliMeta.rows[0]?.sql || "");
  if (
    sliSql &&
    (sliSql.includes("business_unit_id") || !sliSql.includes("crop_catalog_id"))
  ) {
    await libsqlClient.executeMultiple(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE sale_line_items_new (
          id TEXT PRIMARY KEY,
          sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
          source_type TEXT NOT NULL CHECK (source_type IN (
              'crop_sale', 'livestock_sale', 'animal_product', 'other_income'
          )),
          description TEXT NOT NULL,
          quantity REAL NOT NULL CHECK (quantity > 0),
          unit_of_measure TEXT NOT NULL,
          unit_price_net REAL NOT NULL,
          tax_rate REAL DEFAULT 0.15,
          line_total_net REAL GENERATED ALWAYS AS (ROUND(quantity * unit_price_net, 2)) STORED,
          crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
          crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
          livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
          livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
          production_yield_id TEXT REFERENCES production_yields(id) ON DELETE SET NULL,
          account_id TEXT NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      INSERT INTO sale_line_items_new (
          id, sale_id, source_type, description, quantity, unit_of_measure,
          unit_price_net, tax_rate, crop_planting_id, crop_catalog_id,
          livestock_group_id, livestock_species, production_yield_id,
          account_id, created_at
      )
      SELECT
          id, sale_id, source_type, description, quantity, unit_of_measure,
          unit_price_net, tax_rate, crop_planting_id, crop_catalog_id,
          livestock_group_id, livestock_species, production_yield_id,
          account_id, created_at
      FROM sale_line_items;
      DROP TABLE sale_line_items;
      ALTER TABLE sale_line_items_new RENAME TO sale_line_items;
      CREATE INDEX IF NOT EXISTS idx_sale_lines_parent ON sale_line_items(sale_id);
      CREATE INDEX IF NOT EXISTS idx_sale_lines_crop ON sale_line_items(crop_planting_id);
      CREATE INDEX IF NOT EXISTS idx_sale_lines_catalog ON sale_line_items(crop_catalog_id);
      CREATE INDEX IF NOT EXISTS idx_sale_lines_livestock ON sale_line_items(livestock_group_id);
      CREATE INDEX IF NOT EXISTS idx_sale_lines_species ON sale_line_items(livestock_species);
      PRAGMA foreign_keys = ON;
    `);
  }

  // 3. Drop legacy business_units indexes and columns where present
  for (const idx of LEGACY_BU_INDEXES) {
    try {
      await libsqlClient.execute(`DROP INDEX IF EXISTS ${idx};`);
    } catch {}
  }

  for (const table of LEGACY_BU_TABLES) {
    try {
      const info = await libsqlClient.execute(`PRAGMA table_info(${table});`);
      if (info.rows.some((r) => r.name === "business_unit_id")) {
        await libsqlClient.execute(
          `ALTER TABLE ${table} DROP COLUMN business_unit_id;`
        );
      }
    } catch {}
  }

  try {
    const buExists = await libsqlClient.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'business_units';"
    );
    if (buExists.rows.length > 0) {
      const cnt = await libsqlClient.execute(
        "SELECT COUNT(*) as n FROM business_units;"
      );
      if (Number(cnt.rows[0]?.n || 0) === 0) {
        await libsqlClient.execute("DROP TABLE IF EXISTS business_units;");
      }
    }
  } catch {}
}

async function tableNeedsRabbitSpeciesCheck(tableName: string): Promise<boolean> {
  const meta = await libsqlClient.execute(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = '${tableName}';`
  );
  const tableSql = String(meta.rows[0]?.sql || "");
  return Boolean(
    tableSql && tableSql.includes("'cattle'") && !tableSql.includes("'rabbit'")
  );
}

async function upgradeSpeciesCheckConstraints() {
  if (await tableNeedsRabbitSpeciesCheck("livestock_groups")) {
    await libsqlClient.executeMultiple(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE livestock_groups_new (
          id TEXT PRIMARY KEY,
          farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
          tracking_mode TEXT NOT NULL CHECK (tracking_mode IN ('individual', 'cohort_batch')),
          species TEXT NOT NULL CHECK (species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
          breed TEXT,
          identifier TEXT NOT NULL,
          rfid_tag TEXT,
          sex TEXT NOT NULL CHECK (sex IN ('male', 'female', 'castrated_male', 'mixed_flock')),
          birth_date TEXT,
          dam_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
          sire_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
          current_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE RESTRICT,
          initial_head_count INTEGER NOT NULL DEFAULT 1,
          current_head_count INTEGER NOT NULL DEFAULT 1 CHECK (current_head_count >= 0),
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN (
              'active', 'sold', 'culled', 'slaughtered', 'deceased', 'quarantined'
          )),
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
          UNIQUE (farm_id, identifier)
      );
      INSERT INTO livestock_groups_new (
          id, farm_id, tracking_mode, species, breed, identifier, rfid_tag,
          sex, birth_date, dam_id, sire_id, current_parcel_id,
          initial_head_count, current_head_count, status, created_at
      )
      SELECT
          id, farm_id, tracking_mode, species, breed, identifier, rfid_tag,
          sex, birth_date, dam_id, sire_id, current_parcel_id,
          initial_head_count, current_head_count, status, created_at
      FROM livestock_groups;
      DROP TABLE livestock_groups;
      ALTER TABLE livestock_groups_new RENAME TO livestock_groups;
      CREATE INDEX IF NOT EXISTS idx_livestock_farm_status ON livestock_groups(farm_id, status);
      CREATE INDEX IF NOT EXISTS idx_livestock_parcel ON livestock_groups(current_parcel_id);
      PRAGMA foreign_keys = ON;
    `);
  }

  if (await tableNeedsRabbitSpeciesCheck("purchase_line_items")) {
    await libsqlClient.executeMultiple(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE purchase_line_items_new (
          id TEXT PRIMARY KEY,
          purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
          line_destination TEXT NOT NULL CHECK (line_destination IN (
              'inventory_stock', 'direct_crop', 'direct_livestock', 'farm_overhead'
          )),
          description TEXT NOT NULL,
          quantity REAL NOT NULL CHECK (quantity > 0),
          unit_of_measure TEXT NOT NULL,
          unit_price_net REAL NOT NULL,
          tax_rate REAL DEFAULT 0.15,
          line_total_net REAL GENERATED ALWAYS AS (ROUND(quantity * unit_price_net, 2)) STORED,
          inventory_item_id TEXT REFERENCES inventory_items(id) ON DELETE SET NULL,
          created_inventory_batch_id TEXT REFERENCES inventory_batches(id) ON DELETE SET NULL,
          crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
          crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
          livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
          livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
          land_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
          account_id TEXT NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
          CHECK (
              (line_destination = 'inventory_stock' AND inventory_item_id IS NOT NULL) OR
              (line_destination = 'direct_crop' AND (crop_planting_id IS NOT NULL OR crop_catalog_id IS NOT NULL)) OR
              (line_destination = 'direct_livestock' AND (livestock_group_id IS NOT NULL OR livestock_species IS NOT NULL)) OR
              (line_destination = 'farm_overhead')
          )
      );
      INSERT INTO purchase_line_items_new (
          id, purchase_id, line_destination, description, quantity, unit_of_measure,
          unit_price_net, tax_rate, inventory_item_id, created_inventory_batch_id,
          crop_planting_id, crop_catalog_id, livestock_group_id, livestock_species,
          land_parcel_id, account_id, created_at
      )
      SELECT
          id, purchase_id, line_destination, description, quantity, unit_of_measure,
          unit_price_net, tax_rate, inventory_item_id, created_inventory_batch_id,
          crop_planting_id, crop_catalog_id, livestock_group_id, livestock_species,
          land_parcel_id, account_id, created_at
      FROM purchase_line_items;
      DROP TABLE purchase_line_items;
      ALTER TABLE purchase_line_items_new RENAME TO purchase_line_items;
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_parent ON purchase_line_items(purchase_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_crop ON purchase_line_items(crop_planting_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_catalog ON purchase_line_items(crop_catalog_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_livestock ON purchase_line_items(livestock_group_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_lines_species ON purchase_line_items(livestock_species);
      PRAGMA foreign_keys = ON;
    `);
  }

  if (await tableNeedsRabbitSpeciesCheck("sale_line_items")) {
    await libsqlClient.executeMultiple(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE sale_line_items_new (
          id TEXT PRIMARY KEY,
          sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
          source_type TEXT NOT NULL CHECK (source_type IN (
              'crop_sale', 'livestock_sale', 'animal_product', 'other_income'
          )),
          description TEXT NOT NULL,
          quantity REAL NOT NULL CHECK (quantity > 0),
          unit_of_measure TEXT NOT NULL,
          unit_price_net REAL NOT NULL,
          tax_rate REAL DEFAULT 0.15,
          line_total_net REAL GENERATED ALWAYS AS (ROUND(quantity * unit_price_net, 2)) STORED,
          crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
          crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
          livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
          livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
          production_yield_id TEXT REFERENCES production_yields(id) ON DELETE SET NULL,
          account_id TEXT NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      INSERT INTO sale_line_items_new (
          id, sale_id, source_type, description, quantity, unit_of_measure,
          unit_price_net, tax_rate, crop_planting_id, crop_catalog_id,
          livestock_group_id, livestock_species, production_yield_id,
          account_id, created_at
      )
      SELECT
          id, sale_id, source_type, description, quantity, unit_of_measure,
          unit_price_net, tax_rate, crop_planting_id, crop_catalog_id,
          livestock_group_id, livestock_species, production_yield_id,
          account_id, created_at
      FROM sale_line_items;
      DROP TABLE sale_line_items;
      ALTER TABLE sale_line_items_new RENAME TO sale_line_items;
      CREATE INDEX IF NOT EXISTS idx_sale_lines_parent ON sale_line_items(sale_id);
      CREATE INDEX IF NOT EXISTS idx_sale_lines_crop ON sale_line_items(crop_planting_id);
      CREATE INDEX IF NOT EXISTS idx_sale_lines_catalog ON sale_line_items(crop_catalog_id);
      CREATE INDEX IF NOT EXISTS idx_sale_lines_livestock ON sale_line_items(livestock_group_id);
      CREATE INDEX IF NOT EXISTS idx_sale_lines_species ON sale_line_items(livestock_species);
      PRAGMA foreign_keys = ON;
    `);
  }

  if (await tableNeedsRabbitSpeciesCheck("machinery_usage_logs")) {
    await libsqlClient.executeMultiple(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE machinery_usage_logs_new (
          id TEXT PRIMARY KEY,
          farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
          machinery_id TEXT NOT NULL REFERENCES farm_machinery(id) ON DELETE RESTRICT,
          operator_worker_id TEXT REFERENCES farm_workers(id),
          crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
          crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
          livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
          livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
          land_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
          hours_run REAL NOT NULL CHECK (hours_run > 0),
          logged_date TEXT NOT NULL,
          fuel_allocated_liters REAL,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      INSERT INTO machinery_usage_logs_new (
          id, farm_id, machinery_id, operator_worker_id, crop_planting_id,
          crop_catalog_id, livestock_group_id, livestock_species,
          land_parcel_id, hours_run, logged_date, fuel_allocated_liters,
          created_at
      )
      SELECT
          id, farm_id, machinery_id, operator_worker_id, crop_planting_id,
          crop_catalog_id, livestock_group_id, livestock_species,
          land_parcel_id, hours_run, logged_date, fuel_allocated_liters,
          created_at
      FROM machinery_usage_logs;
      DROP TABLE machinery_usage_logs;
      ALTER TABLE machinery_usage_logs_new RENAME TO machinery_usage_logs;
      PRAGMA foreign_keys = ON;
    `);
  }

  if (await tableNeedsRabbitSpeciesCheck("labor_allocation_logs")) {
    await libsqlClient.executeMultiple(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE labor_allocation_logs_new (
          id TEXT PRIMARY KEY,
          farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
          crew_id TEXT REFERENCES farm_labor_crews(id) ON DELETE RESTRICT,
          supervisor_user_id TEXT REFERENCES user(id),
          crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
          crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
          livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
          livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
          land_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
          number_of_workers INTEGER NOT NULL CHECK (number_of_workers > 0),
          hours_worked REAL NOT NULL CHECK (hours_worked > 0),
          effective_hourly_rate REAL NOT NULL,
          total_labor_cost REAL GENERATED ALWAYS AS (ROUND(number_of_workers * hours_worked * effective_hourly_rate, 2)) STORED,
          work_date TEXT NOT NULL,
          task_description TEXT,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      INSERT INTO labor_allocation_logs_new (
          id, farm_id, crew_id, supervisor_user_id, crop_planting_id,
          crop_catalog_id, livestock_group_id, livestock_species,
          land_parcel_id, number_of_workers, hours_worked,
          effective_hourly_rate, work_date, task_description, created_at
      )
      SELECT
          id, farm_id, crew_id, supervisor_user_id, crop_planting_id,
          crop_catalog_id, livestock_group_id, livestock_species,
          land_parcel_id, number_of_workers, hours_worked,
          effective_hourly_rate, work_date, task_description, created_at
      FROM labor_allocation_logs;
      DROP TABLE labor_allocation_logs;
      ALTER TABLE labor_allocation_logs_new RENAME TO labor_allocation_logs;
      CREATE INDEX IF NOT EXISTS idx_labor_planting ON labor_allocation_logs(crop_planting_id);
      CREATE INDEX IF NOT EXISTS idx_labor_livestock ON labor_allocation_logs(livestock_group_id);
      PRAGMA foreign_keys = ON;
    `);
  }
}

async function upgradeCropActivityTypeCheckConstraint() {
  const meta = await libsqlClient.execute(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'crop_activities';"
  );
  const tableSql = String(meta.rows[0]?.sql || "");
  if (
    tableSql &&
    tableSql.includes("CHECK") &&
    (!tableSql.includes("'weeding'") ||
      !tableSql.includes("'field_maintenance'") ||
      !tableSql.includes("'other'"))
  ) {
    await libsqlClient.executeMultiple(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE crop_activities_new (
          id TEXT PRIMARY KEY,
          farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
          planting_id TEXT NOT NULL REFERENCES crop_plantings(id) ON DELETE CASCADE,
          activity_type TEXT NOT NULL CHECK (activity_type IN (
              'land_clearing', 'tillage', 'soil_amendment', 'ridging', 'mulching',
              'seeding', 'transplanting', 'replanting', 'fertilization',
              'chemical_spray', 'irrigation', 'weeding', 'thinning', 'pruning',
              'trellising', 'scouting', 'sampling', 'harvest', 'mowing', 'baling',
              'slashing', 'residue_management', 'field_maintenance', 'other'
          )),
          executed_by_user_id TEXT REFERENCES user(id),
          supervisor_worker_id TEXT REFERENCES farm_workers(id),
          started_at TEXT NOT NULL,
          completed_at TEXT,
          weather_conditions TEXT,
          notes TEXT,
          created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      INSERT INTO crop_activities_new (
          id, farm_id, planting_id, activity_type, executed_by_user_id,
          supervisor_worker_id, started_at, completed_at, weather_conditions,
          notes, created_at
      )
      SELECT
          id, farm_id, planting_id, activity_type, executed_by_user_id,
          supervisor_worker_id, started_at, completed_at, weather_conditions,
          notes, created_at
      FROM crop_activities;
      DROP TABLE crop_activities;
      ALTER TABLE crop_activities_new RENAME TO crop_activities;
      CREATE INDEX IF NOT EXISTS idx_crop_activities_planting ON crop_activities(planting_id);
      PRAGMA foreign_keys = ON;
    `);
  }
}

async function ensureFarmSuppliersAndLinkColumnsBeforeSql() {
  const [expInfo, purInfo] = await Promise.all([
    libsqlClient.execute("PRAGMA table_info(farm_expenses);"),
    libsqlClient.execute("PRAGMA table_info(purchases);"),
  ]);

  if (expInfo.rows.length === 0 && purInfo.rows.length === 0) return;

  await libsqlClient.execute(`
    CREATE TABLE IF NOT EXISTS farm_suppliers (
      id TEXT PRIMARY KEY,
      farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other' CHECK (category IN (
        'fuel_station', 'coop_agri_store', 'hardware_workshop',
        'feed_vet_supplier', 'utility_municipal', 'service_contractor', 'other'
      )),
      phone TEXT,
      account_number TEXT,
      notes TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  if (expInfo.rows.length > 0 && !expInfo.rows.some((r) => r.name === "supplier_id")) {
    await libsqlClient.execute(
      "ALTER TABLE farm_expenses ADD COLUMN supplier_id TEXT REFERENCES farm_suppliers(id) ON DELETE SET NULL;"
    );
  }

  if (purInfo.rows.length > 0 && !purInfo.rows.some((r) => r.name === "supplier_id")) {
    await libsqlClient.execute(
      "ALTER TABLE purchases ADD COLUMN supplier_id TEXT REFERENCES farm_suppliers(id) ON DELETE SET NULL;"
    );
  }
}

export async function ensureSchemaInitialized() {
  const sqlPath = path.join(process.cwd(), "src", "db", "raw-schema.sql");
  const rawSql = fs.readFileSync(sqlPath, "utf-8");

  await ensureEnterpriseColumnsBeforeSql();
  await ensureFarmSuppliersAndLinkColumnsBeforeSql();
  await libsqlClient.executeMultiple(rawSql);
  await upgradeExistingTablesAndCleanupBusinessUnits();
  await upgradeSpeciesCheckConstraints();
  await upgradeCropActivityTypeCheckConstraint();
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
