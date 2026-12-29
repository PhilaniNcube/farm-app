import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
  AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

// ============================================================================
// 1. BETTER AUTH CORE SCHEMA & ORGANIZATION PLUGIN (MULTI-TENANCY)
// ============================================================================

export const user = sqliteTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: integer("emailVerified", { mode: "boolean" })
      .notNull()
      .default(false),
    image: text("image"),
    phoneNumber: text("phoneNumber"),
    createdAt: text("createdAt").notNull().default(nowIso),
    updatedAt: text("updatedAt").notNull().default(nowIso),
  },
  (table) => [index("idx_user_email").on(table.email)]
);

export const organization = sqliteTable("organization", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  currency: text("currency").notNull().default("ZAR"),
  timezone: text("timezone").notNull().default("Africa/Johannesburg"),
  legalEntityName: text("legalEntityName"),
  metadata: text("metadata").notNull().default("{}"),
  createdAt: text("createdAt").notNull().default(nowIso),
  updatedAt: text("updatedAt").notNull().default(nowIso),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: text("expiresAt").notNull(),
    token: text("token").notNull().unique(),
    createdAt: text("createdAt").notNull().default(nowIso),
    updatedAt: text("updatedAt").notNull().default(nowIso),
    ipAddress: text("ipAddress"),
    userAgent: text("userAgent"),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    activeOrganizationId: text("activeOrganizationId").references(
      () => organization.id,
      { onDelete: "set null" }
    ),
  },
  (table) => [
    index("idx_session_userId").on(table.userId),
    index("idx_session_token").on(table.token),
  ]
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("accountId").notNull(),
    providerId: text("providerId").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("accessToken"),
    refreshToken: text("refreshToken"),
    idToken: text("idToken"),
    accessTokenExpiresAt: text("accessTokenExpiresAt"),
    refreshTokenExpiresAt: text("refreshTokenExpiresAt"),
    scope: text("scope"),
    password: text("password"),
    createdAt: text("createdAt").notNull().default(nowIso),
    updatedAt: text("updatedAt").notNull().default(nowIso),
  },
  (table) => [
    index("idx_account_userId").on(table.userId),
    uniqueIndex("idx_account_provider_account").on(
      table.providerId,
      table.accountId
    ),
  ]
);

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: text("expiresAt").notNull(),
  createdAt: text("createdAt").notNull().default(nowIso),
  updatedAt: text("updatedAt").notNull().default(nowIso),
});

export const member = sqliteTable(
  "member",
  {
    id: text("id").primaryKey(),
    organizationId: text("organizationId")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"), // 'owner', 'admin', 'manager', 'agronomist', 'member'
    permissions: text("permissions").notNull().default("[]"),
    createdAt: text("createdAt").notNull().default(nowIso),
  },
  (table) => [
    index("idx_member_org").on(table.organizationId),
    index("idx_member_user").on(table.userId),
    uniqueIndex("idx_member_org_user").on(table.organizationId, table.userId),
  ]
);

export const invitation = sqliteTable("invitation", {
  id: text("id").primaryKey(),
  organizationId: text("organizationId")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role").notNull().default("member"),
  status: text("status", {
    enum: ["pending", "accepted", "rejected", "canceled"],
  })
    .notNull()
    .default("pending"),
  expiresAt: text("expiresAt").notNull(),
  inviterId: text("inviterId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: text("createdAt").notNull().default(nowIso),
});

export const farmWorkers = sqliteTable(
  "farm_workers",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name"),
    employeeCode: text("employee_code"),
    workerType: text("worker_type", {
      enum: [
        "permanent_laborer",
        "seasonal_worker",
        "external_contractor",
        "attending_vet",
      ],
    })
      .notNull()
      .default("permanent_laborer"),
    organizationName: text("organization_name"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_farm_workers_farm").on(table.farmId, table.isActive),
    uniqueIndex("idx_farm_workers_code").on(table.farmId, table.employeeCode),
  ]
);

// ============================================================================
// 2. SPATIAL & LAND INFRASTRUCTURE
// ============================================================================

export const landParcels = sqliteTable(
  "land_parcels",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    parentParcelId: text("parent_parcel_id").references(
      (): AnySQLiteColumn => landParcels.id,
      { onDelete: "set null" }
    ),
    name: text("name").notNull(),
    code: text("code"),
    type: text("type", {
      enum: [
        "arable_field",
        "greenhouse",
        "orchard",
        "pasture_camp",
        "barn_shed",
        "kraal",
        "feedlot_pen",
      ],
    }).notNull(),
    boundaryGeojson: text("boundary_geojson"),
    areaHectares: real("area_hectares").notNull().default(0.0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    metadata: text("metadata").notNull().default("{}"),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_land_parcels_farm").on(table.farmId),
    index("idx_land_parcels_parent").on(table.parentParcelId),
  ]
);

// ============================================================================
// 3. INVENTORY & RESOURCE MANAGEMENT
// ============================================================================

export const inventoryItems = sqliteTable(
  "inventory_items",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category", {
      enum: [
        "seed",
        "fertilizer",
        "chemical_crop",
        "veterinary_drug",
        "feed_ingredient",
        "concentrate_lick",
        "fuel",
        "harvested_crop",
        "animal_product",
      ],
    }).notNull(),
    unitOfMeasure: text("unit_of_measure").notNull(),
    sku: text("sku"),
    reorderPoint: real("reorder_point").default(0.0),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_inventory_items_farm").on(table.farmId, table.category),
  ]
);

export const inventoryBatches = sqliteTable(
  "inventory_batches",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "cascade" }),
    batchNumber: text("batch_number"),
    quantityOnHand: real("quantity_on_hand").notNull().default(0.0),
    unitCost: real("unit_cost").notNull().default(0.0),
    expirationDate: text("expiration_date"),
    storageLocation: text("storage_location"),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [index("idx_inventory_batches_item").on(table.itemId)]
);

export const inventoryTransactions = sqliteTable(
  "inventory_transactions",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    batchId: text("batch_id")
      .notNull()
      .references(() => inventoryBatches.id, { onDelete: "restrict" }),
    quantityDelta: real("quantity_delta").notNull(),
    transactionType: text("transaction_type", {
      enum: [
        "purchase",
        "field_application",
        "animal_feed",
        "spoilage",
        "sale",
      ],
    }).notNull(),
    referenceId: text("reference_id"),
    createdBy: text("created_by").references(() => user.id),
    transactionAt: text("transaction_at").notNull().default(nowIso),
  },
  (table) => [index("idx_inventory_tx_batch").on(table.batchId)]
);

// ============================================================================
// 4. CROPS & PLANTING LIFECYCLE
// ============================================================================

export const cropCatalog = sqliteTable("crop_catalog", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  commonName: text("common_name").notNull(),
  botanicalName: text("botanical_name"),
  variety: text("variety").notNull(),
  typicalDaysToMaturity: integer("typical_days_to_maturity"),
  createdAt: text("created_at").notNull().default(nowIso),
});

export const cropPlantings = sqliteTable(
  "crop_plantings",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    landParcelId: text("land_parcel_id")
      .notNull()
      .references(() => landParcels.id, { onDelete: "restrict" }),
    cropCatalogId: text("crop_catalog_id")
      .notNull()
      .references(() => cropCatalog.id, { onDelete: "restrict" }),
    seasonIdentifier: text("season_identifier").notNull(),
    status: text("status", {
      enum: ["planned", "in_ground", "harvesting", "terminated", "destroyed"],
    })
      .notNull()
      .default("planned"),
    plantingDate: text("planting_date"),
    expectedHarvestDate: text("expected_harvest_date"),
    actualTerminationDate: text("actual_termination_date"),
    allocatedHectares: real("allocated_hectares").notNull(),
    targetYieldTons: real("target_yield_tons"),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_plantings_farm").on(table.farmId, table.status),
    index("idx_plantings_parcel").on(table.landParcelId),
  ]
);

export const cropActivities = sqliteTable(
  "crop_activities",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    plantingId: text("planting_id")
      .notNull()
      .references(() => cropPlantings.id, { onDelete: "cascade" }),
    activityType: text("activity_type", {
      enum: [
        "land_clearing",
        "tillage",
        "soil_amendment",
        "ridging",
        "mulching",
        "seeding",
        "transplanting",
        "replanting",
        "fertilization",
        "chemical_spray",
        "irrigation",
        "weeding",
        "thinning",
        "pruning",
        "trellising",
        "scouting",
        "sampling",
        "harvest",
        "mowing",
        "baling",
        "slashing",
        "residue_management",
        "field_maintenance",
        "other",
      ],
    }).notNull(),
    executedByUserId: text("executed_by_user_id").references(() => user.id),
    supervisorWorkerId: text("supervisor_worker_id").references(
      () => farmWorkers.id
    ),
    startedAt: text("started_at").notNull(),
    completedAt: text("completed_at"),
    weatherConditions: text("weather_conditions"),
    notes: text("notes"),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [index("idx_crop_activities_planting").on(table.plantingId)]
);

export const chemicalApplications = sqliteTable("chemical_applications", {
  id: text("id").primaryKey(),
  cropActivityId: text("crop_activity_id")
    .notNull()
    .references(() => cropActivities.id, { onDelete: "cascade" }),
  inventoryBatchId: text("inventory_batch_id")
    .notNull()
    .references(() => inventoryBatches.id, { onDelete: "restrict" }),
  targetPestDisease: text("target_pest_disease"),
  activeIngredient: text("active_ingredient"),
  applicationRatePerHa: real("application_rate_per_ha").notNull(),
  waterVolumePerHa: real("water_volume_per_ha"),
  phiDays: integer("phi_days").notNull().default(0),
  createdAt: text("created_at").notNull().default(nowIso),
});

// ============================================================================
// 5. LIVESTOCK SYSTEM (INDIVIDUALS & COHORTS)
// ============================================================================

export const livestockGroups = sqliteTable(
  "livestock_groups",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    trackingMode: text("tracking_mode", {
      enum: ["individual", "cohort_batch"],
    }).notNull(),
    species: text("species", {
      enum: ["cattle", "sheep", "goat", "pig", "chicken", "rabbit", "fish"],
    }).notNull(),
    breed: text("breed"),
    identifier: text("identifier").notNull(),
    rfidTag: text("rfid_tag"),
    sex: text("sex", {
      enum: ["male", "female", "castrated_male", "mixed_flock"],
    }).notNull(),
    birthDate: text("birth_date"),
    damId: text("dam_id").references((): AnySQLiteColumn => livestockGroups.id, {
      onDelete: "set null",
    }),
    sireId: text("sire_id").references(
      (): AnySQLiteColumn => livestockGroups.id,
      { onDelete: "set null" }
    ),
    currentParcelId: text("current_parcel_id").references(
      () => landParcels.id,
      { onDelete: "restrict" }
    ),
    initialHeadCount: integer("initial_head_count").notNull().default(1),
    currentHeadCount: integer("current_head_count").notNull().default(1),
    status: text("status", {
      enum: [
        "active",
        "sold",
        "culled",
        "slaughtered",
        "deceased",
        "quarantined",
      ],
    })
      .notNull()
      .default("active"),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_livestock_farm_status").on(table.farmId, table.status),
    index("idx_livestock_parcel").on(table.currentParcelId),
    uniqueIndex("idx_livestock_farm_identifier").on(
      table.farmId,
      table.identifier
    ),
  ]
);

export const livestockMovements = sqliteTable("livestock_movements", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  livestockGroupId: text("livestock_group_id")
    .notNull()
    .references(() => livestockGroups.id, { onDelete: "cascade" }),
  fromParcelId: text("from_parcel_id").references(() => landParcels.id, {
    onDelete: "restrict",
  }),
  toParcelId: text("to_parcel_id")
    .notNull()
    .references(() => landParcels.id, { onDelete: "restrict" }),
  movedByUserId: text("moved_by_user_id").references(() => user.id),
  headCount: integer("head_count").notNull(),
  movementReason: text("movement_reason"),
  movementAt: text("movement_at").notNull().default(nowIso),
});

export const livestockHealthTreatments = sqliteTable(
  "livestock_health_treatments",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    livestockGroupId: text("livestock_group_id")
      .notNull()
      .references(() => livestockGroups.id, { onDelete: "cascade" }),
    inventoryBatchId: text("inventory_batch_id").references(
      () => inventoryBatches.id,
      { onDelete: "restrict" }
    ),
    treatmentType: text("treatment_type", {
      enum: [
        "vaccination",
        "antibiotic",
        "deworming",
        "surgery",
        "hoof_care",
        "dipping",
      ],
    }).notNull(),
    recordedBy: text("recorded_by")
      .notNull()
      .references(() => user.id),
    administeredByWorkerId: text("administered_by_worker_id").references(
      () => farmWorkers.id,
      { onDelete: "set null" }
    ),
    administratorNameOverride: text("administrator_name_override"),
    supervisingVetName: text("supervising_vet_name"),
    vetPrescriptionNumber: text("vet_prescription_number"),
    dosage: real("dosage").notNull(),
    dosageUnit: text("dosage_unit").notNull(),
    administrationRoute: text("administration_route"),
    meatWithdrawalDays: integer("meat_withdrawal_days").notNull().default(0),
    milkWithdrawalDays: integer("milk_withdrawal_days").notNull().default(0),
    treatedAt: text("treated_at").notNull().default(nowIso),
    notes: text("notes"),
  },
  (table) => [index("idx_health_livestock").on(table.livestockGroupId)]
);

export const livestockWeightLogs = sqliteTable(
  "livestock_weight_logs",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    livestockGroupId: text("livestock_group_id")
      .notNull()
      .references(() => livestockGroups.id, { onDelete: "cascade" }),
    recordedBy: text("recorded_by").references(() => user.id),
    weightKg: real("weight_kg").notNull(),
    isSampleAverage: integer("is_sample_average", { mode: "boolean" })
      .notNull()
      .default(false),
    weighedAt: text("weighed_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_weight_logs_group").on(table.livestockGroupId, table.weighedAt),
  ]
);

// ============================================================================
// 6. PRODUCTION & HARVEST YIELDS
// ============================================================================

export const productionYields = sqliteTable(
  "production_yields",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    sourceType: text("source_type", {
      enum: ["crop_planting", "livestock_group"],
    }).notNull(),
    cropPlantingId: text("crop_planting_id").references(
      () => cropPlantings.id,
      { onDelete: "set null" }
    ),
    livestockGroupId: text("livestock_group_id").references(
      () => livestockGroups.id,
      { onDelete: "set null" }
    ),
    recordedBy: text("recorded_by").references(() => user.id),
    commodityName: text("commodity_name").notNull(),
    quantity: real("quantity").notNull(),
    unitOfMeasure: text("unit_of_measure").notNull(),
    qualityGrade: text("quality_grade"),
    harvestedAt: text("harvested_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_yields_crop").on(table.cropPlantingId),
    index("idx_yields_livestock").on(table.livestockGroupId),
  ]
);

// ============================================================================
// 7. PURCHASES, INVOICES & COST ATTRIBUTION
// ============================================================================

export const chartOfAccounts = sqliteTable(
  "chart_of_accounts",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    accountCode: text("account_code").notNull(),
    name: text("name").notNull(),
    classification: text("classification", {
      enum: [
        "revenue",
        "direct_cost_crop",
        "direct_cost_livestock",
        "operating_expense",
        "overhead_expense",
        "asset",
        "liability",
      ],
    }).notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (table) => [
    uniqueIndex("idx_coa_farm_code").on(table.farmId, table.accountCode),
  ]
);

export const farmSuppliers = sqliteTable(
  "farm_suppliers",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category", {
      enum: [
        "fuel_station",
        "coop_agri_store",
        "hardware_workshop",
        "feed_vet_supplier",
        "utility_municipal",
        "service_contractor",
        "other",
      ],
    })
      .notNull()
      .default("other"),
    phone: text("phone"),
    accountNumber: text("account_number"),
    notes: text("notes"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [index("idx_farm_suppliers_farm").on(table.farmId, table.isActive)]
);

export const purchases = sqliteTable(
  "purchases",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    supplierId: text("supplier_id").references(() => farmSuppliers.id, {
      onDelete: "set null",
    }),
    vendorName: text("vendor_name").notNull(),
    invoiceNumber: text("invoice_number"),
    purchaseDate: text("purchase_date").notNull(),
    status: text("status", {
      enum: ["draft", "received", "paid", "cancelled"],
    })
      .notNull()
      .default("received"),
    totalTaxAmount: real("total_tax_amount").default(0.0),
    totalGrossAmount: real("total_gross_amount").notNull(),
    paymentMethod: text("payment_method"),
    receiptImageUrl: text("receipt_image_url"),
    recordedBy: text("recorded_by")
      .notNull()
      .references(() => user.id),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_purchases_farm").on(table.farmId, table.purchaseDate),
    index("idx_purchases_supplier").on(table.supplierId),
  ]
);

export const purchaseLineItems = sqliteTable(
  "purchase_line_items",
  {
    id: text("id").primaryKey(),
    purchaseId: text("purchase_id")
      .notNull()
      .references(() => purchases.id, { onDelete: "cascade" }),
    lineDestination: text("line_destination", {
      enum: [
        "inventory_stock",
        "direct_crop",
        "direct_livestock",
        "farm_overhead",
      ],
    }).notNull(),
    description: text("description").notNull(),
    quantity: real("quantity").notNull(),
    unitOfMeasure: text("unit_of_measure").notNull(),
    unitPriceNet: real("unit_price_net").notNull(),
    taxRate: real("tax_rate").default(0.15),
    lineTotalNet: real("line_total_net").generatedAlwaysAs(
      sql`ROUND(quantity * unit_price_net, 2)`,
      { mode: "stored" }
    ),
    inventoryItemId: text("inventory_item_id").references(
      () => inventoryItems.id,
      { onDelete: "set null" }
    ),
    createdInventoryBatchId: text("created_inventory_batch_id").references(
      () => inventoryBatches.id,
      { onDelete: "set null" }
    ),
    cropPlantingId: text("crop_planting_id").references(
      () => cropPlantings.id,
      { onDelete: "set null" }
    ),
    cropCatalogId: text("crop_catalog_id").references(
      () => cropCatalog.id,
      { onDelete: "set null" }
    ),
    livestockGroupId: text("livestock_group_id").references(
      () => livestockGroups.id,
      { onDelete: "set null" }
    ),
    livestockSpecies: text("livestock_species", {
      enum: ["cattle", "sheep", "goat", "pig", "chicken", "rabbit", "fish"],
    }),
    landParcelId: text("land_parcel_id").references(() => landParcels.id, {
      onDelete: "set null",
    }),
    accountId: text("account_id")
      .notNull()
      .references(() => chartOfAccounts.id, { onDelete: "restrict" }),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_purchase_lines_parent").on(table.purchaseId),
    index("idx_purchase_lines_crop").on(table.cropPlantingId),
    index("idx_purchase_lines_catalog").on(table.cropCatalogId),
    index("idx_purchase_lines_livestock").on(table.livestockGroupId),
    index("idx_purchase_lines_species").on(table.livestockSpecies),
  ]
);

// ============================================================================
// 7B. SALES, INCOME & REVENUE ATTRIBUTION
// ============================================================================

export const sales = sqliteTable(
  "sales",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    buyerName: text("buyer_name").notNull(),
    invoiceNumber: text("invoice_number"),
    saleDate: text("sale_date").notNull(),
    status: text("status", {
      enum: ["draft", "invoiced", "paid", "cancelled"],
    })
      .notNull()
      .default("paid"),
    totalTaxAmount: real("total_tax_amount").default(0.0),
    totalGrossAmount: real("total_gross_amount").notNull(),
    paymentMethod: text("payment_method"),
    notes: text("notes"),
    recordedBy: text("recorded_by")
      .notNull()
      .references(() => user.id),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [index("idx_sales_farm").on(table.farmId, table.saleDate)]
);

export const saleLineItems = sqliteTable(
  "sale_line_items",
  {
    id: text("id").primaryKey(),
    saleId: text("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    sourceType: text("source_type", {
      enum: ["crop_sale", "livestock_sale", "animal_product", "other_income"],
    }).notNull(),
    description: text("description").notNull(),
    quantity: real("quantity").notNull(),
    unitOfMeasure: text("unit_of_measure").notNull(),
    unitPriceNet: real("unit_price_net").notNull(),
    taxRate: real("tax_rate").default(0.15),
    lineTotalNet: real("line_total_net").generatedAlwaysAs(
      sql`ROUND(quantity * unit_price_net, 2)`,
      { mode: "stored" }
    ),
    cropPlantingId: text("crop_planting_id").references(
      () => cropPlantings.id,
      { onDelete: "set null" }
    ),
    cropCatalogId: text("crop_catalog_id").references(
      () => cropCatalog.id,
      { onDelete: "set null" }
    ),
    livestockGroupId: text("livestock_group_id").references(
      () => livestockGroups.id,
      { onDelete: "set null" }
    ),
    livestockSpecies: text("livestock_species", {
      enum: ["cattle", "sheep", "goat", "pig", "chicken", "rabbit", "fish"],
    }),
    productionYieldId: text("production_yield_id").references(
      () => productionYields.id,
      { onDelete: "set null" }
    ),
    accountId: text("account_id")
      .notNull()
      .references(() => chartOfAccounts.id, { onDelete: "restrict" }),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_sale_lines_parent").on(table.saleId),
    index("idx_sale_lines_crop").on(table.cropPlantingId),
    index("idx_sale_lines_catalog").on(table.cropCatalogId),
    index("idx_sale_lines_livestock").on(table.livestockGroupId),
    index("idx_sale_lines_species").on(table.livestockSpecies),
  ]
);

// ============================================================================
// 7C. GENERAL FARM EXPENSES & AD-HOC COSTS
// ============================================================================

export const farmExpenses = sqliteTable(
  "farm_expenses",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    expenseDate: text("expense_date").notNull(),
    category: text("category", {
      enum: [
        "seasonal_labor",
        "land_clearing_prep",
        "contractor_service",
        "permanent_labor",
        "repairs_maintenance",
        "utilities_water_power",
        "fuel_transport",
        "rent_rates_insurance",
        "admin_misc",
      ],
    }).notNull(),
    description: text("description").notNull(),
    payeeName: text("payee_name").notNull(),
    supplierId: text("supplier_id").references(() => farmSuppliers.id, {
      onDelete: "set null",
    }),
    workerId: text("worker_id").references(() => farmWorkers.id, {
      onDelete: "set null",
    }),
    amountNet: real("amount_net").notNull(),
    taxRate: real("tax_rate").notNull().default(0.0),
    taxAmount: real("tax_amount").notNull().default(0.0),
    totalGrossAmount: real("total_gross_amount").notNull(),
    paymentMethod: text("payment_method"),
    status: text("status", {
      enum: ["draft", "unpaid", "paid", "cancelled"],
    })
      .notNull()
      .default("paid"),
    referenceNumber: text("reference_number"),
    notes: text("notes"),
    landParcelId: text("land_parcel_id").references(() => landParcels.id, {
      onDelete: "set null",
    }),
    cropPlantingId: text("crop_planting_id").references(
      () => cropPlantings.id,
      { onDelete: "set null" }
    ),
    cropCatalogId: text("crop_catalog_id").references(
      () => cropCatalog.id,
      { onDelete: "set null" }
    ),
    livestockGroupId: text("livestock_group_id").references(
      () => livestockGroups.id,
      { onDelete: "set null" }
    ),
    livestockSpecies: text("livestock_species", {
      enum: ["cattle", "sheep", "goat", "pig", "chicken", "rabbit", "fish"],
    }),
    accountId: text("account_id")
      .notNull()
      .references(() => chartOfAccounts.id, { onDelete: "restrict" }),
    recordedBy: text("recorded_by")
      .notNull()
      .references(() => user.id),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_farm_expenses_farm").on(table.farmId, table.expenseDate),
    index("idx_farm_expenses_supplier").on(table.supplierId),
    index("idx_farm_expenses_crop").on(table.cropPlantingId),
    index("idx_farm_expenses_livestock").on(table.livestockGroupId),
    index("idx_farm_expenses_parcel").on(table.landParcelId),
  ]
);

// ============================================================================
// 8. OVERHEAD ENGINE: MACHINERY & LABOR CREWS
// ============================================================================

export const farmMachinery = sqliteTable("farm_machinery", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type", {
    enum: [
      "tractor",
      "harvester",
      "implement",
      "irrigation_pump",
      "generator",
      "vehicle",
    ],
  }).notNull(),
  hourlyFuelBurnLiters: real("hourly_fuel_burn_liters").default(0.0),
  hourlyMaintenanceRate: real("hourly_maintenance_rate").default(0.0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(nowIso),
});

export const machineryUsageLogs = sqliteTable(
  "machinery_usage_logs",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    machineryId: text("machinery_id")
      .notNull()
      .references(() => farmMachinery.id, { onDelete: "restrict" }),
    operatorWorkerId: text("operator_worker_id").references(
      () => farmWorkers.id
    ),
    cropPlantingId: text("crop_planting_id").references(
      () => cropPlantings.id,
      { onDelete: "set null" }
    ),
    cropCatalogId: text("crop_catalog_id").references(
      () => cropCatalog.id,
      { onDelete: "set null" }
    ),
    livestockGroupId: text("livestock_group_id").references(
      () => livestockGroups.id,
      { onDelete: "set null" }
    ),
    livestockSpecies: text("livestock_species", {
      enum: ["cattle", "sheep", "goat", "pig", "chicken", "rabbit", "fish"],
    }),
    landParcelId: text("land_parcel_id").references(() => landParcels.id, {
      onDelete: "set null",
    }),
    hoursRun: real("hours_run").notNull(),
    loggedDate: text("logged_date").notNull(),
    fuelAllocatedLiters: real("fuel_allocated_liters"),
    createdAt: text("created_at").notNull().default(nowIso),
  }
);

export const farmLaborCrews = sqliteTable("farm_labor_crews", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  crewName: text("crew_name").notNull(),
  defaultHourlyRate: real("default_hourly_rate").notNull(),
  createdAt: text("created_at").notNull().default(nowIso),
});

export const laborAllocationLogs = sqliteTable(
  "labor_allocation_logs",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    crewId: text("crew_id").references(() => farmLaborCrews.id, {
      onDelete: "restrict",
    }),
    supervisorUserId: text("supervisor_user_id").references(() => user.id),
    cropPlantingId: text("crop_planting_id").references(
      () => cropPlantings.id,
      { onDelete: "set null" }
    ),
    cropCatalogId: text("crop_catalog_id").references(
      () => cropCatalog.id,
      { onDelete: "set null" }
    ),
    livestockGroupId: text("livestock_group_id").references(
      () => livestockGroups.id,
      { onDelete: "set null" }
    ),
    livestockSpecies: text("livestock_species", {
      enum: ["cattle", "sheep", "goat", "pig", "chicken", "rabbit", "fish"],
    }),
    landParcelId: text("land_parcel_id").references(() => landParcels.id, {
      onDelete: "set null",
    }),
    numberOfWorkers: integer("number_of_workers").notNull(),
    hoursWorked: real("hours_worked").notNull(),
    effectiveHourlyRate: real("effective_hourly_rate").notNull(),
    totalLaborCost: real("total_labor_cost").generatedAlwaysAs(
      sql`ROUND(number_of_workers * hours_worked * effective_hourly_rate, 2)`,
      { mode: "stored" }
    ),
    workDate: text("work_date").notNull(),
    taskDescription: text("task_description"),
    createdAt: text("created_at").notNull().default(nowIso),
  },
  (table) => [
    index("idx_labor_planting").on(table.cropPlantingId),
    index("idx_labor_livestock").on(table.livestockGroupId),
  ]
);

