import { libsqlClient } from "./index";

export async function cleanDemoData() {
  console.log("🧹 Disabling and purging demo tenants and demo users from database...");

  // Temporarily disable foreign keys to avoid trigger order constraints during wipe
  try {
    await libsqlClient.execute("PRAGMA foreign_keys = OFF;");
  } catch {}

  const queries = [
    // 1. Crop module demo data
    "DELETE FROM chemical_applications WHERE crop_activity_id IN (SELECT id FROM crop_activities WHERE farm_id IN ('farm_highveld', 'farm_karoo'));",
    "DELETE FROM crop_activities WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM crop_plantings WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM crop_catalog WHERE farm_id IN ('farm_highveld', 'farm_karoo');",

    // 2. Livestock module demo data
    "DELETE FROM livestock_weight_logs WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM livestock_health_treatments WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM livestock_movements WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM livestock_groups WHERE farm_id IN ('farm_highveld', 'farm_karoo');",

    // 3. Purchases, sales, yields, inventory & accounting demo data
    "DELETE FROM sale_line_items WHERE sale_id IN (SELECT id FROM sales WHERE farm_id IN ('farm_highveld', 'farm_karoo'));",
    "DELETE FROM sales WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM production_yields WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM purchase_line_items WHERE purchase_id IN (SELECT id FROM purchases WHERE farm_id IN ('farm_highveld', 'farm_karoo'));",
    "DELETE FROM purchases WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM inventory_transactions WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM inventory_batches WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM inventory_items WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM farm_expenses WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM farm_suppliers WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM chart_of_accounts WHERE farm_id IN ('farm_highveld', 'farm_karoo');",

    // 4. Labor & workers demo data
    "DELETE FROM labor_allocation_logs WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM farm_labor_crews WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM farm_workers WHERE farm_id IN ('farm_highveld', 'farm_karoo');",

    // 5. Machinery demo data
    "DELETE FROM machinery_usage_logs WHERE farm_id IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM farm_machinery WHERE farm_id IN ('farm_highveld', 'farm_karoo');",

    // 6. Parcels demo data
    "DELETE FROM land_parcels WHERE farm_id IN ('farm_highveld', 'farm_karoo');",

    // 7. Memberships, Invitations & Sessions
    "DELETE FROM member WHERE organizationId IN ('farm_highveld', 'farm_karoo') OR userId IN ('usr_owner_pieter', 'usr_agro_thandiwe', 'usr_mgr_sipho');",
    "DELETE FROM invitation WHERE organizationId IN ('farm_highveld', 'farm_karoo');",
    "DELETE FROM session WHERE activeOrganizationId IN ('farm_highveld', 'farm_karoo') OR userId IN ('usr_owner_pieter', 'usr_agro_thandiwe', 'usr_mgr_sipho');",
    "DELETE FROM account WHERE userId IN ('usr_owner_pieter', 'usr_agro_thandiwe', 'usr_mgr_sipho');",

    // 8. Demo Organizations (Tenants)
    "DELETE FROM organization WHERE id IN ('farm_highveld', 'farm_karoo');",

    // 9. Demo Users
    "DELETE FROM user WHERE id IN ('usr_owner_pieter', 'usr_agro_thandiwe', 'usr_mgr_sipho') OR email LIKE '%@highveldheritage.co.za';",
  ];

  for (const q of queries) {
    try {
      await libsqlClient.execute(q);
    } catch (err) {
      console.warn(`Query skipped or error: ${q}`, err);
    }
  }

  // Re-enable foreign keys
  try {
    await libsqlClient.execute("PRAGMA foreign_keys = ON;");
  } catch {}

  console.log("✅ Demo tenants and demo users disabled and purged successfully.");
}

const isDirectRun =
  (typeof require !== "undefined" &&
    typeof module !== "undefined" &&
    require.main === module) ||
  (typeof process !== "undefined" &&
    Boolean(
      process.argv?.[1] &&
        process.argv[1].replace(/\\/g, "/").includes("db/clean-demo")
    ));

if (isDirectRun) {
  cleanDemoData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Failed to clean demo data:", err);
      process.exit(1);
    });
}
