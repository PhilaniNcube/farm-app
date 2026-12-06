import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { eq, desc, inArray, and } from "drizzle-orm";
import { computeFarmFinances } from "./finance-rollup";
import { speciesLabels } from "./labels";

// ============================================================================
// CACHED MULTI-TENANT QUERIES (NEXT.JS CACHE COMPONENTS & PPR)
// ============================================================================

export async function getCachedFarmOverview(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`farm-${farmId}`, `farm-${farmId}-overview`);

  await ensureSeeded();

  const [
    farmRows,
    parcels,
    plantings,
    crops,
    livestock,
    workers,
    members,
    users,
    yields,
    batches,
    items,
    sales,
    purchases,
    inventoryTransactions,
    cropActivities,
    laborLogs,
    machineryLogs,
    machinery,
  ] = await Promise.all([
    db.select().from(schema.organization).where(eq(schema.organization.id, farmId)),
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.member).where(eq(schema.member.organizationId, farmId)),
    db.select().from(schema.user),
    db.select().from(schema.productionYields).where(eq(schema.productionYields.farmId, farmId)),
    db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.farmId, farmId)),
    db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.farmId, farmId)),
    db.select().from(schema.sales).where(eq(schema.sales.farmId, farmId)),
    db.select().from(schema.purchases).where(eq(schema.purchases.farmId, farmId)),
    db.select().from(schema.inventoryTransactions).where(eq(schema.inventoryTransactions.farmId, farmId)),
    db.select().from(schema.cropActivities).where(eq(schema.cropActivities.farmId, farmId)),
    db.select().from(schema.laborAllocationLogs).where(eq(schema.laborAllocationLogs.farmId, farmId)),
    db.select().from(schema.machineryUsageLogs).where(eq(schema.machineryUsageLogs.farmId, farmId)),
    db.select().from(schema.farmMachinery).where(eq(schema.farmMachinery.farmId, farmId)),
  ]);

  const saleIds = sales.map((s) => s.id);
  const purchaseIds = purchases.map((p) => p.id);
  const [saleLineItems, purchaseLineItems] = await Promise.all([
    saleIds.length > 0
      ? db.select().from(schema.saleLineItems).where(inArray(schema.saleLineItems.saleId, saleIds))
      : Promise.resolve([]),
    purchaseIds.length > 0
      ? db.select().from(schema.purchaseLineItems).where(inArray(schema.purchaseLineItems.purchaseId, purchaseIds))
      : Promise.resolve([]),
  ]);

  const finances = computeFarmFinances({
    sales,
    saleLineItems,
    purchases,
    purchaseLineItems,
    inventoryTransactions,
    inventoryBatches: batches,
    inventoryItems: items,
    cropPlantings: plantings,
    cropCatalog: crops,
    cropActivities,
    landParcels: parcels,
    livestockGroups: livestock,
    laborAllocationLogs: laborLogs,
    machineryUsageLogs: machineryLogs,
    farmMachinery: machinery,
  });

  const totalHectares = parcels.reduce((acc, p) => acc + (p.areaHectares || 0), 0);
  const activePlantings = plantings.filter(
    (p) => p.status === "in_ground" || p.status === "harvesting" || p.status === "planned"
  );
  const plantedHectares = activePlantings.reduce(
    (acc, p) => acc + (p.allocatedHectares || 0),
    0
  );

  const activeLivestock = livestock.filter((l) => l.status === "active");
  const totalHeadCount = activeLivestock.reduce(
    (acc, l) => acc + (l.currentHeadCount || 0),
    0
  );
  const individualStockCount = activeLivestock.filter(
    (l) => l.trackingMode === "individual"
  ).length;
  const cohortBatchCount = activeLivestock.filter(
    (l) => l.trackingMode === "cohort_batch"
  ).length;

  const inventoryValue = batches.reduce(
    (acc, b) => acc + b.quantityOnHand * b.unitCost,
    0
  );

  return {
    farm: farmRows[0],
    metrics: {
      totalParcels: parcels.length,
      totalHectares,
      plantedHectares,
      activePlantingsCount: activePlantings.length,
      totalLivestockGroups: activeLivestock.length,
      totalHeadCount,
      individualStockCount,
      cohortBatchCount,
      activeWorkersCount: workers.filter((w) => w.isActive).length,
      systemMembersCount: members.length,
      inventoryValue,
      inventoryBatchCount: batches.length,
      enterpriseCount:
        finances.cropSummaries.length + finances.animalSummaries.length,
      totalIncomeNet: finances.farmTotals.totalIncomeNet,
      totalExpensesNet: finances.farmTotals.totalExpensesNet,
      netProfitNet: finances.farmTotals.netProfitNet,
    },
    recentPlantings: plantings.slice(0, 5).map((p) => ({
      ...p,
      crop: crops.find((c) => c.id === p.cropCatalogId),
      parcel: parcels.find((prc) => prc.id === p.landParcelId),
    })),
    recentLivestock: activeLivestock.slice(0, 6).map((l) => ({
      ...l,
      parcel: parcels.find((prc) => prc.id === l.currentParcelId),
    })),
    yields,
    itemsCount: items.length,
    usersCount: users.length,
  };
}

export async function getCachedLandParcels(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`farm-${farmId}`, `farm-${farmId}-parcels`);

  await ensureSeeded();

  const [parcels, plantings, crops, livestock] = await Promise.all([
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
  ]);

  return parcels.map((parcel) => {
    const parentParcel = parcels.find((p) => p.id === parcel.parentParcelId);
    const parcelPlantings = plantings
      .filter((plt) => plt.landParcelId === parcel.id)
      .map((plt) => ({
        ...plt,
        crop: crops.find((c) => c.id === plt.cropCatalogId),
      }));
    const parcelLivestock = livestock.filter(
      (l) => l.currentParcelId === parcel.id && l.status === "active"
    );

    return {
      ...parcel,
      parentParcelName: parentParcel?.name || null,
      plantings: parcelPlantings,
      activeLivestock: parcelLivestock,
    };
  });
}

export async function getCachedCropsAndPlantings(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    `farm-${farmId}`,
    `farm-${farmId}-crops`,
    `farm-${farmId}-finances`,
    `farm-${farmId}-storage`
  );

  await ensureSeeded();

  const [
    catalog,
    plantings,
    activities,
    chemApps,
    parcels,
    workers,
    users,
    batches,
    items,
    purchases,
    sales,
    inventoryTransactions,
    laborLogs,
    machineryLogs,
    farmMachinery,
  ] = await Promise.all([
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
    db
      .select()
      .from(schema.cropActivities)
      .where(eq(schema.cropActivities.farmId, farmId))
      .orderBy(desc(schema.cropActivities.startedAt)),
    db.select().from(schema.chemicalApplications),
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.user),
    db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.farmId, farmId)),
    db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.farmId, farmId)),
    db.select().from(schema.purchases).where(eq(schema.purchases.farmId, farmId)),
    db.select().from(schema.sales).where(eq(schema.sales.farmId, farmId)),
    db.select().from(schema.inventoryTransactions).where(eq(schema.inventoryTransactions.farmId, farmId)),
    db.select().from(schema.laborAllocationLogs).where(eq(schema.laborAllocationLogs.farmId, farmId)),
    db.select().from(schema.machineryUsageLogs).where(eq(schema.machineryUsageLogs.farmId, farmId)),
    db.select().from(schema.farmMachinery).where(eq(schema.farmMachinery.farmId, farmId)),
  ]);

  const purchaseIds = purchases.map((p) => p.id);
  const saleIds = sales.map((s) => s.id);
  const [purchaseLineItems, saleLineItems] = await Promise.all([
    purchaseIds.length > 0
      ? db.select().from(schema.purchaseLineItems).where(inArray(schema.purchaseLineItems.purchaseId, purchaseIds))
      : Promise.resolve([]),
    saleIds.length > 0
      ? db.select().from(schema.saleLineItems).where(inArray(schema.saleLineItems.saleId, saleIds))
      : Promise.resolve([]),
  ]);

  const activePurchaseIds = new Set(
    purchases.filter((p) => p.status !== "cancelled").map((p) => p.id)
  );
  const activeSaleIds = new Set(
    sales.filter((s) => s.status !== "cancelled").map((s) => s.id)
  );
  const batchById = new Map(batches.map((b) => [b.id, b]));
  const machineryById = new Map(farmMachinery.map((m) => [m.id, m]));
  const activityById = new Map(activities.map((a) => [a.id, a]));

  const incomeByPlanting = new Map<string, number>();
  const expensesByPlanting = new Map<string, number>();

  for (const line of saleLineItems) {
    if (!line.cropPlantingId || !activeSaleIds.has(line.saleId)) continue;
    const net = line.lineTotalNet ?? line.quantity * line.unitPriceNet;
    incomeByPlanting.set(
      line.cropPlantingId,
      (incomeByPlanting.get(line.cropPlantingId) || 0) + net
    );
  }
  for (const line of purchaseLineItems) {
    if (
      !line.cropPlantingId ||
      line.lineDestination === "inventory_stock" ||
      !activePurchaseIds.has(line.purchaseId)
    ) {
      continue;
    }
    const net = line.lineTotalNet ?? line.quantity * line.unitPriceNet;
    expensesByPlanting.set(
      line.cropPlantingId,
      (expensesByPlanting.get(line.cropPlantingId) || 0) + net
    );
  }
  for (const tx of inventoryTransactions) {
    if (tx.transactionType !== "field_application" || !tx.referenceId) continue;
    const activity = activityById.get(tx.referenceId);
    if (!activity) continue;
    const batch = batchById.get(tx.batchId);
    const amount = Math.abs(tx.quantityDelta || 0) * (batch?.unitCost ?? 0);
    expensesByPlanting.set(
      activity.plantingId,
      (expensesByPlanting.get(activity.plantingId) || 0) + amount
    );
  }
  for (const log of laborLogs) {
    if (!log.cropPlantingId) continue;
    const amount =
      log.totalLaborCost ??
      log.numberOfWorkers * log.hoursWorked * log.effectiveHourlyRate;
    expensesByPlanting.set(
      log.cropPlantingId,
      (expensesByPlanting.get(log.cropPlantingId) || 0) + amount
    );
  }
  for (const log of machineryLogs) {
    if (!log.cropPlantingId) continue;
    const rate = machineryById.get(log.machineryId)?.hourlyMaintenanceRate ?? 0;
    const amount = log.hoursRun * rate;
    expensesByPlanting.set(
      log.cropPlantingId,
      (expensesByPlanting.get(log.cropPlantingId) || 0) + amount
    );
  }

  const enrichedPlantings = plantings.map((p) => {
    const crop = catalog.find((c) => c.id === p.cropCatalogId);
    const parcel = parcels.find((prc) => prc.id === p.landParcelId);
    const plantingActivities = activities
      .filter((a) => a.plantingId === p.id)
      .map((a) => ({
        ...a,
        executedByUser: users.find((u) => u.id === a.executedByUserId),
        supervisorWorker: workers.find((w) => w.id === a.supervisorWorkerId),
        chemicalApplication: chemApps.find((ca) => ca.cropActivityId === a.id),
      }));

    const incomeNet = Math.round(((incomeByPlanting.get(p.id) || 0) + Number.EPSILON) * 100) / 100;
    const expensesNet = Math.round(((expensesByPlanting.get(p.id) || 0) + Number.EPSILON) * 100) / 100;
    const netMarginNet = Math.round((incomeNet - expensesNet + Number.EPSILON) * 100) / 100;

    return {
      ...p,
      crop,
      parcel,
      activities: plantingActivities,
      financials: {
        incomeNet,
        expensesNet,
        netMarginNet,
      },
    };
  });

  const inventoryBatches = batches.map((b) => ({
    ...b,
    item: items.find((i) => i.id === b.itemId),
  }));

  const chemicalBatches = inventoryBatches.filter(
    (b) =>
      b.item?.category === "chemical_crop" || b.item?.category === "fertilizer"
  );

  return {
    catalog,
    plantings: enrichedPlantings,
    parcels,
    workers: workers.filter((w) => w.isActive),
    inventoryBatches,
    chemicalBatches,
  };
}

export async function getCachedLivestockSystem(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    `farm-${farmId}`,
    `farm-${farmId}-livestock`,
    `farm-${farmId}-finances`,
    `farm-${farmId}-storage`
  );

  await ensureSeeded();

  const [
    groups,
    movements,
    treatments,
    weights,
    parcels,
    workers,
    users,
    batches,
    items,
    purchases,
    sales,
    inventoryTransactions,
    laborLogs,
    machineryLogs,
    farmMachinery,
  ] = await Promise.all([
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
    db
      .select()
      .from(schema.livestockMovements)
      .where(eq(schema.livestockMovements.farmId, farmId))
      .orderBy(desc(schema.livestockMovements.movementAt)),
    db
      .select()
      .from(schema.livestockHealthTreatments)
      .where(eq(schema.livestockHealthTreatments.farmId, farmId))
      .orderBy(desc(schema.livestockHealthTreatments.treatedAt)),
    db
      .select()
      .from(schema.livestockWeightLogs)
      .where(eq(schema.livestockWeightLogs.farmId, farmId))
      .orderBy(desc(schema.livestockWeightLogs.weighedAt)),
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.user),
    db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.farmId, farmId)),
    db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.farmId, farmId)),
    db.select().from(schema.purchases).where(eq(schema.purchases.farmId, farmId)),
    db.select().from(schema.sales).where(eq(schema.sales.farmId, farmId)),
    db.select().from(schema.inventoryTransactions).where(eq(schema.inventoryTransactions.farmId, farmId)),
    db.select().from(schema.laborAllocationLogs).where(eq(schema.laborAllocationLogs.farmId, farmId)),
    db.select().from(schema.machineryUsageLogs).where(eq(schema.machineryUsageLogs.farmId, farmId)),
    db.select().from(schema.farmMachinery).where(eq(schema.farmMachinery.farmId, farmId)),
  ]);

  const purchaseIds = purchases.map((p) => p.id);
  const saleIds = sales.map((s) => s.id);
  const [purchaseLineItems, saleLineItems] = await Promise.all([
    purchaseIds.length > 0
      ? db.select().from(schema.purchaseLineItems).where(inArray(schema.purchaseLineItems.purchaseId, purchaseIds))
      : Promise.resolve([]),
    saleIds.length > 0
      ? db.select().from(schema.saleLineItems).where(inArray(schema.saleLineItems.saleId, saleIds))
      : Promise.resolve([]),
  ]);

  const activePurchaseIds = new Set(
    purchases.filter((p) => p.status !== "cancelled").map((p) => p.id)
  );
  const activeSaleIds = new Set(
    sales.filter((s) => s.status !== "cancelled").map((s) => s.id)
  );
  const batchById = new Map(batches.map((b) => [b.id, b]));
  const machineryById = new Map(farmMachinery.map((m) => [m.id, m]));

  const incomeByGroup = new Map<string, number>();
  const expensesByGroup = new Map<string, number>();

  for (const line of saleLineItems) {
    if (!line.livestockGroupId || !activeSaleIds.has(line.saleId)) continue;
    const net = line.lineTotalNet ?? line.quantity * line.unitPriceNet;
    incomeByGroup.set(
      line.livestockGroupId,
      (incomeByGroup.get(line.livestockGroupId) || 0) + net
    );
  }
  for (const line of purchaseLineItems) {
    if (
      !line.livestockGroupId ||
      line.lineDestination === "inventory_stock" ||
      !activePurchaseIds.has(line.purchaseId)
    ) {
      continue;
    }
    const net = line.lineTotalNet ?? line.quantity * line.unitPriceNet;
    expensesByGroup.set(
      line.livestockGroupId,
      (expensesByGroup.get(line.livestockGroupId) || 0) + net
    );
  }
  for (const tx of inventoryTransactions) {
    if (tx.transactionType !== "animal_feed" || !tx.referenceId) continue;
    const batch = batchById.get(tx.batchId);
    const amount = Math.abs(tx.quantityDelta || 0) * (batch?.unitCost ?? 0);
    expensesByGroup.set(
      tx.referenceId,
      (expensesByGroup.get(tx.referenceId) || 0) + amount
    );
  }
  for (const log of laborLogs) {
    if (!log.livestockGroupId) continue;
    const amount =
      log.totalLaborCost ??
      log.numberOfWorkers * log.hoursWorked * log.effectiveHourlyRate;
    expensesByGroup.set(
      log.livestockGroupId,
      (expensesByGroup.get(log.livestockGroupId) || 0) + amount
    );
  }
  for (const log of machineryLogs) {
    if (!log.livestockGroupId) continue;
    const rate = machineryById.get(log.machineryId)?.hourlyMaintenanceRate ?? 0;
    const amount = log.hoursRun * rate;
    expensesByGroup.set(
      log.livestockGroupId,
      (expensesByGroup.get(log.livestockGroupId) || 0) + amount
    );
  }

  const enrichedGroups = groups.map((g) => {
    const parcel = parcels.find((p) => p.id === g.currentParcelId);
    const dam = groups.find((d) => d.id === g.damId);
    const sire = groups.find((s) => s.id === g.sireId);
    const groupWeights = weights.filter((w) => w.livestockGroupId === g.id);
    const latestWeight = groupWeights[0] || null;
    const previousWeight = groupWeights[1] || null;

    const groupTreatments = treatments
      .filter((t) => t.livestockGroupId === g.id)
      .map((t) => ({
        ...t,
        worker: workers.find((w) => w.id === t.administeredByWorkerId),
        recordedByUser: users.find((u) => u.id === t.recordedBy),
      }));

    const groupMovements = movements
      .filter((m) => m.livestockGroupId === g.id)
      .map((m) => ({
        ...m,
        fromParcel: parcels.find((p) => p.id === m.fromParcelId),
        toParcel: parcels.find((p) => p.id === m.toParcelId),
      }));

    const incomeNet = Math.round(((incomeByGroup.get(g.id) || 0) + Number.EPSILON) * 100) / 100;
    const expensesNet = Math.round(((expensesByGroup.get(g.id) || 0) + Number.EPSILON) * 100) / 100;
    const netMarginNet = Math.round((incomeNet - expensesNet + Number.EPSILON) * 100) / 100;

    return {
      ...g,
      parcel,
      dam,
      sire,
      latestWeight,
      previousWeight,
      weights: groupWeights,
      treatments: groupTreatments,
      movements: groupMovements,
      financials: {
        incomeNet,
        expensesNet,
        netMarginNet,
      },
    };
  });

  const vetBatches = batches
    .map((b) => ({
      ...b,
      item: items.find((i) => i.id === b.itemId),
    }))
    .filter((b) => b.item?.category === "veterinary_drug");

  return {
    groups: enrichedGroups,
    parcels,
    workers: workers.filter((w) => w.isActive),
    vetBatches,
  };
}

export async function getCachedIdentityAndWorkers(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`farm-${farmId}`, `farm-${farmId}-identity`);

  await ensureSeeded();

  const [farmRows, members, users, workers, invitations] = await Promise.all([
    db.select().from(schema.organization).where(eq(schema.organization.id, farmId)),
    db.select().from(schema.member).where(eq(schema.member.organizationId, farmId)),
    db.select().from(schema.user),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.invitation).where(eq(schema.invitation.organizationId, farmId)),
  ]);

  const enrichedMembers = members.map((m) => ({
    ...m,
    user: users.find((u) => u.id === m.userId),
    parsedPermissions: JSON.parse(m.permissions || "[]") as string[],
  }));

  const enrichedInvitations = invitations.map((inv) => ({
    ...inv,
    inviter: users.find((u) => u.id === inv.inviterId),
  }));

  return {
    farm: farmRows[0],
    members: enrichedMembers,
    workers,
    invitations: enrichedInvitations,
  };
}

function buildCropAndAnimalOptions(
  crops: { id: string; commonName: string }[],
  plantings: {
    id: string;
    cropCatalogId: string;
    landParcelId: string;
    seasonIdentifier: string;
  }[],
  parcels: { id: string; name: string }[],
  livestock: {
    id: string;
    identifier: string;
    species: string;
    currentHeadCount: number;
  }[]
) {
  const seenCropNames = new Set<string>();
  const cropOptions: { id: string; label: string }[] = [];
  for (const c of crops) {
    const key = c.commonName.trim().toLowerCase();
    if (seenCropNames.has(key)) continue;
    seenCropNames.add(key);
    cropOptions.push({ id: c.id, label: c.commonName.trim() });
  }
  cropOptions.sort((a, b) => a.label.localeCompare(b.label));

  const cropPlantingOptions = plantings.map((p) => {
    const crop = crops.find((c) => c.id === p.cropCatalogId);
    const parcel = parcels.find((prc) => prc.id === p.landParcelId);
    return {
      id: p.id,
      label: `${crop?.commonName || "Crop"} (${parcel?.name || "Field"} - ${p.seasonIdentifier})`,
      cropCatalogId: p.cropCatalogId,
    };
  });

  const livestockOptions = livestock.map((g) => ({
    id: g.id,
    label: `${g.identifier} (${speciesLabels[g.species] || g.species}, ${g.currentHeadCount} head)`,
    species: g.species,
  }));

  return { cropOptions, cropPlantingOptions, livestockOptions };
}

export async function getCachedStorageAndPurchases(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`farm-${farmId}`, `farm-${farmId}-storage`);

  await ensureSeeded();

  const [
    purchases,
    accounts,
    items,
    batches,
    plantings,
    crops,
    parcels,
    livestock,
  ] = await Promise.all([
    db
      .select()
      .from(schema.purchases)
      .where(eq(schema.purchases.farmId, farmId))
      .orderBy(desc(schema.purchases.purchaseDate)),
    db.select().from(schema.chartOfAccounts).where(eq(schema.chartOfAccounts.farmId, farmId)),
    db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.farmId, farmId)),
    db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
  ]);

  const purchaseIds = purchases.map((p) => p.id);
  const lineItems =
    purchaseIds.length > 0
      ? await db
          .select()
          .from(schema.purchaseLineItems)
          .where(inArray(schema.purchaseLineItems.purchaseId, purchaseIds))
      : [];

  const { cropOptions, cropPlantingOptions, livestockOptions } =
    buildCropAndAnimalOptions(crops, plantings, parcels, livestock);

  const cropById = new Map(crops.map((c) => [c.id, c]));
  const plantingOptById = new Map(cropPlantingOptions.map((p) => [p.id, p]));
  const livestockOptById = new Map(livestockOptions.map((l) => [l.id, l]));

  return {
    purchases: purchases.map((p) => ({
      ...p,
      lines: lineItems
        .filter((l) => l.purchaseId === p.id)
        .map((l) => {
          const plantingOpt = l.cropPlantingId
            ? plantingOptById.get(l.cropPlantingId)
            : undefined;
          const livestockOpt = l.livestockGroupId
            ? livestockOptById.get(l.livestockGroupId)
            : undefined;

          const resolvedCropId =
            l.cropCatalogId || plantingOpt?.cropCatalogId || null;
          const resolvedCrop = resolvedCropId
            ? cropById.get(resolvedCropId)
            : undefined;
          const resolvedSpecies =
            l.livestockSpecies || livestockOpt?.species || null;

          let unitLabel = "General farm overhead";
          if (l.lineDestination === "inventory_stock") {
            unitLabel = "Inventory asset";
          } else if (resolvedCrop) {
            unitLabel = resolvedCrop.commonName;
          } else if (resolvedSpecies) {
            unitLabel = speciesLabels[resolvedSpecies] || resolvedSpecies;
          }

          return {
            ...l,
            unitLabel,
            linkedTargetLabel:
              plantingOpt?.label || livestockOpt?.label || null,
          };
        }),
    })),
    accounts,
    items,
    batches: batches.map((b) => ({
      ...b,
      item: items.find((i) => i.id === b.itemId),
    })),
    cropOptions,
    cropPlantings: cropPlantingOptions,
    livestockGroups: livestockOptions,
  };
}

export async function getCachedFarmFinances(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`farm-${farmId}`, `farm-${farmId}-finances`);

  await ensureSeeded();

  const [
    sales,
    purchases,
    inventoryTransactions,
    inventoryBatches,
    inventoryItems,
    cropPlantings,
    cropCatalog,
    cropActivities,
    landParcels,
    livestockGroups,
    laborAllocationLogs,
    machineryUsageLogs,
    farmMachinery,
  ] = await Promise.all([
    db
      .select()
      .from(schema.sales)
      .where(eq(schema.sales.farmId, farmId))
      .orderBy(desc(schema.sales.saleDate)),
    db
      .select()
      .from(schema.purchases)
      .where(eq(schema.purchases.farmId, farmId))
      .orderBy(desc(schema.purchases.purchaseDate)),
    db.select().from(schema.inventoryTransactions).where(eq(schema.inventoryTransactions.farmId, farmId)),
    db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.farmId, farmId)),
    db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.cropActivities).where(eq(schema.cropActivities.farmId, farmId)),
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
    db.select().from(schema.laborAllocationLogs).where(eq(schema.laborAllocationLogs.farmId, farmId)),
    db.select().from(schema.machineryUsageLogs).where(eq(schema.machineryUsageLogs.farmId, farmId)),
    db.select().from(schema.farmMachinery).where(eq(schema.farmMachinery.farmId, farmId)),
  ]);

  const saleIds = sales.map((s) => s.id);
  const purchaseIds = purchases.map((p) => p.id);

  const [saleLineItems, purchaseLineItems] = await Promise.all([
    saleIds.length > 0
      ? db.select().from(schema.saleLineItems).where(inArray(schema.saleLineItems.saleId, saleIds))
      : Promise.resolve([]),
    purchaseIds.length > 0
      ? db.select().from(schema.purchaseLineItems).where(inArray(schema.purchaseLineItems.purchaseId, purchaseIds))
      : Promise.resolve([]),
  ]);

  const rollup = computeFarmFinances({
    sales,
    saleLineItems,
    purchases,
    purchaseLineItems,
    inventoryTransactions,
    inventoryBatches,
    inventoryItems,
    cropPlantings,
    cropCatalog,
    cropActivities,
    landParcels,
    livestockGroups,
    laborAllocationLogs,
    machineryUsageLogs,
    farmMachinery,
  });

  const { cropOptions, cropPlantingOptions, livestockOptions } =
    buildCropAndAnimalOptions(
      cropCatalog,
      cropPlantings,
      landParcels,
      livestockGroups
    );

  const cropById = new Map(cropCatalog.map((c) => [c.id, c]));
  const plantingOptById = new Map(cropPlantingOptions.map((p) => [p.id, p]));
  const livestockOptById = new Map(livestockOptions.map((l) => [l.id, l]));

  const enrichedSales = sales.map((s) => ({
    ...s,
    lines: saleLineItems
      .filter((l) => l.saleId === s.id)
      .map((l) => {
        const plantingOpt = l.cropPlantingId
          ? plantingOptById.get(l.cropPlantingId)
          : undefined;
        const livestockOpt = l.livestockGroupId
          ? livestockOptById.get(l.livestockGroupId)
          : undefined;

        const resolvedCropId =
          l.cropCatalogId || plantingOpt?.cropCatalogId || null;
        const resolvedCrop = resolvedCropId
          ? cropById.get(resolvedCropId)
          : undefined;
        const resolvedSpecies =
          l.livestockSpecies || livestockOpt?.species || null;

        let unitLabel = "General farm / other";
        if (resolvedCrop) {
          unitLabel = resolvedCrop.commonName;
        } else if (resolvedSpecies) {
          unitLabel = speciesLabels[resolvedSpecies] || resolvedSpecies;
        }

        return {
          ...l,
          unitLabel,
          linkedTargetLabel: plantingOpt?.label || livestockOpt?.label || null,
        };
      }),
  }));

  return {
    ...rollup,
    sales: enrichedSales,
    cropOptions,
    cropPlantings: cropPlantingOptions,
    livestockGroups: livestockOptions,
  };
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export async function getCachedCropPlantingDetail(
  farmId: string,
  plantingId: string
) {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    `farm-${farmId}`,
    `farm-${farmId}-crops`,
    `farm-${farmId}-finances`,
    `farm-${farmId}-storage`
  );

  await ensureSeeded();

  const [planting] = await db
    .select()
    .from(schema.cropPlantings)
    .where(
      and(
        eq(schema.cropPlantings.id, plantingId),
        eq(schema.cropPlantings.farmId, farmId)
      )
    )
    .limit(1);

  if (!planting) return null;

  const [
    catalog,
    parcels,
    activities,
    chemApps,
    yields,
    purchases,
    sales,
    purchaseLines,
    saleLines,
    inventoryTransactions,
    batches,
    items,
    laborLogs,
    machineryLogs,
    farmMachinery,
    workers,
    users,
  ] = await Promise.all([
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db
      .select()
      .from(schema.cropActivities)
      .where(
        and(
          eq(schema.cropActivities.farmId, farmId),
          eq(schema.cropActivities.plantingId, plantingId)
        )
      )
      .orderBy(desc(schema.cropActivities.startedAt)),
    db.select().from(schema.chemicalApplications),
    db
      .select()
      .from(schema.productionYields)
      .where(
        and(
          eq(schema.productionYields.farmId, farmId),
          eq(schema.productionYields.cropPlantingId, plantingId)
        )
      )
      .orderBy(desc(schema.productionYields.harvestedAt)),
    db.select().from(schema.purchases).where(eq(schema.purchases.farmId, farmId)),
    db.select().from(schema.sales).where(eq(schema.sales.farmId, farmId)),
    db
      .select()
      .from(schema.purchaseLineItems)
      .where(eq(schema.purchaseLineItems.cropPlantingId, plantingId)),
    db
      .select()
      .from(schema.saleLineItems)
      .where(eq(schema.saleLineItems.cropPlantingId, plantingId)),
    db
      .select()
      .from(schema.inventoryTransactions)
      .where(eq(schema.inventoryTransactions.farmId, farmId))
      .orderBy(desc(schema.inventoryTransactions.transactionAt)),
    db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.farmId, farmId)),
    db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.farmId, farmId)),
    db
      .select()
      .from(schema.laborAllocationLogs)
      .where(
        and(
          eq(schema.laborAllocationLogs.farmId, farmId),
          eq(schema.laborAllocationLogs.cropPlantingId, plantingId)
        )
      )
      .orderBy(desc(schema.laborAllocationLogs.workDate)),
    db
      .select()
      .from(schema.machineryUsageLogs)
      .where(
        and(
          eq(schema.machineryUsageLogs.farmId, farmId),
          eq(schema.machineryUsageLogs.cropPlantingId, plantingId)
        )
      )
      .orderBy(desc(schema.machineryUsageLogs.loggedDate)),
    db.select().from(schema.farmMachinery).where(eq(schema.farmMachinery.farmId, farmId)),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.user),
  ]);

  const crop = catalog.find((c) => c.id === planting.cropCatalogId) || null;
  const parcel = parcels.find((p) => p.id === planting.landParcelId) || null;
  const purchaseById = new Map(purchases.map((p) => [p.id, p]));
  const saleById = new Map(sales.map((s) => [s.id, s]));
  const batchById = new Map(batches.map((b) => [b.id, b]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const machineryById = new Map(farmMachinery.map((m) => [m.id, m]));
  const activityById = new Map(activities.map((a) => [a.id, a]));

  const enrichedActivities = activities.map((a) => ({
    ...a,
    executedByUser: users.find((u) => u.id === a.executedByUserId) || null,
    supervisorWorker: workers.find((w) => w.id === a.supervisorWorkerId) || null,
    chemicalApplication:
      chemApps.find((ca) => ca.cropActivityId === a.id) || null,
  }));

  const directExpenses = purchaseLines
    .filter((l) => l.lineDestination !== "inventory_stock")
    .map((l) => {
      const parent = purchaseById.get(l.purchaseId);
      if (!parent) return null;
      const amountNet = roundCurrency(
        l.lineTotalNet ?? l.quantity * l.unitPriceNet
      );
      return {
        ...l,
        vendorName: parent.vendorName,
        invoiceNumber: parent.invoiceNumber,
        purchaseDate: parent.purchaseDate,
        status: parent.status,
        paymentMethod: parent.paymentMethod,
        receiptImageUrl: parent.receiptImageUrl,
        amountNet,
        isCancelled: parent.status === "cancelled",
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));

  const appliedStockExpenses = inventoryTransactions
    .filter(
      (tx) =>
        tx.transactionType === "field_application" &&
        tx.referenceId &&
        activityById.has(tx.referenceId)
    )
    .map((tx) => {
      const batch = batchById.get(tx.batchId);
      const item = batch ? itemById.get(batch.itemId) : undefined;
      const activity = tx.referenceId ? activityById.get(tx.referenceId) : undefined;
      const qtyUsed = Math.abs(tx.quantityDelta || 0);
      const unitCost = batch?.unitCost ?? 0;
      const amountNet = roundCurrency(qtyUsed * unitCost);
      return {
        id: tx.id,
        date: tx.transactionAt.slice(0, 10),
        itemName: item?.name || "Inventory input",
        batchNumber: batch?.batchNumber || null,
        unitOfMeasure: item?.unitOfMeasure || "units",
        qtyUsed,
        unitCost,
        amountNet,
        activityType: activity?.activityType || "field_application",
      };
    });

  const laborAndMachineryExpenses = [
    ...laborLogs.map((log) => ({
      id: `lab_${log.id}`,
      date: log.workDate,
      type: "Labor",
      description:
        log.taskDescription ||
        `${log.numberOfWorkers} workers × ${log.hoursWorked} hrs`,
      amountNet: roundCurrency(
        log.totalLaborCost ??
          log.numberOfWorkers * log.hoursWorked * log.effectiveHourlyRate
      ),
    })),
    ...machineryLogs
      .map((log) => {
        const machine = machineryById.get(log.machineryId);
        const amountNet = roundCurrency(
          log.hoursRun * (machine?.hourlyMaintenanceRate ?? 0)
        );
        if (amountNet <= 0) return null;
        return {
          id: `mac_${log.id}`,
          date: log.loggedDate,
          type: "Machinery",
          description: `${machine?.name || "Machinery"} (${log.hoursRun} hrs)`,
          amountNet,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const directIncome = saleLines
    .map((l) => {
      const parent = saleById.get(l.saleId);
      if (!parent) return null;
      const amountNet = roundCurrency(
        l.lineTotalNet ?? l.quantity * l.unitPriceNet
      );
      return {
        ...l,
        buyerName: parent.buyerName,
        invoiceNumber: parent.invoiceNumber,
        saleDate: parent.saleDate,
        status: parent.status,
        paymentMethod: parent.paymentMethod,
        amountNet,
        isCancelled: parent.status === "cancelled",
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => b.saleDate.localeCompare(a.saleDate));

  const incomeNet = roundCurrency(
    directIncome
      .filter((l) => !l.isCancelled)
      .reduce((acc, l) => acc + l.amountNet, 0)
  );
  const directExpensesNet = roundCurrency(
    directExpenses
      .filter((l) => !l.isCancelled)
      .reduce((acc, l) => acc + l.amountNet, 0)
  );
  const appliedInventoryNet = roundCurrency(
    appliedStockExpenses.reduce((acc, l) => acc + l.amountNet, 0)
  );
  const laborMachineryNet = roundCurrency(
    laborAndMachineryExpenses.reduce((acc, l) => acc + l.amountNet, 0)
  );
  const totalExpensesNet = roundCurrency(
    directExpensesNet + appliedInventoryNet + laborMachineryNet
  );
  const netMarginNet = roundCurrency(incomeNet - totalExpensesNet);
  const marginPercent =
    incomeNet > 0 ? roundCurrency((netMarginNet / incomeNet) * 100) : null;
  const costPerHectare =
    planting.allocatedHectares > 0
      ? roundCurrency(totalExpensesNet / planting.allocatedHectares)
      : null;

  const totalHarvestedTons = roundCurrency(
    yields.reduce((acc, y) => acc + (y.quantity || 0), 0)
  );

  const inventoryBatches = batches.map((b) => ({
    ...b,
    item: itemById.get(b.itemId),
  }));
  const chemicalBatches = inventoryBatches.filter(
    (b) =>
      b.item?.category === "chemical_crop" || b.item?.category === "fertilizer"
  );

  return {
    planting,
    crop,
    parcel,
    activities: enrichedActivities,
    yields,
    totalHarvestedTons,
    directExpenses,
    appliedStockExpenses,
    laborAndMachineryExpenses,
    directIncome,
    summary: {
      incomeNet,
      directExpensesNet,
      appliedInventoryNet,
      laborMachineryNet,
      totalExpensesNet,
      netMarginNet,
      marginPercent,
      costPerHectare,
    },
    workers: workers.filter((w) => w.isActive),
    inventoryBatches,
    chemicalBatches,
  };
}

export async function getCachedLivestockGroupDetail(
  farmId: string,
  groupId: string
) {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    `farm-${farmId}`,
    `farm-${farmId}-livestock`,
    `farm-${farmId}-finances`,
    `farm-${farmId}-storage`
  );

  await ensureSeeded();

  const allGroups = await db
    .select()
    .from(schema.livestockGroups)
    .where(eq(schema.livestockGroups.farmId, farmId));

  const group = allGroups.find((g) => g.id === groupId);
  if (!group) return null;

  const sire = group.sireId
    ? allGroups.find((g) => g.id === group.sireId) || null
    : null;
  const dam = group.damId
    ? allGroups.find((g) => g.id === group.damId) || null
    : null;
  const offspring = allGroups.filter(
    (g) => g.sireId === groupId || g.damId === groupId
  );

  const [
    parcels,
    workers,
    users,
    batches,
    items,
    movements,
    treatments,
    weights,
    yields,
    purchases,
    sales,
    purchaseLines,
    saleLines,
    inventoryTransactions,
    laborLogs,
    machineryLogs,
    farmMachinery,
  ] = await Promise.all([
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.user),
    db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.farmId, farmId)),
    db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.farmId, farmId)),
    db
      .select()
      .from(schema.livestockMovements)
      .where(
        and(
          eq(schema.livestockMovements.farmId, farmId),
          eq(schema.livestockMovements.livestockGroupId, groupId)
        )
      )
      .orderBy(desc(schema.livestockMovements.movementAt)),
    db
      .select()
      .from(schema.livestockHealthTreatments)
      .where(
        and(
          eq(schema.livestockHealthTreatments.farmId, farmId),
          eq(schema.livestockHealthTreatments.livestockGroupId, groupId)
        )
      )
      .orderBy(desc(schema.livestockHealthTreatments.treatedAt)),
    db
      .select()
      .from(schema.livestockWeightLogs)
      .where(
        and(
          eq(schema.livestockWeightLogs.farmId, farmId),
          eq(schema.livestockWeightLogs.livestockGroupId, groupId)
        )
      )
      .orderBy(desc(schema.livestockWeightLogs.weighedAt)),
    db
      .select()
      .from(schema.productionYields)
      .where(
        and(
          eq(schema.productionYields.farmId, farmId),
          eq(schema.productionYields.livestockGroupId, groupId)
        )
      )
      .orderBy(desc(schema.productionYields.harvestedAt)),
    db.select().from(schema.purchases).where(eq(schema.purchases.farmId, farmId)),
    db.select().from(schema.sales).where(eq(schema.sales.farmId, farmId)),
    db
      .select()
      .from(schema.purchaseLineItems)
      .where(eq(schema.purchaseLineItems.livestockGroupId, groupId)),
    db
      .select()
      .from(schema.saleLineItems)
      .where(eq(schema.saleLineItems.livestockGroupId, groupId)),
    db
      .select()
      .from(schema.inventoryTransactions)
      .where(eq(schema.inventoryTransactions.farmId, farmId))
      .orderBy(desc(schema.inventoryTransactions.transactionAt)),
    db
      .select()
      .from(schema.laborAllocationLogs)
      .where(
        and(
          eq(schema.laborAllocationLogs.farmId, farmId),
          eq(schema.laborAllocationLogs.livestockGroupId, groupId)
        )
      )
      .orderBy(desc(schema.laborAllocationLogs.workDate)),
    db
      .select()
      .from(schema.machineryUsageLogs)
      .where(
        and(
          eq(schema.machineryUsageLogs.farmId, farmId),
          eq(schema.machineryUsageLogs.livestockGroupId, groupId)
        )
      )
      .orderBy(desc(schema.machineryUsageLogs.loggedDate)),
    db.select().from(schema.farmMachinery).where(eq(schema.farmMachinery.farmId, farmId)),
  ]);

  const parcel = parcels.find((p) => p.id === group.currentParcelId) || null;
  const purchaseById = new Map(purchases.map((p) => [p.id, p]));
  const saleById = new Map(sales.map((s) => [s.id, s]));
  const batchById = new Map(batches.map((b) => [b.id, b]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const machineryById = new Map(farmMachinery.map((m) => [m.id, m]));

  const latestWeight = weights[0] || null;
  const previousWeight = weights[1] || null;
  const weightGain =
    latestWeight && previousWeight
      ? Number((latestWeight.weightKg - previousWeight.weightKg).toFixed(1))
      : null;

  const enrichedTreatments = treatments.map((t) => {
    const batch = t.inventoryBatchId ? batchById.get(t.inventoryBatchId) : undefined;
    const item = batch ? itemById.get(batch.itemId) : undefined;
    return {
      ...t,
      worker: workers.find((w) => w.id === t.administeredByWorkerId) || null,
      recordedByUser: users.find((u) => u.id === t.recordedBy) || null,
      medicineName: item?.name || null,
      batchNumber: batch?.batchNumber || null,
    };
  });

  const enrichedMovements = movements.map((m) => ({
    ...m,
    fromParcel: parcels.find((p) => p.id === m.fromParcelId) || null,
    toParcel: parcels.find((p) => p.id === m.toParcelId) || null,
    movedByUser: users.find((u) => u.id === m.movedByUserId) || null,
  }));

  const directExpenses = purchaseLines
    .filter((l) => l.lineDestination !== "inventory_stock")
    .map((l) => {
      const parent = purchaseById.get(l.purchaseId);
      if (!parent) return null;
      const amountNet = roundCurrency(
        l.lineTotalNet ?? l.quantity * l.unitPriceNet
      );
      return {
        ...l,
        vendorName: parent.vendorName,
        invoiceNumber: parent.invoiceNumber,
        purchaseDate: parent.purchaseDate,
        status: parent.status,
        paymentMethod: parent.paymentMethod,
        receiptImageUrl: parent.receiptImageUrl,
        amountNet,
        isCancelled: parent.status === "cancelled",
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));

  const appliedStockExpenses = inventoryTransactions
    .filter(
      (tx) => tx.transactionType === "animal_feed" && tx.referenceId === groupId
    )
    .map((tx) => {
      const batch = batchById.get(tx.batchId);
      const item = batch ? itemById.get(batch.itemId) : undefined;
      const qtyUsed = Math.abs(tx.quantityDelta || 0);
      const unitCost = batch?.unitCost ?? 0;
      const amountNet = roundCurrency(qtyUsed * unitCost);
      return {
        id: tx.id,
        date: tx.transactionAt.slice(0, 10),
        itemName: item?.name || "Feed stock",
        batchNumber: batch?.batchNumber || null,
        unitOfMeasure: item?.unitOfMeasure || "units",
        qtyUsed,
        unitCost,
        amountNet,
      };
    });

  const laborAndMachineryExpenses = [
    ...laborLogs.map((log) => ({
      id: `lab_${log.id}`,
      date: log.workDate,
      type: "Labor",
      description:
        log.taskDescription ||
        `${log.numberOfWorkers} workers × ${log.hoursWorked} hrs`,
      amountNet: roundCurrency(
        log.totalLaborCost ??
          log.numberOfWorkers * log.hoursWorked * log.effectiveHourlyRate
      ),
    })),
    ...machineryLogs
      .map((log) => {
        const machine = machineryById.get(log.machineryId);
        const amountNet = roundCurrency(
          log.hoursRun * (machine?.hourlyMaintenanceRate ?? 0)
        );
        if (amountNet <= 0) return null;
        return {
          id: `mac_${log.id}`,
          date: log.loggedDate,
          type: "Machinery",
          description: `${machine?.name || "Machinery"} (${log.hoursRun} hrs)`,
          amountNet,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const directIncome = saleLines
    .map((l) => {
      const parent = saleById.get(l.saleId);
      if (!parent) return null;
      const amountNet = roundCurrency(
        l.lineTotalNet ?? l.quantity * l.unitPriceNet
      );
      return {
        ...l,
        buyerName: parent.buyerName,
        invoiceNumber: parent.invoiceNumber,
        saleDate: parent.saleDate,
        status: parent.status,
        paymentMethod: parent.paymentMethod,
        amountNet,
        isCancelled: parent.status === "cancelled",
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => b.saleDate.localeCompare(a.saleDate));

  const incomeNet = roundCurrency(
    directIncome
      .filter((l) => !l.isCancelled)
      .reduce((acc, l) => acc + l.amountNet, 0)
  );
  const directExpensesNet = roundCurrency(
    directExpenses
      .filter((l) => !l.isCancelled)
      .reduce((acc, l) => acc + l.amountNet, 0)
  );
  const appliedInventoryNet = roundCurrency(
    appliedStockExpenses.reduce((acc, l) => acc + l.amountNet, 0)
  );
  const laborMachineryNet = roundCurrency(
    laborAndMachineryExpenses.reduce((acc, l) => acc + l.amountNet, 0)
  );
  const totalExpensesNet = roundCurrency(
    directExpensesNet + appliedInventoryNet + laborMachineryNet
  );
  const netMarginNet = roundCurrency(incomeNet - totalExpensesNet);
  const marginPercent =
    incomeNet > 0 ? roundCurrency((netMarginNet / incomeNet) * 100) : null;
  const costPerHead =
    group.currentHeadCount > 0
      ? roundCurrency(totalExpensesNet / group.currentHeadCount)
      : null;

  const vetBatches = batches
    .map((b) => ({
      ...b,
      item: itemById.get(b.itemId),
    }))
    .filter((b) => b.item?.category === "veterinary_drug");

  return {
    group,
    parcel,
    sire,
    dam,
    offspring,
    weights,
    latestWeight,
    previousWeight,
    weightGain,
    treatments: enrichedTreatments,
    movements: enrichedMovements,
    yields,
    directExpenses,
    appliedStockExpenses,
    laborAndMachineryExpenses,
    directIncome,
    summary: {
      incomeNet,
      directExpensesNet,
      appliedInventoryNet,
      laborMachineryNet,
      totalExpensesNet,
      netMarginNet,
      marginPercent,
      costPerHead,
    },
    parcels,
    workers: workers.filter((w) => w.isActive),
    vetBatches,
  };
}

