import { db, libsqlClient } from "./index";
import { ensureSchemaInitialized } from "./setup";
import * as schema from "./schema";
import { count } from "drizzle-orm";
import { getRolePermissions } from "@/lib/permissions";

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded() {
  const isDemoEnabled =
    process.env.ENABLE_DEMO === "true" ||
    process.env.NEXT_PUBLIC_ENABLE_DEMO === "true";

  if (!isDemoEnabled) {
    return;
  }

  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    await ensureSchemaInitialized();
    const existingOrgs = await db.select({ value: count() }).from(schema.organization);
    if ((existingOrgs[0]?.value ?? 0) > 0) {
      return;
    }
    await runSeed();
  })();
  return seedPromise;
}

export async function runSeed() {
  await ensureSchemaInitialized();

  // Check again inside transaction/seed
  const existing = await db.select({ value: count() }).from(schema.organization);
  if ((existing[0]?.value ?? 0) > 0) {
    console.log("ℹ️ Database already seeded.");
    return;
  }

  console.log("🌱 Seeding Multi-Tenant Farm Management Database...");

  // 1. Users (Better Auth Identity Foundation)
  await db.insert(schema.user).values([
    {
      id: "usr_owner_pieter",
      name: "Pieter van der Merwe",
      email: "pieter@highveldheritage.co.za",
      emailVerified: true,
      phoneNumber: "+27 82 441 9820",
      image: "",
    },
    {
      id: "usr_agro_thandiwe",
      name: "Dr. Thandiwe Ndlovu",
      email: "thandiwe@highveldheritage.co.za",
      emailVerified: true,
      phoneNumber: "+27 83 910 3312",
      image: "",
    },
    {
      id: "usr_mgr_sipho",
      name: "Sipho Dlamini",
      email: "sipho@highveldheritage.co.za",
      emailVerified: true,
      phoneNumber: "+27 76 502 1184",
      image: "",
    },
  ]);

  // 2. Organizations (Farms)
  await db.insert(schema.organization).values([
    {
      id: "farm_highveld",
      name: "Highveld Heritage Estate",
      slug: "highveld-heritage",
      currency: "ZAR",
      timezone: "Africa/Johannesburg",
      legalEntityName: "Highveld Heritage Agri (Pty) Ltd",
      metadata: JSON.stringify({
        isDemo: true,
        province: "Mpumalanga",
        nearestTown: "Bethal",
        rainSeason: "Summer (Oct - Mar)",
        totalTitleDeedHa: 1450,
      }),
    },
    {
      id: "farm_karoo",
      name: "Karoo Sun Agri Holdings",
      slug: "karoo-sun",
      currency: "ZAR",
      timezone: "Africa/Johannesburg",
      legalEntityName: "Karoo Sun Boerdery CC",
      metadata: JSON.stringify({
        isDemo: true,
        province: "Northern Cape",
        nearestTown: "Colesberg",
        rainSeason: "Late Summer / Arid",
        totalTitleDeedHa: 3200,
      }),
    },
  ]);

  // 3. Organization Members (RBAC Bridge)
  await db.insert(schema.member).values([
    {
      id: "mem_1",
      organizationId: "farm_highveld",
      userId: "usr_owner_pieter",
      role: "owner",
      permissions: JSON.stringify(getRolePermissions("owner")),
    },
    {
      id: "mem_2",
      organizationId: "farm_highveld",
      userId: "usr_agro_thandiwe",
      role: "agronomist",
      permissions: JSON.stringify(getRolePermissions("agronomist")),
    },
    {
      id: "mem_3",
      organizationId: "farm_highveld",
      userId: "usr_mgr_sipho",
      role: "manager",
      permissions: JSON.stringify(getRolePermissions("manager")),
    },
    {
      id: "mem_4",
      organizationId: "farm_karoo",
      userId: "usr_owner_pieter",
      role: "owner",
      permissions: JSON.stringify(getRolePermissions("owner")),
    },
    {
      id: "mem_5",
      organizationId: "farm_karoo",
      userId: "usr_mgr_sipho",
      role: "admin",
      permissions: JSON.stringify(getRolePermissions("admin")),
    },
  ]);

  // 4. Physical Farm Workers (Decoupled from system logins)
  await db.insert(schema.farmWorkers).values([
    {
      id: "wrk_1",
      farmId: "farm_highveld",
      firstName: "Bongani",
      lastName: "Maseko",
      employeeCode: "HHE-001",
      workerType: "permanent_laborer",
      organizationName: "Highveld Field Ops",
      isActive: true,
    },
    {
      id: "wrk_2",
      farmId: "farm_highveld",
      firstName: "Johannes",
      lastName: "Mahlangu",
      employeeCode: "HHE-002",
      workerType: "permanent_laborer",
      organizationName: "Highveld Livestock Unit",
      isActive: true,
    },
    {
      id: "wrk_3",
      farmId: "farm_highveld",
      firstName: "Lindiwe",
      lastName: "Nkosi",
      employeeCode: "HHE-S14",
      workerType: "seasonal_worker",
      organizationName: "Harvest Crew Alpha",
      isActive: true,
    },
    {
      id: "wrk_4",
      farmId: "farm_highveld",
      firstName: "Dr. Johan",
      lastName: "Botha (BVSc)",
      employeeCode: "VET-01",
      workerType: "attending_vet",
      organizationName: "Highveld Veterinary Services",
      isActive: true,
    },
    {
      id: "wrk_5",
      farmId: "farm_highveld",
      firstName: "Kobus",
      lastName: "Steyn",
      employeeCode: "CON-09",
      workerType: "external_contractor",
      organizationName: "AeroSpray Drone & Boom Contractors",
      isActive: true,
    },
    {
      id: "wrk_6",
      farmId: "farm_karoo",
      firstName: "Dawid",
      lastName: "Koopman",
      employeeCode: "KSB-001",
      workerType: "permanent_laborer",
      organizationName: "Karoo Stockmen",
      isActive: true,
    },
  ]);

  // 5. Spatial & Land Infrastructure (Land Parcels)
  await db.insert(schema.landParcels).values([
    {
      id: "prc_north_block",
      farmId: "farm_highveld",
      parentParcelId: null,
      name: "North Pivot Block A1",
      code: "BLK-A1",
      type: "arable_field",
      areaHectares: 185.5,
      isActive: true,
      boundaryGeojson: JSON.stringify({
        type: "Polygon",
        coordinates: [
          [
            [29.461, -26.442],
            [29.478, -26.442],
            [29.478, -26.455],
            [29.461, -26.455],
            [29.461, -26.442],
          ],
        ],
      }),
      metadata: JSON.stringify({
        soilType: "Hutton Red Sandy Loam",
        irrigation: "Valley 8-Tower Center Pivot",
        pH: 6.4,
      }),
    },
    {
      id: "prc_east_dryland",
      farmId: "farm_highveld",
      parentParcelId: null,
      name: "East Dryland Flats B2",
      code: "BLK-B2",
      type: "arable_field",
      areaHectares: 240.0,
      isActive: true,
      boundaryGeojson: JSON.stringify({
        type: "Polygon",
        coordinates: [
          [
            [29.48, -26.442],
            [29.502, -26.442],
            [29.502, -26.458],
            [29.48, -26.458],
            [29.48, -26.442],
          ],
        ],
      }),
      metadata: JSON.stringify({
        soilType: "Avalon Loam",
        irrigation: "Dryland (Rainfed)",
        pH: 6.1,
      }),
    },
    {
      id: "prc_macadamia_orchard",
      farmId: "farm_highveld",
      parentParcelId: null,
      name: "Valley Macadamia Orchard C1",
      code: "ORC-C1",
      type: "orchard",
      areaHectares: 64.0,
      isActive: true,
      metadata: JSON.stringify({
        soilType: "Alluvial Deep Loam",
        irrigation: "Micro-jet Dripper Automated",
        treeSpacing: "8m x 4m",
      }),
    },
    {
      id: "prc_sweetveld_camp1",
      farmId: "farm_highveld",
      parentParcelId: null,
      name: "Olifants Vlei Pasture Camp 1",
      code: "CMP-01",
      type: "pasture_camp",
      areaHectares: 310.0,
      isActive: true,
      metadata: JSON.stringify({
        grassSpecies: "Eragrostis curvula & Smuts Finger",
        carryingCapacityHaPerLSU: 3.5,
        waterPoints: 3,
      }),
    },
    {
      id: "prc_sweetveld_camp2",
      farmId: "farm_highveld",
      parentParcelId: "prc_sweetveld_camp1",
      name: "Olifants Vlei Grazing Sub-Camp 1B",
      code: "CMP-01B",
      type: "pasture_camp",
      areaHectares: 125.0,
      isActive: true,
      metadata: JSON.stringify({
        grassSpecies: "Kikuyu / Ryegrass Overseeded",
        carryingCapacityHaPerLSU: 2.2,
        waterPoints: 2,
      }),
    },
    {
      id: "prc_feedlot_kraal",
      farmId: "farm_highveld",
      parentParcelId: null,
      name: "Central Handling Kraal & Feedlot Pen 4",
      code: "FDL-04",
      type: "feedlot_pen",
      areaHectares: 8.5,
      isActive: true,
      metadata: JSON.stringify({
        bunkSpaceMeters: 180,
        headCapacity: 450,
        crushPenEquipped: true,
      }),
    },
    {
      id: "prc_broiler_house",
      farmId: "farm_highveld",
      parentParcelId: null,
      name: "Environmentally Controlled Broiler Shed 2",
      code: "SHD-B2",
      type: "barn_shed",
      areaHectares: 1.2,
      isActive: true,
      metadata: JSON.stringify({
        ventilation: "Tunnel Negative Pressure",
        birdCapacity: 25000,
      }),
    },
    {
      id: "prc_karoo_camp",
      farmId: "farm_karoo",
      parentParcelId: null,
      name: "Groot Karoo Bossieveld Camp North",
      code: "KRO-N1",
      type: "pasture_camp",
      areaHectares: 1250.0,
      isActive: true,
      metadata: JSON.stringify({
        grassSpecies: "Karoo Bush & Bushman Grass",
        waterPoints: "Solar Borehole #4",
      }),
    },
  ]);

  // 6. Inventory Items & Batches
  await db.insert(schema.inventoryItems).values([
    {
      id: "inv_seed_maize",
      farmId: "farm_highveld",
      name: "DEKALB DKC 78-45BR Yellow Maize Seed",
      category: "seed",
      unitOfMeasure: "bag_50kg",
      sku: "SEED-DKC7845",
      reorderPoint: 20,
    },
    {
      id: "inv_fert_map",
      farmId: "farm_highveld",
      name: "Omnia MAP + Zn Starter Fertilizer",
      category: "fertilizer",
      unitOfMeasure: "ton",
      sku: "FERT-MAP-ZN",
      reorderPoint: 15,
    },
    {
      id: "inv_chem_glyphosate",
      farmId: "farm_highveld",
      name: "Roundup PowerMAX (Glyphosate 540g/L)",
      category: "chemical_crop",
      unitOfMeasure: "liter",
      sku: "CHEM-GLY-540",
      reorderPoint: 200,
    },
    {
      id: "inv_vet_ivermectin",
      farmId: "farm_highveld",
      name: "Ivomec Gold 1% Injectable Parasiticide",
      category: "veterinary_drug",
      unitOfMeasure: "dose",
      sku: "VET-IVM-01",
      reorderPoint: 150,
    },
    {
      id: "inv_vet_multivax",
      farmId: "farm_highveld",
      name: "Multivax-P Plus Clostridial Vaccine",
      category: "veterinary_drug",
      unitOfMeasure: "dose",
      sku: "VET-MVX-P",
      reorderPoint: 250,
    },
    {
      id: "inv_fuel_diesel",
      farmId: "farm_highveld",
      name: "Bulk Farm Diesel 50ppm",
      category: "fuel",
      unitOfMeasure: "liter",
      sku: "FUEL-DSL-50",
      reorderPoint: 5000,
    },
  ]);

  await db.insert(schema.inventoryBatches).values([
    {
      id: "bat_maize_2026",
      farmId: "farm_highveld",
      itemId: "inv_seed_maize",
      batchNumber: "LOT-DKC-2609A",
      quantityOnHand: 84,
      unitCost: 4250.0,
      expirationDate: "2027-08-30",
      storageLocation: "Main Seed Store Room A",
    },
    {
      id: "bat_fert_2026",
      farmId: "farm_highveld",
      itemId: "inv_fert_map",
      batchNumber: "OMN-2026-104",
      quantityOnHand: 42.5,
      unitCost: 11800.0,
      expirationDate: "2028-12-31",
      storageLocation: "Fertilizer Bunker #2",
    },
    {
      id: "bat_chem_gly",
      farmId: "farm_highveld",
      itemId: "inv_chem_glyphosate",
      batchNumber: "BAY-GL-8821",
      quantityOnHand: 460,
      unitCost: 145.0,
      expirationDate: "2027-11-15",
      storageLocation: "Locked Agrochemical Vault",
    },
    {
      id: "bat_vet_ivm",
      farmId: "farm_highveld",
      itemId: "inv_vet_ivermectin",
      batchNumber: "BI-IVM-992",
      quantityOnHand: 380,
      unitCost: 18.5,
      expirationDate: "2027-05-01",
      storageLocation: "Vet Cold Chain Fridge #1",
    },
    {
      id: "bat_vet_mvx",
      farmId: "farm_highveld",
      itemId: "inv_vet_multivax",
      batchNumber: "MSD-MVX-410",
      quantityOnHand: 620,
      unitCost: 14.2,
      expirationDate: "2027-03-20",
      storageLocation: "Vet Cold Chain Fridge #1",
    },
    {
      id: "bat_diesel_oct",
      farmId: "farm_highveld",
      itemId: "inv_fuel_diesel",
      batchNumber: "ENGEN-OCT26",
      quantityOnHand: 14200,
      unitCost: 21.45,
      expirationDate: null,
      storageLocation: "Central Bowser Tank 25,000L",
    },
  ]);

  // 7. Crops & Planting Lifecycle
  await db.insert(schema.cropCatalog).values([
    {
      id: "crp_yellow_maize",
      farmId: "farm_highveld",
      commonName: "Yellow Maize",
      botanicalName: "Zea mays",
      variety: "DEKALB DKC 78-45BR (Bt + Roundup Ready)",
      typicalDaysToMaturity: 135,
    },
    {
      id: "crp_soybean",
      farmId: "farm_highveld",
      commonName: "Soybeans",
      botanicalName: "Glycine max",
      variety: "Pannar PAN 1521R",
      typicalDaysToMaturity: 140,
    },
    {
      id: "crp_macadamia",
      farmId: "farm_highveld",
      commonName: "Macadamia Nuts",
      botanicalName: "Macadamia integrifolia",
      variety: "Beaumont (695) & Nelmak 2",
      typicalDaysToMaturity: 210,
    },
    {
      id: "crp_winter_wheat",
      farmId: "farm_highveld",
      commonName: "Irrigated Winter Wheat",
      botanicalName: "Triticum aestivum",
      variety: "SST 8156",
      typicalDaysToMaturity: 150,
    },
  ]);

  await db.insert(schema.cropPlantings).values([
    {
      id: "plt_maize_26_a1",
      farmId: "farm_highveld",
      landParcelId: "prc_north_block",
      cropCatalogId: "crp_yellow_maize",
      seasonIdentifier: "2026/2027 Summer",
      status: "in_ground",
      plantingDate: "2026-10-12",
      expectedHarvestDate: "2027-03-15",
      allocatedHectares: 185.5,
      targetYieldTons: 2226.0, // 12t/ha under pivot
    },
    {
      id: "plt_soy_26_b2",
      farmId: "farm_highveld",
      landParcelId: "prc_east_dryland",
      cropCatalogId: "crp_soybean",
      seasonIdentifier: "2026/2027 Summer",
      status: "planned",
      plantingDate: "2026-11-10",
      expectedHarvestDate: "2027-04-05",
      allocatedHectares: 240.0,
      targetYieldTons: 768.0, // 3.2t/ha dryland
    },
    {
      id: "plt_mac_26_c1",
      farmId: "farm_highveld",
      landParcelId: "prc_macadamia_orchard",
      cropCatalogId: "crp_macadamia",
      seasonIdentifier: "2026/2027 Perennial",
      status: "in_ground",
      plantingDate: "2021-09-01",
      expectedHarvestDate: "2027-04-20",
      allocatedHectares: 64.0,
      targetYieldTons: 224.0, // 3.5t/ha NIS
    },
    {
      id: "plt_wheat_26_a1_hist",
      farmId: "farm_highveld",
      landParcelId: "prc_north_block",
      cropCatalogId: "crp_winter_wheat",
      seasonIdentifier: "2026 Winter Rotation",
      status: "terminated",
      plantingDate: "2026-05-15",
      expectedHarvestDate: "2026-10-02",
      actualTerminationDate: "2026-10-04",
      allocatedHectares: 185.5,
      targetYieldTons: 1391.25,
    },
  ]);

  await db.insert(schema.cropActivities).values([
    {
      id: "act_1",
      farmId: "farm_highveld",
      plantingId: "plt_maize_26_a1",
      activityType: "seeding",
      executedByUserId: "usr_agro_thandiwe",
      supervisorWorkerId: "wrk_1",
      startedAt: "2026-10-12T06:00:00Z",
      completedAt: "2026-10-14T17:30:00Z",
      weatherConditions: "24°C, Clear, Wind NE 12km/h, Soil Temp 18.5°C",
      notes: "Precision planter at 75,000 plants/ha with starter MAP+Zn band placed.",
    },
    {
      id: "act_2",
      farmId: "farm_highveld",
      plantingId: "plt_maize_26_a1",
      activityType: "chemical_spray",
      executedByUserId: "usr_agro_thandiwe",
      supervisorWorkerId: "wrk_5",
      startedAt: "2026-10-22T05:30:00Z",
      completedAt: "2026-10-22T11:15:00Z",
      weatherConditions: "19°C, Calm, Humidity 68%, Delta-T 4.2",
      notes: "Pre-emergence residual & knockdown burndown across Block A1.",
    },
    {
      id: "act_3",
      farmId: "farm_highveld",
      plantingId: "plt_mac_26_c1",
      activityType: "scouting",
      executedByUserId: "usr_agro_thandiwe",
      supervisorWorkerId: "wrk_1",
      startedAt: "2026-10-28T07:00:00Z",
      completedAt: "2026-10-28T12:00:00Z",
      weatherConditions: "27°C, Partly Cloudy",
      notes: "Nut set evaluation & two-spotted stink bug trap count (below threshold).",
    },
  ]);

  await db.insert(schema.chemicalApplications).values([
    {
      id: "chem_app_1",
      cropActivityId: "act_2",
      inventoryBatchId: "bat_chem_gly",
      targetPestDisease: "Annual broadleaf weeds & Cyperus",
      activeIngredient: "Glyphosate 540g/L",
      applicationRatePerHa: 2.2,
      waterVolumePerHa: 180.0,
      phiDays: 56,
    },
  ]);

  // 8. Livestock System (Individuals & Cohorts)
  await db.insert(schema.livestockGroups).values([
    {
      id: "lvs_bull_apollo",
      farmId: "farm_highveld",
      trackingMode: "individual",
      species: "cattle",
      breed: "Stud Brahman",
      identifier: "BR-2022-001 (Apollo)",
      rfidTag: "982-000412890112",
      sex: "male",
      birthDate: "2022-08-14",
      damId: null,
      sireId: null,
      currentParcelId: "prc_sweetveld_camp1",
      initialHeadCount: 1,
      currentHeadCount: 1,
      status: "active",
    },
    {
      id: "lvs_cow_duchess",
      farmId: "farm_highveld",
      trackingMode: "individual",
      species: "cattle",
      breed: "Stud Brahman",
      identifier: "BR-2021-014 (Duchess)",
      rfidTag: "982-000412890198",
      sex: "female",
      birthDate: "2021-09-03",
      damId: null,
      sireId: null,
      currentParcelId: "prc_sweetveld_camp1",
      initialHeadCount: 1,
      currentHeadCount: 1,
      status: "active",
    },
    {
      id: "lvs_heifer_nala",
      farmId: "farm_highveld",
      trackingMode: "individual",
      species: "cattle",
      breed: "Stud Brahman",
      identifier: "BR-2025-088 (Nala)",
      rfidTag: "982-000412894501",
      sex: "female",
      birthDate: "2025-10-19",
      damId: "lvs_cow_duchess",
      sireId: "lvs_bull_apollo",
      currentParcelId: "prc_sweetveld_camp2",
      initialHeadCount: 1,
      currentHeadCount: 1,
      status: "active",
    },
    {
      id: "lvs_bonsmara_herd",
      farmId: "farm_highveld",
      trackingMode: "cohort_batch",
      species: "cattle",
      breed: "Commercial Bonsmara Weaners",
      identifier: "BONS-2026-WEANERS-A",
      rfidTag: "BATCH-RFID-BONS-A",
      sex: "castrated_male",
      birthDate: "2026-02-15",
      damId: null,
      sireId: null,
      currentParcelId: "prc_feedlot_kraal",
      initialHeadCount: 160,
      currentHeadCount: 158,
      status: "active",
    },
    {
      id: "lvs_dorper_flock",
      farmId: "farm_highveld",
      trackingMode: "cohort_batch",
      species: "sheep",
      breed: "WhiteHead Dorper Ewes",
      identifier: "DORP-FLOCK-2026-01",
      rfidTag: null,
      sex: "female",
      birthDate: "2024-06-01",
      damId: null,
      sireId: null,
      currentParcelId: "prc_sweetveld_camp2",
      initialHeadCount: 320,
      currentHeadCount: 318,
      status: "active",
    },
    {
      id: "lvs_broiler_cycle",
      farmId: "farm_highveld",
      trackingMode: "cohort_batch",
      species: "chicken",
      breed: "Ross 308 Broilers",
      identifier: "ROSS308-SHED2-C6",
      rfidTag: null,
      sex: "mixed_flock",
      birthDate: "2026-10-05",
      damId: null,
      sireId: null,
      currentParcelId: "prc_broiler_house",
      initialHeadCount: 24500,
      currentHeadCount: 24180,
      status: "active",
    },
    {
      id: "lvs_karoo_merino",
      farmId: "farm_karoo",
      trackingMode: "cohort_batch",
      species: "sheep",
      breed: "Dohne Merino Wool Flock",
      identifier: "KRO-MERINO-NORTH",
      rfidTag: null,
      sex: "mixed_flock",
      birthDate: "2024-04-10",
      damId: null,
      sireId: null,
      currentParcelId: "prc_karoo_camp",
      initialHeadCount: 850,
      currentHeadCount: 846,
      status: "active",
    },
  ]);

  await db.insert(schema.livestockMovements).values([
    {
      id: "mov_1",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_bonsmara_herd",
      fromParcelId: "prc_sweetveld_camp1",
      toParcelId: "prc_feedlot_kraal",
      movedByUserId: "usr_mgr_sipho",
      headCount: 158,
      movementReason: "Weaning & transition to backgrounding ration in Feedlot Pen 4",
      movementAt: "2026-10-10T08:30:00Z",
    },
    {
      id: "mov_2",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_heifer_nala",
      fromParcelId: "prc_sweetveld_camp1",
      toParcelId: "prc_sweetveld_camp2",
      movedByUserId: "usr_mgr_sipho",
      headCount: 1,
      movementReason: "Post-weaning placement onto Ryegrass/Kikuyu sub-camp",
      movementAt: "2026-10-18T09:15:00Z",
    },
  ]);

  await db.insert(schema.livestockHealthTreatments).values([
    {
      id: "hlt_1",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_bonsmara_herd",
      inventoryBatchId: "bat_vet_ivm",
      treatmentType: "deworming",
      recordedBy: "usr_mgr_sipho",
      administeredByWorkerId: "wrk_4",
      supervisingVetName: "Dr. Johan Botha (BVSc)",
      vetPrescriptionNumber: "RX-2026-8841",
      dosage: 5.0,
      dosageUnit: "ml",
      administrationRoute: "Subcutaneous (SC)",
      meatWithdrawalDays: 42,
      milkWithdrawalDays: 0,
      treatedAt: "2026-10-11T09:00:00Z",
      notes: "Routine feedlot induction endo/ectoparasite control.",
    },
    {
      id: "hlt_2",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_dorper_flock",
      inventoryBatchId: "bat_vet_mvx",
      treatmentType: "vaccination",
      recordedBy: "usr_mgr_sipho",
      administeredByWorkerId: "wrk_2",
      supervisingVetName: "Dr. Johan Botha (BVSc)",
      vetPrescriptionNumber: "RX-2026-8902",
      dosage: 2.0,
      dosageUnit: "ml",
      administrationRoute: "Subcutaneous (SC)",
      meatWithdrawalDays: 14,
      milkWithdrawalDays: 0,
      treatedAt: "2026-10-20T07:30:00Z",
      notes: "Annual booster for pulpy kidney, tetanus, and pasteurella prior to summer rain flush.",
    },
  ]);

  await db.insert(schema.livestockWeightLogs).values([
    {
      id: "wgt_1",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_bull_apollo",
      recordedBy: "usr_mgr_sipho",
      weightKg: 895.0,
      isSampleAverage: false,
      weighedAt: "2026-09-15T08:00:00Z",
    },
    {
      id: "wgt_2",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_bull_apollo",
      recordedBy: "usr_mgr_sipho",
      weightKg: 912.5,
      isSampleAverage: false,
      weighedAt: "2026-10-25T08:00:00Z",
    },
    {
      id: "wgt_3",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_bonsmara_herd",
      recordedBy: "usr_mgr_sipho",
      weightKg: 242.0,
      isSampleAverage: true,
      weighedAt: "2026-10-10T10:00:00Z",
    },
    {
      id: "wgt_4",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_bonsmara_herd",
      recordedBy: "usr_mgr_sipho",
      weightKg: 274.5,
      isSampleAverage: true,
      weighedAt: "2026-10-29T10:00:00Z",
    },
    {
      id: "wgt_5",
      farmId: "farm_highveld",
      livestockGroupId: "lvs_heifer_nala",
      recordedBy: "usr_mgr_sipho",
      weightKg: 288.0,
      isSampleAverage: false,
      weighedAt: "2026-10-25T09:00:00Z",
    },
  ]);

  // 9. Production Yields
  await db.insert(schema.productionYields).values([
    {
      id: "yld_wheat_2026",
      farmId: "farm_highveld",
      sourceType: "crop_planting",
      cropPlantingId: "plt_wheat_26_a1_hist",
      livestockGroupId: null,
      recordedBy: "usr_agro_thandiwe",
      commodityName: "B1 Milling Winter Wheat",
      quantity: 1428.4,
      unitOfMeasure: "ton",
      qualityGrade: "Grade B1 (Protein 12.6%, HLM 79kg/hl)",
      harvestedAt: "2026-10-03T16:00:00Z",
    },
  ]);

  // 10. Chart of Accounts & Purchases
  await db.insert(schema.chartOfAccounts).values([
    {
      id: "coa_inv_asset",
      farmId: "farm_highveld",
      accountCode: "1300",
      name: "Agricultural Input Inventory Asset",
      classification: "asset",
      isActive: true,
    },
    {
      id: "coa_rev_crop",
      farmId: "farm_highveld",
      accountCode: "4100",
      name: "Crop Sales Revenue",
      classification: "revenue",
      isActive: true,
    },
    {
      id: "coa_rev_livestock",
      farmId: "farm_highveld",
      accountCode: "4200",
      name: "Livestock & Animal Product Revenue",
      classification: "revenue",
      isActive: true,
    },
    {
      id: "coa_rev_other",
      farmId: "farm_highveld",
      accountCode: "4900",
      name: "Other Farm Income",
      classification: "revenue",
      isActive: true,
    },
    {
      id: "coa_crop_direct",
      farmId: "farm_highveld",
      accountCode: "5100",
      name: "Direct Crop Production Inputs",
      classification: "direct_cost_crop",
      isActive: true,
    },
    {
      id: "coa_livestock_direct",
      farmId: "farm_highveld",
      accountCode: "5200",
      name: "Direct Livestock Feed & Veterinary",
      classification: "direct_cost_livestock",
      isActive: true,
    },
    {
      id: "coa_overhead",
      farmId: "farm_highveld",
      accountCode: "6100",
      name: "General Farm Overhead & Maintenance",
      classification: "overhead_expense",
      isActive: true,
    },
    {
      id: "coa_operating",
      farmId: "farm_highveld",
      accountCode: "6200",
      name: "Casual Labor, Contractors & Field Services",
      classification: "operating_expense",
      isActive: true,
    },
  ]);

  await db.insert(schema.farmSuppliers).values([
    {
      id: "sup_engen_bethal",
      farmId: "farm_highveld",
      name: "Engen Fuel Station Bethal",
      category: "fuel_station",
      phone: "+27 17 647 2190",
      accountNumber: "ENG-HHE-04",
      notes: "Regular diesel & petrol fill-ups for bakkies and small equipment",
      isActive: true,
    },
    {
      id: "sup_twk_bethal",
      farmId: "farm_highveld",
      name: "TWK Agri Co-op Bethal",
      category: "coop_agri_store",
      phone: "+27 17 647 1100",
      accountNumber: "TWK-99412",
      notes: "Main agri co-op account",
      isActive: true,
    },
    {
      id: "sup_bethal_hardware",
      farmId: "farm_highveld",
      name: "Bethal Farm Handyman & Hardware",
      category: "hardware_workshop",
      phone: "+27 82 555 0148",
      accountNumber: null,
      notes: "Fencing wire, water fittings and ad-hoc farm repairs",
      isActive: true,
    },
  ]);

  await db.insert(schema.purchases).values([
    {
      id: "pur_twk_oct",
      farmId: "farm_highveld",
      supplierId: "sup_twk_bethal",
      vendorName: "TWK Agri Co-op Bethal",
      invoiceNumber: "INV-TWK-2026-99412",
      purchaseDate: "2026-10-05",
      status: "paid",
      totalTaxAmount: 128812.5,
      totalGrossAmount: 987562.5,
      paymentMethod: "EFT / Production Credit Facility",
      receiptImageUrl: null,
      recordedBy: "usr_owner_pieter",
    },
    {
      id: "pur_feed_oct",
      farmId: "farm_highveld",
      vendorName: "Meadow Feeds Delmas",
      invoiceNumber: "INV-MF-2026-44108",
      purchaseDate: "2026-10-14",
      status: "paid",
      totalTaxAmount: 112200.0,
      totalGrossAmount: 860200.0,
      paymentMethod: "EFT",
      receiptImageUrl: null,
      recordedBy: "usr_mgr_sipho",
    },
    {
      id: "pur_ops_oct",
      farmId: "farm_highveld",
      vendorName: "Bethal Agri Insurance & Power",
      invoiceNumber: "INV-BAI-2026-1190",
      purchaseDate: "2026-10-18",
      status: "paid",
      totalTaxAmount: 29100.0,
      totalGrossAmount: 223100.0,
      paymentMethod: "Debit Order",
      receiptImageUrl: null,
      recordedBy: "usr_owner_pieter",
    },
  ]);

  await libsqlClient.execute({
    sql: `INSERT INTO purchase_line_items (
      id, purchase_id, line_destination, description, quantity, unit_of_measure,
      unit_price_net, tax_rate, inventory_item_id, created_inventory_batch_id,
      crop_planting_id, crop_catalog_id, livestock_group_id, livestock_species, account_id
    ) VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      "pli_1", "pur_twk_oct", "inventory_stock",
      "DEKALB DKC 78-45BR Seed + Omnia MAP Starter Bulk Order",
      84, "bag_50kg", 4250.0, 0.15,
      "inv_seed_maize", "bat_maize_2026", null, null, null, null, "coa_inv_asset",

      "pli_2", "pur_feed_oct", "direct_livestock",
      "Feedlot Grower Ration (Bonsmara Weaners)",
      45, "ton", 6800.0, 0.15,
      null, null, null, null, "lvs_bonsmara_herd", "cattle", "coa_livestock_direct",

      "pli_3", "pur_feed_oct", "direct_livestock",
      "Dorper Ewe Lambing Lick & Phosphate Supplement",
      12, "ton", 7250.0, 0.15,
      null, null, null, null, "lvs_dorper_flock", "sheep", "coa_livestock_direct",

      "pli_4", "pur_feed_oct", "direct_livestock",
      "Broiler Starter & Finisher Crumble (Ross 308 Shed 2)",
      42, "ton", 8450.0, 0.15,
      null, null, null, null, "lvs_broiler_cycle", "chicken", "coa_livestock_direct",

      "pli_5", "pur_ops_oct", "direct_crop",
      "Multi-peril Hail & Drone Scouting Cover — Block A1 Maize",
      185.5, "ha", 560.0, 0.15,
      null, null, "plt_maize_26_a1", "crp_yellow_maize", null, null, "coa_crop_direct",

      "pli_6", "pur_ops_oct", "farm_overhead",
      "Eskom Power & Central Workshop Maintenance",
      1, "month", 90120.0, 0.15,
      null, null, null, null, null, null, "coa_overhead",
    ],
  });

  // 10B. Sales & Income Ledger
  await db.insert(schema.sales).values([
    {
      id: "sal_wheat_silo",
      farmId: "farm_highveld",
      buyerName: "AFGRI Grain Silo — Bethal",
      invoiceNumber: "SL-AFG-2026-3081",
      saleDate: "2026-10-08",
      status: "paid",
      totalTaxAmount: 1306986.0,
      totalGrossAmount: 10020226.0,
      paymentMethod: "EFT Silo Settlement",
      notes: "2026 Winter Wheat harvest delivery (1,428.4t Grade B1)",
      recordedBy: "usr_owner_pieter",
    },
    {
      id: "sal_livestock_oct",
      farmId: "farm_highveld",
      buyerName: "Vleissentraal & Highveld Abattoir",
      invoiceNumber: "SL-VLS-2026-7724",
      saleDate: "2026-10-26",
      status: "paid",
      totalTaxAmount: 304200.0,
      totalGrossAmount: 2332200.0,
      paymentMethod: "EFT Auction & Abattoir",
      notes: "Combined livestock settlements across cattle, sheep, and broilers",
      recordedBy: "usr_mgr_sipho",
    },
  ]);

  await libsqlClient.execute({
    sql: `INSERT INTO sale_line_items (
      id, sale_id, source_type, description,
      quantity, unit_of_measure, unit_price_net, tax_rate,
      crop_planting_id, crop_catalog_id, livestock_group_id, livestock_species,
      production_yield_id, account_id
    ) VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?),
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      "sli_1", "sal_wheat_silo", "crop_sale",
      "B1 Milling Winter Wheat Delivery (SAFEX basis)",
      1428.4, "ton", 6100.0, 0.15,
      "plt_wheat_26_a1_hist", "crp_winter_wheat", null, null, "yld_wheat_2026", "coa_rev_crop",

      "sli_2", "sal_livestock_oct", "livestock_sale",
      "Bonsmara Finished Steers (42 head @ 450kg)",
      42, "head", 18500.0, 0.15,
      null, null, "lvs_bonsmara_herd", "cattle", null, "coa_rev_livestock",

      "sli_3", "sal_livestock_oct", "livestock_sale",
      "Dorper Slaughter Lambs (115 head)",
      115, "head", 2600.0, 0.15,
      null, null, "lvs_dorper_flock", "sheep", null, "coa_rev_livestock",

      "sli_4", "sal_livestock_oct", "livestock_sale",
      "Ross 308 Dressed Broilers — Shed 2 Cycle 6",
      24000, "bird", 39.6667, 0.15,
      null, null, "lvs_broiler_cycle", "chicken", null, "coa_rev_livestock",
    ],
  });

  // 10C. General Farm Expenses
  await db.insert(schema.farmExpenses).values([
    {
      id: "exp_clearing_oct",
      farmId: "farm_highveld",
      expenseDate: "2026-10-09",
      category: "seasonal_labor",
      description: "Bush clearing & fence-line prep along East Dryland Flats",
      payeeName: "Lindiwe Nkosi",
      supplierId: null,
      workerId: "wrk_3",
      amountNet: 4800.0,
      taxRate: 0.0,
      taxAmount: 0.0,
      totalGrossAmount: 4800.0,
      paymentMethod: "Cash",
      status: "paid",
      referenceNumber: "WAGE-2026-041",
      notes: "Seasonal clearing team (4 days casual labor)",
      landParcelId: "prc_east_dryland",
      cropPlantingId: null,
      cropCatalogId: null,
      livestockGroupId: null,
      livestockSpecies: null,
      accountId: "coa_operating",
      recordedBy: "usr_mgr_sipho",
    },
    {
      id: "exp_fence_repair_oct",
      farmId: "farm_highveld",
      expenseDate: "2026-10-21",
      category: "repairs_maintenance",
      description: "Ad-hoc perimeter fence & water trough valve repair",
      payeeName: "Bethal Farm Handyman & Hardware",
      supplierId: "sup_bethal_hardware",
      workerId: null,
      amountNet: 3250.0,
      taxRate: 0.15,
      taxAmount: 487.5,
      totalGrossAmount: 3737.5,
      paymentMethod: "EFT",
      status: "paid",
      referenceNumber: "JOB-882",
      notes: "Replaced float valve and tensioned 120m high-tensile wire",
      landParcelId: "prc_sweetveld_camp1",
      cropPlantingId: null,
      cropCatalogId: null,
      livestockGroupId: null,
      livestockSpecies: null,
      accountId: "coa_overhead",
      recordedBy: "usr_owner_pieter",
    },
  ]);

  // 11. Machinery & Labor Crews
  await db.insert(schema.farmMachinery).values([
    {
      id: "mac_jd8r",
      farmId: "farm_highveld",
      name: "John Deere 8R 340 Tractor",
      type: "tractor",
      hourlyFuelBurnLiters: 34.5,
      hourlyMaintenanceRate: 480.0,
      isActive: true,
    },
    {
      id: "mac_case_harvester",
      farmId: "farm_highveld",
      name: "Case IH Axial-Flow 7250 Combine",
      type: "harvester",
      hourlyFuelBurnLiters: 52.0,
      hourlyMaintenanceRate: 950.0,
      isActive: true,
    },
  ]);

  await db.insert(schema.farmLaborCrews).values([
    {
      id: "crw_field_alpha",
      farmId: "farm_highveld",
      crewName: "Field Operations & Irrigation Crew Alpha",
      defaultHourlyRate: 38.5,
    },
    {
      id: "crw_livestock_unit",
      farmId: "farm_highveld",
      crewName: "Stud & Feedlot Stockmen Unit",
      defaultHourlyRate: 44.0,
    },
  ]);

  console.log("✅ Seeded Multi-Tenant Farm Management Database successfully!");
}

const isDirectRun =
  (typeof require !== "undefined" &&
    typeof module !== "undefined" &&
    require.main === module) ||
  (typeof process !== "undefined" &&
    Boolean(
      process.argv?.[1] &&
        process.argv[1].replace(/\\/g, "/").includes("db/seed")
    ));

if (isDirectRun) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Seeding failed:", err);
      process.exit(1);
    });
}

