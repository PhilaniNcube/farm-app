import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { eq, desc, inArray, and } from "drizzle-orm";
import { computeFarmFinances } from "./finance-rollup";
import {
  expenseCategoryLabels,
  plainLabel,
  speciesLabels,
  supplierCategoryLabels,
} from "./labels";
import { computePurchaseAllocation } from "./purchase-allocation";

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
    farmExpenses,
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
    db.select().from(schema.farmExpenses).where(eq(schema.farmExpenses.farmId, farmId)),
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
    farmExpenses,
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

function buildSupplierOptions(
  suppliers: {
    id: string;
    name: string;
    category: string;
    isActive: boolean;
  }[]
) {
  return suppliers
    .filter((s) => s.isActive)
    .map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      label: `${s.name} (${plainLabel(supplierCategoryLabels, s.category)})`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCachedLandParcels(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`farm-${farmId}`, `farm-${farmId}-parcels`, `farm-${farmId}-finances`);

  await ensureSeeded();

  const [
    parcels,
    plantings,
    crops,
    livestock,
    farmExpenses,
    farmWorkers,
    farmSuppliers,
  ] = await Promise.all([
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
    db
      .select()
      .from(schema.farmExpenses)
      .where(eq(schema.farmExpenses.farmId, farmId))
      .orderBy(
        desc(schema.farmExpenses.expenseDate),
        desc(schema.farmExpenses.createdAt)
      ),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.farmSuppliers).where(eq(schema.farmSuppliers.farmId, farmId)),
  ]);

  const workerById = new Map(farmWorkers.map((w) => [w.id, w]));
  const { cropOptions, cropPlantingOptions, livestockOptions } =
    buildCropAndAnimalOptions(crops, plantings, parcels, livestock);
  const supplierOptions = buildSupplierOptions(farmSuppliers);

  const workerOptions = farmWorkers
    .filter((w) => w.isActive)
    .map((w) => {
      const name = [w.firstName, w.lastName].filter(Boolean).join(" ");
      return {
        id: w.id,
        name,
        workerType: w.workerType,
        label: w.organizationName ? `${name} (${w.organizationName})` : name,
      };
    });

  const parcelOptions = parcels.map((p) => ({
    id: p.id,
    label: p.code ? `${p.name} (${p.code})` : p.name,
  }));

  const enrichedParcels = parcels.map((parcel) => {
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
    const parcelExpenses = farmExpenses
      .filter((exp) => exp.landParcelId === parcel.id)
      .map((exp) => {
        const worker = exp.workerId ? workerById.get(exp.workerId) : undefined;
        return {
          ...exp,
          workerName: worker
            ? [worker.firstName, worker.lastName].filter(Boolean).join(" ")
            : null,
          isCancelled: exp.status === "cancelled",
        };
      });
    const expensesTotalNet = roundCurrency(
      parcelExpenses
        .filter((e) => !e.isCancelled)
        .reduce((acc, e) => acc + (e.amountNet || 0), 0)
    );

    return {
      ...parcel,
      parentParcelName: parentParcel?.name || null,
      plantings: parcelPlantings,
      activeLivestock: parcelLivestock,
      expenses: parcelExpenses,
      expensesTotalNet,
    };
  });

  return {
    parcels: enrichedParcels,
    cropOptions,
    cropPlantings: cropPlantingOptions,
    livestockGroups: livestockOptions,
    workers: workerOptions,
    suppliers: supplierOptions,
    parcelOptions,
  };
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
    farmExpenses,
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
    db.select().from(schema.farmExpenses).where(eq(schema.farmExpenses.farmId, farmId)),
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
  for (const exp of farmExpenses) {
    if (!exp.cropPlantingId || exp.status === "cancelled") continue;
    expensesByPlanting.set(
      exp.cropPlantingId,
      (expensesByPlanting.get(exp.cropPlantingId) || 0) + (exp.amountNet || 0)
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
    farmExpenses,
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
    db.select().from(schema.farmExpenses).where(eq(schema.farmExpenses.farmId, farmId)),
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
  for (const exp of farmExpenses) {
    if (!exp.livestockGroupId || exp.status === "cancelled") continue;
    expensesByGroup.set(
      exp.livestockGroupId,
      (expensesByGroup.get(exp.livestockGroupId) || 0) + (exp.amountNet || 0)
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
    currentParcelId: string | null;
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
      landParcelId: p.landParcelId,
    };
  });

  const livestockOptions = livestock.map((g) => ({
    id: g.id,
    label: `${g.identifier} (${speciesLabels[g.species] || g.species}, ${g.currentHeadCount} head)`,
    species: g.species,
    currentParcelId: g.currentParcelId,
  }));

  return { cropOptions, cropPlantingOptions, livestockOptions };
}

export async function getCachedStorageAndPurchases(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`farm-${farmId}`, `farm-${farmId}-storage`, `farm-${farmId}-finances`);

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
    farmSuppliers,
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
    db.select().from(schema.farmSuppliers).where(eq(schema.farmSuppliers.farmId, farmId)),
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
  const supplierOptions = buildSupplierOptions(farmSuppliers);

  const cropById = new Map(crops.map((c) => [c.id, c]));
  const plantingOptById = new Map(cropPlantingOptions.map((p) => [p.id, p]));
  const livestockOptById = new Map(livestockOptions.map((l) => [l.id, l]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const supplierById = new Map(farmSuppliers.map((s) => [s.id, s]));

  return {
    purchases: purchases.map((p) => ({
      ...p,
      supplierCategory:
        (p.supplierId ? supplierById.get(p.supplierId)?.category : null) ??
        null,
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
            stockCategory:
              (l.inventoryItemId
                ? itemById.get(l.inventoryItemId)?.category
                : null) ?? null,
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
    suppliers: supplierOptions,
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
    farmExpenses,
    farmWorkers,
    farmSuppliers,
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
    db
      .select()
      .from(schema.farmExpenses)
      .where(eq(schema.farmExpenses.farmId, farmId))
      .orderBy(
        desc(schema.farmExpenses.expenseDate),
        desc(schema.farmExpenses.createdAt)
      ),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.farmSuppliers).where(eq(schema.farmSuppliers.farmId, farmId)),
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
    farmExpenses,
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
  const parcelById = new Map(landParcels.map((p) => [p.id, p]));
  const workerById = new Map(farmWorkers.map((w) => [w.id, w]));
  const supplierById = new Map(farmSuppliers.map((s) => [s.id, s]));

  const enrichedExpenses = farmExpenses.map((exp) => {
    const plantingOpt = exp.cropPlantingId
      ? plantingOptById.get(exp.cropPlantingId)
      : undefined;
    const livestockOpt = exp.livestockGroupId
      ? livestockOptById.get(exp.livestockGroupId)
      : undefined;
    const parcel = exp.landParcelId
      ? parcelById.get(exp.landParcelId)
      : undefined;
    const worker = exp.workerId ? workerById.get(exp.workerId) : undefined;
    const supplier = exp.supplierId
      ? supplierById.get(exp.supplierId)
      : undefined;

    const resolvedCropId =
      exp.cropCatalogId || plantingOpt?.cropCatalogId || null;
    const resolvedCrop = resolvedCropId
      ? cropById.get(resolvedCropId)
      : undefined;
    const resolvedSpecies =
      exp.livestockSpecies || livestockOpt?.species || null;

    let unitLabel = "General farm overhead";
    if (resolvedCrop) {
      unitLabel = resolvedCrop.commonName;
    } else if (resolvedSpecies) {
      unitLabel = speciesLabels[resolvedSpecies] || resolvedSpecies;
    }

    const parcelLabel = parcel
      ? `${parcel.name}${parcel.code ? ` (${parcel.code})` : ""}`
      : null;

    return {
      ...exp,
      unitLabel,
      linkedTargetLabel: plantingOpt?.label || livestockOpt?.label || null,
      parcelName: parcelLabel,
      workerName: worker
        ? [worker.firstName, worker.lastName].filter(Boolean).join(" ")
        : null,
      supplierName: supplier?.name || null,
      supplierCategory: supplier?.category || null,
    };
  });

  const sortedSuppliers = [...farmSuppliers].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const supplierOptions = buildSupplierOptions(sortedSuppliers);

  const workerOptions = farmWorkers
    .filter((w) => w.isActive)
    .map((w) => {
      const name = [w.firstName, w.lastName].filter(Boolean).join(" ");
      return {
        id: w.id,
        name,
        workerType: w.workerType,
        label: w.organizationName ? `${name} (${w.organizationName})` : name,
      };
    });

  const parcelOptions = landParcels.map((p) => ({
    id: p.id,
    label: p.code ? `${p.name} (${p.code})` : p.name,
  }));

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
    expenses: enrichedExpenses,
    suppliers: sortedSuppliers,
    supplierOptions,
    workers: workerOptions,
    parcels: parcelOptions,
    cropOptions,
    cropPlantings: cropPlantingOptions,
    livestockGroups: livestockOptions,
  };
}

export interface ExistingPurchaseOption {
  id: string;
  vendorName: string;
  invoiceNumber: string | null;
  purchaseDate: string;
  status: string;
  totalGrossAmount: number;
  itemisedNet: number;
  itemisedGross: number;
  remainingGross: number;
  lineCount: number;
}

export interface MappablePurchaseLineOption {
  id: string;
  purchaseId: string;
  vendorName: string;
  invoiceNumber: string | null;
  purchaseDate: string;
  description: string;
  quantity: number;
  unitOfMeasure: string;
  unitPriceNet: number;
  amountNet: number;
  lineDestination: string;
  currentAllocationLabel: string;
  stockCategory: string | null;
  isStockItem: boolean;
}

export interface ExistingSaleOption {
  id: string;
  buyerName: string;
  invoiceNumber: string | null;
  saleDate: string;
  status: string;
  totalGrossAmount: number;
  itemisedNet: number;
  lineCount: number;
}

export interface MappableSaleLineOption {
  id: string;
  saleId: string;
  buyerName: string;
  invoiceNumber: string | null;
  saleDate: string;
  description: string;
  sourceType: string;
  quantity: number;
  unitOfMeasure: string;
  unitPriceNet: number;
  amountNet: number;
  currentAllocationLabel: string;
}

function buildDirectEntityMappingOptions(params: {
  entityType: "crop_planting" | "livestock_group";
  entityId: string;
  purchases: (typeof schema.purchases.$inferSelect)[];
  purchaseLines: (typeof schema.purchaseLineItems.$inferSelect)[];
  sales: (typeof schema.sales.$inferSelect)[];
  saleLines: (typeof schema.saleLineItems.$inferSelect)[];
  inventoryTransactions: (typeof schema.inventoryTransactions.$inferSelect)[];
  batches: (typeof schema.inventoryBatches.$inferSelect)[];
  items: (typeof schema.inventoryItems.$inferSelect)[];
  catalog: (typeof schema.cropCatalog.$inferSelect)[];
  plantings: (typeof schema.cropPlantings.$inferSelect)[];
  parcels: (typeof schema.landParcels.$inferSelect)[];
  livestockGroups: (typeof schema.livestockGroups.$inferSelect)[];
}) {
  const cropById = new Map(params.catalog.map((c) => [c.id, c]));
  const plantingById = new Map(params.plantings.map((p) => [p.id, p]));
  const parcelById = new Map(params.parcels.map((p) => [p.id, p]));
  const livestockById = new Map(params.livestockGroups.map((g) => [g.id, g]));
  const batchById = new Map(params.batches.map((b) => [b.id, b]));
  const itemById = new Map(params.items.map((i) => [i.id, i]));

  const usedBatchIds = new Set(
    params.inventoryTransactions
      .filter((tx) => tx.transactionType !== "purchase")
      .map((tx) => tx.batchId)
  );

  function formatAllocationLabel(line: {
    lineDestination?: string;
    cropPlantingId: string | null;
    cropCatalogId: string | null;
    livestockGroupId: string | null;
    livestockSpecies: string | null;
  }): string {
    if (line.lineDestination === "inventory_stock") {
      return "Stock on hand";
    }
    if (line.cropPlantingId) {
      const p = plantingById.get(line.cropPlantingId);
      if (p) {
        const crop = cropById.get(p.cropCatalogId);
        const parcel = parcelById.get(p.landParcelId);
        return `${crop?.commonName || "Crop"} (${parcel?.name || "Field"} · ${p.seasonIdentifier})`;
      }
    }
    if (line.cropCatalogId) {
      const crop = cropById.get(line.cropCatalogId);
      if (crop) return crop.commonName;
    }
    if (line.livestockGroupId) {
      const g = livestockById.get(line.livestockGroupId);
      if (g) {
        return `${g.identifier} (${speciesLabels[g.species] || g.species})`;
      }
    }
    if (line.livestockSpecies) {
      return speciesLabels[line.livestockSpecies] || line.livestockSpecies;
    }
    return line.lineDestination === "farm_overhead"
      ? "General farm cost"
      : "Unassigned";
  }

  const purchaseById = new Map(params.purchases.map((p) => [p.id, p]));
  const linesByPurchaseId = new Map<
    string,
    (typeof schema.purchaseLineItems.$inferSelect)[]
  >();
  for (const line of params.purchaseLines) {
    const arr = linesByPurchaseId.get(line.purchaseId) ?? [];
    arr.push(line);
    linesByPurchaseId.set(line.purchaseId, arr);
  }

  const existingPurchases: ExistingPurchaseOption[] = params.purchases
    .filter((p) => p.status !== "cancelled")
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate))
    .flatMap((p) => {
      const lines = linesByPurchaseId.get(p.id) ?? [];
      const allocation = computePurchaseAllocation(p.totalGrossAmount, lines);
      if (allocation.isFullyAllocated) {
        return [];
      }
      return [
        {
          id: p.id,
          vendorName: p.vendorName,
          invoiceNumber: p.invoiceNumber,
          purchaseDate: p.purchaseDate,
          status: p.status,
          totalGrossAmount: p.totalGrossAmount,
          itemisedNet: allocation.itemisedNet,
          itemisedGross: allocation.itemisedGross,
          remainingGross: allocation.remainingGross,
          lineCount: lines.length,
        },
      ];
    });

  const mappablePurchaseLines: MappablePurchaseLineOption[] = params.purchaseLines
    .filter((line) => {
      const parent = purchaseById.get(line.purchaseId);
      if (!parent || parent.status === "cancelled") return false;
      if (
        params.entityType === "crop_planting" &&
        line.cropPlantingId === params.entityId &&
        line.lineDestination !== "inventory_stock"
      ) {
        return false;
      }
      if (
        params.entityType === "livestock_group" &&
        line.livestockGroupId === params.entityId &&
        line.lineDestination !== "inventory_stock"
      ) {
        return false;
      }
      if (line.lineDestination === "inventory_stock" && line.createdInventoryBatchId) {
        if (usedBatchIds.has(line.createdInventoryBatchId)) return false;
        const batch = batchById.get(line.createdInventoryBatchId);
        if (batch && batch.quantityOnHand < line.quantity) return false;
      }
      return true;
    })
    .map((line) => {
      const parent = purchaseById.get(line.purchaseId)!;
      const item = line.inventoryItemId
        ? itemById.get(line.inventoryItemId)
        : undefined;
      return {
        id: line.id,
        purchaseId: line.purchaseId,
        vendorName: parent.vendorName,
        invoiceNumber: parent.invoiceNumber,
        purchaseDate: parent.purchaseDate,
        description: line.description,
        quantity: line.quantity,
        unitOfMeasure: line.unitOfMeasure,
        unitPriceNet: line.unitPriceNet,
        amountNet: roundCurrency(
          line.lineTotalNet ?? line.quantity * line.unitPriceNet
        ),
        lineDestination: line.lineDestination,
        currentAllocationLabel: formatAllocationLabel(line),
        stockCategory: item?.category ?? null,
        isStockItem: Boolean(line.inventoryItemId || item),
      };
    })
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));

  const saleById = new Map(params.sales.map((s) => [s.id, s]));
  const linesBySaleId = new Map<
    string,
    (typeof schema.saleLineItems.$inferSelect)[]
  >();
  for (const line of params.saleLines) {
    const arr = linesBySaleId.get(line.saleId) ?? [];
    arr.push(line);
    linesBySaleId.set(line.saleId, arr);
  }

  const existingSales: ExistingSaleOption[] = params.sales
    .filter((s) => s.status !== "cancelled")
    .sort((a, b) => b.saleDate.localeCompare(a.saleDate))
    .map((s) => {
      const lines = linesBySaleId.get(s.id) ?? [];
      const itemisedNet = roundCurrency(
        lines.reduce(
          (sum, l) => sum + (l.lineTotalNet ?? l.quantity * l.unitPriceNet),
          0
        )
      );
      return {
        id: s.id,
        buyerName: s.buyerName,
        invoiceNumber: s.invoiceNumber,
        saleDate: s.saleDate,
        status: s.status,
        totalGrossAmount: s.totalGrossAmount,
        itemisedNet,
        lineCount: lines.length,
      };
    });

  const mappableSaleLines: MappableSaleLineOption[] = params.saleLines
    .filter((line) => {
      const parent = saleById.get(line.saleId);
      if (!parent || parent.status === "cancelled") return false;
      if (
        params.entityType === "crop_planting" &&
        line.cropPlantingId === params.entityId
      ) {
        return false;
      }
      if (
        params.entityType === "livestock_group" &&
        line.livestockGroupId === params.entityId
      ) {
        return false;
      }
      return true;
    })
    .map((line) => {
      const parent = saleById.get(line.saleId)!;
      return {
        id: line.id,
        saleId: line.saleId,
        buyerName: parent.buyerName,
        invoiceNumber: parent.invoiceNumber,
        saleDate: parent.saleDate,
        description: line.description,
        sourceType: line.sourceType,
        quantity: line.quantity,
        unitOfMeasure: line.unitOfMeasure,
        unitPriceNet: line.unitPriceNet,
        amountNet: roundCurrency(
          line.lineTotalNet ?? line.quantity * line.unitPriceNet
        ),
        currentAllocationLabel: formatAllocationLabel(line),
      };
    })
    .sort((a, b) => b.saleDate.localeCompare(a.saleDate));

  return {
    existingPurchases,
    mappablePurchaseLines,
    existingSales,
    mappableSaleLines,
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
    allPlantings,
    parcels,
    activities,
    chemApps,
    yields,
    purchases,
    sales,
    allLivestockGroups,
    inventoryTransactions,
    batches,
    items,
    laborLogs,
    machineryLogs,
    farmMachinery,
    workers,
    users,
    plantingExpenses,
    farmSuppliers,
  ] = await Promise.all([
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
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
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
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
    db
      .select()
      .from(schema.farmExpenses)
      .where(
        and(
          eq(schema.farmExpenses.farmId, farmId),
          eq(schema.farmExpenses.cropPlantingId, plantingId)
        )
      )
      .orderBy(desc(schema.farmExpenses.expenseDate)),
    db.select().from(schema.farmSuppliers).where(eq(schema.farmSuppliers.farmId, farmId)),
  ]);

  const purchaseIds = purchases.map((p) => p.id);
  const saleIds = sales.map((s) => s.id);
  const [allPurchaseLines, allSaleLines] = await Promise.all([
    purchaseIds.length > 0
      ? db
          .select()
          .from(schema.purchaseLineItems)
          .where(inArray(schema.purchaseLineItems.purchaseId, purchaseIds))
      : Promise.resolve([]),
    saleIds.length > 0
      ? db
          .select()
          .from(schema.saleLineItems)
          .where(inArray(schema.saleLineItems.saleId, saleIds))
      : Promise.resolve([]),
  ]);

  const purchaseLines = allPurchaseLines.filter(
    (l) => l.cropPlantingId === plantingId
  );
  const saleLines = allSaleLines.filter(
    (l) => l.cropPlantingId === plantingId
  );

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
        stockCategory:
          (l.inventoryItemId ? itemById.get(l.inventoryItemId)?.category : null) ??
          null,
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

  const workerById = new Map(workers.map((w) => [w.id, w]));
  const generalExpenses = plantingExpenses.map((exp) => {
    const worker = exp.workerId ? workerById.get(exp.workerId) : undefined;
    return {
      ...exp,
      workerName: worker
        ? [worker.firstName, worker.lastName].filter(Boolean).join(" ")
        : null,
      isCancelled: exp.status === "cancelled",
    };
  });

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
  const generalExpensesNet = roundCurrency(
    generalExpenses
      .filter((e) => !e.isCancelled)
      .reduce((acc, e) => acc + (e.amountNet || 0), 0)
  );
  const appliedInventoryNet = roundCurrency(
    appliedStockExpenses.reduce((acc, l) => acc + l.amountNet, 0)
  );
  const laborMachineryNet = roundCurrency(
    laborAndMachineryExpenses.reduce((acc, l) => acc + l.amountNet, 0)
  );
  const totalExpensesNet = roundCurrency(
    directExpensesNet +
      generalExpensesNet +
      appliedInventoryNet +
      laborMachineryNet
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

  const mappingOptions = buildDirectEntityMappingOptions({
    entityType: "crop_planting",
    entityId: plantingId,
    purchases,
    purchaseLines: allPurchaseLines,
    sales,
    saleLines: allSaleLines,
    inventoryTransactions,
    batches,
    items,
    catalog,
    plantings: allPlantings,
    parcels,
    livestockGroups: allLivestockGroups,
  });

  const { cropOptions, cropPlantingOptions, livestockOptions } =
    buildCropAndAnimalOptions(catalog, allPlantings, parcels, allLivestockGroups);
  const workerOptions = workers
    .filter((w) => w.isActive)
    .map((w) => {
      const name = [w.firstName, w.lastName].filter(Boolean).join(" ");
      return {
        id: w.id,
        name,
        workerType: w.workerType,
        label: w.organizationName ? `${name} (${w.organizationName})` : name,
      };
    });
  const parcelOptions = parcels.map((p) => ({
    id: p.id,
    label: p.code ? `${p.name} (${p.code})` : p.name,
  }));
  const supplierOptions = buildSupplierOptions(farmSuppliers);

  return {
    planting,
    crop,
    parcel,
    activities: enrichedActivities,
    yields,
    totalHarvestedTons,
    directExpenses,
    generalExpenses,
    appliedStockExpenses,
    laborAndMachineryExpenses,
    directIncome,
    summary: {
      incomeNet,
      directExpensesNet,
      generalExpensesNet,
      appliedInventoryNet,
      laborMachineryNet,
      totalExpensesNet,
      netMarginNet,
      marginPercent,
      costPerHectare,
    },
    workers: workers.filter((w) => w.isActive),
    workerOptions,
    supplierOptions,
    parcelOptions,
    cropOptions,
    cropPlantings: cropPlantingOptions,
    livestockGroups: livestockOptions,
    inventoryBatches,
    chemicalBatches,
    ...mappingOptions,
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
    catalog,
    allPlantings,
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
    inventoryTransactions,
    laborLogs,
    machineryLogs,
    farmMachinery,
    groupExpenses,
    farmSuppliers,
  ] = await Promise.all([
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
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
    db
      .select()
      .from(schema.farmExpenses)
      .where(
        and(
          eq(schema.farmExpenses.farmId, farmId),
          eq(schema.farmExpenses.livestockGroupId, groupId)
        )
      )
      .orderBy(desc(schema.farmExpenses.expenseDate)),
    db.select().from(schema.farmSuppliers).where(eq(schema.farmSuppliers.farmId, farmId)),
  ]);

  const purchaseIds = purchases.map((p) => p.id);
  const saleIds = sales.map((s) => s.id);
  const [allPurchaseLines, allSaleLines] = await Promise.all([
    purchaseIds.length > 0
      ? db
          .select()
          .from(schema.purchaseLineItems)
          .where(inArray(schema.purchaseLineItems.purchaseId, purchaseIds))
      : Promise.resolve([]),
    saleIds.length > 0
      ? db
          .select()
          .from(schema.saleLineItems)
          .where(inArray(schema.saleLineItems.saleId, saleIds))
      : Promise.resolve([]),
  ]);

  const purchaseLines = allPurchaseLines.filter(
    (l) => l.livestockGroupId === groupId
  );
  const saleLines = allSaleLines.filter(
    (l) => l.livestockGroupId === groupId
  );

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
        stockCategory:
          (l.inventoryItemId ? itemById.get(l.inventoryItemId)?.category : null) ??
          null,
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

  const workerById = new Map(workers.map((w) => [w.id, w]));
  const generalExpenses = groupExpenses.map((exp) => {
    const worker = exp.workerId ? workerById.get(exp.workerId) : undefined;
    return {
      ...exp,
      workerName: worker
        ? [worker.firstName, worker.lastName].filter(Boolean).join(" ")
        : null,
      isCancelled: exp.status === "cancelled",
    };
  });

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
  const generalExpensesNet = roundCurrency(
    generalExpenses
      .filter((e) => !e.isCancelled)
      .reduce((acc, e) => acc + (e.amountNet || 0), 0)
  );
  const appliedInventoryNet = roundCurrency(
    appliedStockExpenses.reduce((acc, l) => acc + l.amountNet, 0)
  );
  const laborMachineryNet = roundCurrency(
    laborAndMachineryExpenses.reduce((acc, l) => acc + l.amountNet, 0)
  );
  const totalExpensesNet = roundCurrency(
    directExpensesNet +
      generalExpensesNet +
      appliedInventoryNet +
      laborMachineryNet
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

  const mappingOptions = buildDirectEntityMappingOptions({
    entityType: "livestock_group",
    entityId: groupId,
    purchases,
    purchaseLines: allPurchaseLines,
    sales,
    saleLines: allSaleLines,
    inventoryTransactions,
    batches,
    items,
    catalog,
    plantings: allPlantings,
    parcels,
    livestockGroups: allGroups,
  });

  const { cropOptions, cropPlantingOptions, livestockOptions } =
    buildCropAndAnimalOptions(catalog, allPlantings, parcels, allGroups);
  const workerOptions = workers
    .filter((w) => w.isActive)
    .map((w) => {
      const name = [w.firstName, w.lastName].filter(Boolean).join(" ");
      return {
        id: w.id,
        name,
        workerType: w.workerType,
        label: w.organizationName ? `${name} (${w.organizationName})` : name,
      };
    });
  const parcelOptions = parcels.map((p) => ({
    id: p.id,
    label: p.code ? `${p.name} (${p.code})` : p.name,
  }));
  const supplierOptions = buildSupplierOptions(farmSuppliers);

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
    generalExpenses,
    appliedStockExpenses,
    laborAndMachineryExpenses,
    directIncome,
    summary: {
      incomeNet,
      directExpensesNet,
      generalExpensesNet,
      appliedInventoryNet,
      laborMachineryNet,
      totalExpensesNet,
      netMarginNet,
      marginPercent,
      costPerHead,
    },
    parcels,
    parcelOptions,
    workers: workers.filter((w) => w.isActive),
    workerOptions,
    supplierOptions,
    cropOptions,
    cropPlantings: cropPlantingOptions,
    livestockGroups: livestockOptions,
    vetBatches,
    ...mappingOptions,
  };
}

function matchesSupplierPurchase(
  supplier: { id: string; name: string },
  purchase: { supplierId: string | null; vendorName: string }
) {
  if (purchase.supplierId) {
    return purchase.supplierId === supplier.id;
  }
  return (
    purchase.vendorName.trim().toLowerCase() ===
    supplier.name.trim().toLowerCase()
  );
}

function matchesSupplierExpense(
  supplier: { id: string; name: string },
  expense: { supplierId: string | null; workerId: string | null; payeeName: string }
) {
  if (expense.supplierId) {
    return expense.supplierId === supplier.id;
  }
  if (expense.workerId) {
    return false;
  }
  return (
    expense.payeeName.trim().toLowerCase() ===
    supplier.name.trim().toLowerCase()
  );
}

export async function getCachedSuppliers(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    `farm-${farmId}`,
    `farm-${farmId}-suppliers`,
    `farm-${farmId}-finances`,
    `farm-${farmId}-storage`
  );

  await ensureSeeded();

  const [suppliers, purchases, expenses] = await Promise.all([
    db
      .select()
      .from(schema.farmSuppliers)
      .where(eq(schema.farmSuppliers.farmId, farmId)),
    db.select().from(schema.purchases).where(eq(schema.purchases.farmId, farmId)),
    db
      .select()
      .from(schema.farmExpenses)
      .where(eq(schema.farmExpenses.farmId, farmId)),
  ]);

  const enrichedSuppliers = suppliers
    .map((sup) => {
      const matchedPurchases = purchases.filter(
        (p) => p.status !== "cancelled" && matchesSupplierPurchase(sup, p)
      );
      const matchedExpenses = expenses.filter(
        (e) => e.status !== "cancelled" && matchesSupplierExpense(sup, e)
      );

      const purchaseSpendNet = roundCurrency(
        matchedPurchases.reduce(
          (acc, p) => acc + Math.max(0, p.totalGrossAmount - (p.totalTaxAmount || 0)),
          0
        )
      );
      const expenseSpendNet = roundCurrency(
        matchedExpenses.reduce((acc, e) => acc + (e.amountNet || 0), 0)
      );
      const totalSpendNet = roundCurrency(purchaseSpendNet + expenseSpendNet);

      const allDates = [
        ...matchedPurchases.map((p) => p.purchaseDate),
        ...matchedExpenses.map((e) => e.expenseDate),
      ].sort((a, b) => b.localeCompare(a));

      return {
        ...sup,
        purchaseCount: matchedPurchases.length,
        expenseCount: matchedExpenses.length,
        totalActivityCount: matchedPurchases.length + matchedExpenses.length,
        purchaseSpendNet,
        expenseSpendNet,
        totalSpendNet,
        lastActivityDate: allDates[0] || null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    suppliers: enrichedSuppliers,
    summary: {
      totalCount: enrichedSuppliers.length,
      activeCount: enrichedSuppliers.filter((s) => s.isActive).length,
      totalSpendNet: roundCurrency(
        enrichedSuppliers.reduce((acc, s) => acc + s.totalSpendNet, 0)
      ),
      totalActivities: enrichedSuppliers.reduce(
        (acc, s) => acc + s.totalActivityCount,
        0
      ),
    },
  };
}

export async function getCachedSupplierDetail(
  farmId: string,
  supplierId: string
) {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    `farm-${farmId}`,
    `farm-${farmId}-suppliers`,
    `farm-${farmId}-finances`,
    `farm-${farmId}-storage`
  );

  await ensureSeeded();

  const [supplier] = await db
    .select()
    .from(schema.farmSuppliers)
    .where(
      and(
        eq(schema.farmSuppliers.id, supplierId),
        eq(schema.farmSuppliers.farmId, farmId)
      )
    )
    .limit(1);

  if (!supplier) return null;

  const [
    allPurchases,
    allExpenses,
    cropPlantings,
    cropCatalog,
    landParcels,
    livestockGroups,
    farmWorkers,
    allSuppliers,
  ] = await Promise.all([
    db
      .select()
      .from(schema.purchases)
      .where(eq(schema.purchases.farmId, farmId))
      .orderBy(desc(schema.purchases.purchaseDate)),
    db
      .select()
      .from(schema.farmExpenses)
      .where(eq(schema.farmExpenses.farmId, farmId))
      .orderBy(
        desc(schema.farmExpenses.expenseDate),
        desc(schema.farmExpenses.createdAt)
      ),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
    db.select().from(schema.farmWorkers).where(eq(schema.farmWorkers.farmId, farmId)),
    db.select().from(schema.farmSuppliers).where(eq(schema.farmSuppliers.farmId, farmId)),
  ]);

  const matchedPurchases = allPurchases.filter((p) =>
    matchesSupplierPurchase(supplier, p)
  );
  const matchedPurchaseIds = matchedPurchases.map((p) => p.id);
  const purchaseLines =
    matchedPurchaseIds.length > 0
      ? await db
          .select()
          .from(schema.purchaseLineItems)
          .where(inArray(schema.purchaseLineItems.purchaseId, matchedPurchaseIds))
      : [];

  const matchedExpenses = allExpenses.filter((e) =>
    matchesSupplierExpense(supplier, e)
  );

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
  const parcelById = new Map(landParcels.map((p) => [p.id, p]));

  const workerOptions = farmWorkers
    .filter((w) => w.isActive)
    .map((w) => {
      const name = [w.firstName, w.lastName].filter(Boolean).join(" ");
      return {
        id: w.id,
        name,
        workerType: w.workerType,
        label: w.organizationName ? `${name} (${w.organizationName})` : name,
      };
    });
  const parcelOptions = landParcels.map((p) => ({
    id: p.id,
    label: p.code ? `${p.name} (${p.code})` : p.name,
  }));
  const supplierOptions = buildSupplierOptions(allSuppliers);

  const enrichedPurchases = matchedPurchases.map((p) => {
    const lines = purchaseLines.filter((l) => l.purchaseId === p.id);
    const amountNet = roundCurrency(
      Math.max(0, p.totalGrossAmount - (p.totalTaxAmount || 0))
    );
    const lineSummary =
      lines.length > 0
        ? lines.map((l) => l.description).join(", ")
        : "No lines itemised yet";
    return {
      ...p,
      amountNet,
      lineCount: lines.length,
      lineSummary,
      isCancelled: p.status === "cancelled",
    };
  });

  const enrichedExpenses = matchedExpenses.map((exp) => {
    const plantingOpt = exp.cropPlantingId
      ? plantingOptById.get(exp.cropPlantingId)
      : undefined;
    const livestockOpt = exp.livestockGroupId
      ? livestockOptById.get(exp.livestockGroupId)
      : undefined;
    const parcel = exp.landParcelId
      ? parcelById.get(exp.landParcelId)
      : undefined;

    const resolvedCropId =
      exp.cropCatalogId || plantingOpt?.cropCatalogId || null;
    const resolvedCrop = resolvedCropId
      ? cropById.get(resolvedCropId)
      : undefined;
    const resolvedSpecies =
      exp.livestockSpecies || livestockOpt?.species || null;

    let unitLabel = "General farm overhead";
    if (resolvedCrop) {
      unitLabel = resolvedCrop.commonName;
    } else if (resolvedSpecies) {
      unitLabel = speciesLabels[resolvedSpecies] || resolvedSpecies;
    }

    const parcelLabel = parcel
      ? `${parcel.name}${parcel.code ? ` (${parcel.code})` : ""}`
      : null;

    return {
      ...exp,
      unitLabel,
      linkedTargetLabel: plantingOpt?.label || livestockOpt?.label || null,
      parcelName: parcelLabel,
      isCancelled: exp.status === "cancelled",
    };
  });

  const activities = [
    ...enrichedPurchases.map((p) => ({
      id: `pur_${p.id}`,
      kind: "purchase" as const,
      date: p.purchaseDate,
      categoryLabel: "Purchase invoice",
      description: p.lineSummary,
      reference: p.invoiceNumber || null,
      linkedLabel: `${p.lineCount} ${p.lineCount === 1 ? "line" : "lines"}`,
      cropPlantingId: null as string | null,
      livestockGroupId: null as string | null,
      status: p.status,
      isCancelled: p.isCancelled,
      amountNet: p.amountNet,
      totalGrossAmount: p.totalGrossAmount,
      taxAmount: p.totalTaxAmount || 0,
      paymentMethod: p.paymentMethod,
      receiptImageUrl: p.receiptImageUrl,
    })),
    ...enrichedExpenses.map((e) => ({
      id: `exp_${e.id}`,
      kind: "expense" as const,
      date: e.expenseDate,
      categoryLabel: plainLabel(expenseCategoryLabels, e.category),
      description: e.description,
      reference: e.referenceNumber || null,
      linkedLabel:
        e.linkedTargetLabel ||
        (e.parcelName ? `${e.unitLabel} · ${e.parcelName}` : e.unitLabel),
      cropPlantingId: e.cropPlantingId,
      livestockGroupId: e.livestockGroupId,
      status: e.status,
      isCancelled: e.isCancelled,
      amountNet: e.amountNet,
      totalGrossAmount: e.totalGrossAmount,
      taxAmount: e.taxAmount,
      paymentMethod: e.paymentMethod,
      receiptImageUrl: null as string | null,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const activePurchases = enrichedPurchases.filter((p) => !p.isCancelled);
  const activeExpenses = enrichedExpenses.filter((e) => !e.isCancelled);

  const purchaseSpendNet = roundCurrency(
    activePurchases.reduce((acc, p) => acc + p.amountNet, 0)
  );
  const purchaseSpendGross = roundCurrency(
    activePurchases.reduce((acc, p) => acc + p.totalGrossAmount, 0)
  );
  const expenseSpendNet = roundCurrency(
    activeExpenses.reduce((acc, e) => acc + e.amountNet, 0)
  );
  const expenseSpendGross = roundCurrency(
    activeExpenses.reduce((acc, e) => acc + e.totalGrossAmount, 0)
  );
  const activeDates = [
    ...activePurchases.map((p) => p.purchaseDate),
    ...activeExpenses.map((e) => e.expenseDate),
  ].sort((a, b) => b.localeCompare(a));

  return {
    supplier,
    purchases: enrichedPurchases,
    expenses: enrichedExpenses,
    activities,
    summary: {
      totalSpendNet: roundCurrency(purchaseSpendNet + expenseSpendNet),
      totalSpendGross: roundCurrency(purchaseSpendGross + expenseSpendGross),
      purchaseSpendNet,
      purchaseCount: activePurchases.length,
      expenseSpendNet,
      expenseCount: activeExpenses.length,
      lastActivityDate: activeDates[0] || null,
    },
    cropOptions,
    cropPlantings: cropPlantingOptions,
    livestockGroups: livestockOptions,
    workerOptions,
    supplierOptions,
    parcelOptions,
  };
}

