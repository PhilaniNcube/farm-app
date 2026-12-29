import type { InferSelectModel } from "drizzle-orm";
import * as schema from "@/db/schema";
import { speciesLabels } from "./labels";

export type SaleRow = InferSelectModel<typeof schema.sales>;
export type SaleLineItemRow = InferSelectModel<typeof schema.saleLineItems>;
export type PurchaseRow = InferSelectModel<typeof schema.purchases>;
export type PurchaseLineItemRow = InferSelectModel<typeof schema.purchaseLineItems>;
export type InventoryTxRow = InferSelectModel<typeof schema.inventoryTransactions>;
export type InventoryBatchRow = InferSelectModel<typeof schema.inventoryBatches>;
export type InventoryItemRow = InferSelectModel<typeof schema.inventoryItems>;
export type CropPlantingRow = InferSelectModel<typeof schema.cropPlantings>;
export type CropCatalogRow = InferSelectModel<typeof schema.cropCatalog>;
export type CropActivityRow = InferSelectModel<typeof schema.cropActivities>;
export type LandParcelRow = InferSelectModel<typeof schema.landParcels>;
export type LivestockGroupRow = InferSelectModel<typeof schema.livestockGroups>;
export type LaborAllocationRow = InferSelectModel<typeof schema.laborAllocationLogs>;
export type MachineryUsageRow = InferSelectModel<typeof schema.machineryUsageLogs>;
export type FarmMachineryRow = InferSelectModel<typeof schema.farmMachinery>;
export type FarmExpenseRow = InferSelectModel<typeof schema.farmExpenses>;

export interface EnterpriseSummary {
  unitKey: string; // "crop:<commonNameLower>" | "animal:<species>" | "overhead"
  name: string;
  unitType: "crop" | "animal" | "overhead";
  species: string | null;
  incomeNet: number;
  directExpensesNet: number;
  appliedInventoryNet: number;
  laborMachineryNet: number;
  totalExpensesNet: number;
  netMarginNet: number;
  marginPercent: number | null;
  plantingsCount: number;
  allocatedHectares: number;
  livestockGroupsCount: number;
  headCount: number;
  incomeCount: number;
  expenseCount: number;
}

export interface FinanceLedgerEntry {
  id: string;
  date: string;
  entryType: "income" | "expense";
  category: string;
  unitKey: string;
  unitName: string;
  unitType: "crop" | "animal" | "overhead";
  counterparty: string;
  description: string;
  linkedTarget: string | null;
  cropPlantingId: string | null;
  livestockGroupId: string | null;
  amountNet: number;
}

export interface FarmFinancesRollup {
  cropSummaries: EnterpriseSummary[];
  animalSummaries: EnterpriseSummary[];
  overheadSummary: EnterpriseSummary;
  allUnitOptions: {
    key: string;
    name: string;
    unitType: "crop" | "animal" | "overhead";
  }[];
  farmTotals: {
    totalIncomeNet: number;
    enterpriseExpensesNet: number;
    overheadExpensesNet: number;
    totalExpensesNet: number;
    netProfitNet: number;
    stockOnHandValue: number;
  };
  ledgerEntries: FinanceLedgerEntry[];
}

export interface ComputeFarmFinancesInput {
  sales: SaleRow[];
  saleLineItems: SaleLineItemRow[];
  purchases: PurchaseRow[];
  purchaseLineItems: PurchaseLineItemRow[];
  inventoryTransactions: InventoryTxRow[];
  inventoryBatches: InventoryBatchRow[];
  inventoryItems: InventoryItemRow[];
  cropPlantings: CropPlantingRow[];
  cropCatalog: CropCatalogRow[];
  cropActivities: CropActivityRow[];
  landParcels: LandParcelRow[];
  livestockGroups: LivestockGroupRow[];
  laborAllocationLogs: LaborAllocationRow[];
  machineryUsageLogs: MachineryUsageRow[];
  farmMachinery: FarmMachineryRow[];
  farmExpenses?: FarmExpenseRow[];
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function cropEnterpriseKey(commonName: string): string {
  return `crop:${commonName.trim().toLowerCase()}`;
}

export function animalEnterpriseKey(species: string): string {
  return `animal:${species.trim().toLowerCase()}`;
}

export const OVERHEAD_ENTERPRISE_KEY = "overhead";

export function computeFarmFinances(
  input: ComputeFarmFinancesInput
): FarmFinancesRollup {
  const plantingById = new Map(input.cropPlantings.map((p) => [p.id, p]));
  const catalogById = new Map(input.cropCatalog.map((c) => [c.id, c]));
  const parcelById = new Map(input.landParcels.map((p) => [p.id, p]));
  const activityById = new Map(input.cropActivities.map((a) => [a.id, a]));
  const livestockById = new Map(input.livestockGroups.map((l) => [l.id, l]));
  const batchById = new Map(input.inventoryBatches.map((b) => [b.id, b]));
  const itemById = new Map(input.inventoryItems.map((i) => [i.id, i]));
  const machineryById = new Map(input.farmMachinery.map((m) => [m.id, m]));

  const activeSales = new Map(
    input.sales.filter((s) => s.status !== "cancelled").map((s) => [s.id, s])
  );
  const activePurchases = new Map(
    input.purchases
      .filter((p) => p.status !== "cancelled")
      .map((p) => [p.id, p])
  );

  const buckets = new Map<string, EnterpriseSummary>();

  function ensureCropBucket(commonName: string): EnterpriseSummary {
    const cleanName = commonName.trim() || "Crop";
    const key = cropEnterpriseKey(cleanName);
    const existing = buckets.get(key);
    if (existing) return existing;

    const matchingCatalogIds = new Set(
      input.cropCatalog
        .filter(
          (c) => c.commonName.trim().toLowerCase() === cleanName.toLowerCase()
        )
        .map((c) => c.id)
    );
    const unitPlantings = input.cropPlantings.filter(
      (p) => matchingCatalogIds.has(p.cropCatalogId) && p.status !== "destroyed"
    );

    const summary: EnterpriseSummary = {
      unitKey: key,
      name: cleanName,
      unitType: "crop",
      species: null,
      incomeNet: 0,
      directExpensesNet: 0,
      appliedInventoryNet: 0,
      laborMachineryNet: 0,
      totalExpensesNet: 0,
      netMarginNet: 0,
      marginPercent: null,
      plantingsCount: unitPlantings.length,
      allocatedHectares: round2(
        unitPlantings.reduce((acc, p) => acc + (p.allocatedHectares || 0), 0)
      ),
      livestockGroupsCount: 0,
      headCount: 0,
      incomeCount: 0,
      expenseCount: 0,
    };
    buckets.set(key, summary);
    return summary;
  }

  function ensureAnimalBucket(species: string): EnterpriseSummary {
    const cleanSpecies = species.trim().toLowerCase();
    const key = animalEnterpriseKey(cleanSpecies);
    const existing = buckets.get(key);
    if (existing) return existing;

    const activeGroups = input.livestockGroups.filter(
      (g) => g.species === cleanSpecies && g.status === "active"
    );

    const summary: EnterpriseSummary = {
      unitKey: key,
      name: speciesLabels[cleanSpecies] || cleanSpecies,
      unitType: "animal",
      species: cleanSpecies,
      incomeNet: 0,
      directExpensesNet: 0,
      appliedInventoryNet: 0,
      laborMachineryNet: 0,
      totalExpensesNet: 0,
      netMarginNet: 0,
      marginPercent: null,
      plantingsCount: 0,
      allocatedHectares: 0,
      livestockGroupsCount: activeGroups.length,
      headCount: activeGroups.reduce(
        (acc, g) => acc + (g.currentHeadCount || 0),
        0
      ),
      incomeCount: 0,
      expenseCount: 0,
    };
    buckets.set(key, summary);
    return summary;
  }

  const overheadBucket: EnterpriseSummary = {
    unitKey: OVERHEAD_ENTERPRISE_KEY,
    name: "General Farm Overhead",
    unitType: "overhead",
    species: null,
    incomeNet: 0,
    directExpensesNet: 0,
    appliedInventoryNet: 0,
    laborMachineryNet: 0,
    totalExpensesNet: 0,
    netMarginNet: 0,
    marginPercent: null,
    plantingsCount: 0,
    allocatedHectares: 0,
    livestockGroupsCount: 0,
    headCount: 0,
    incomeCount: 0,
    expenseCount: 0,
  };

  // Pre-seed buckets from existing crops and animal species
  for (const cat of input.cropCatalog) {
    ensureCropBucket(cat.commonName);
  }
  for (const grp of input.livestockGroups) {
    ensureAnimalBucket(grp.species);
  }

  function resolveBucket(params: {
    cropPlantingId?: string | null;
    cropCatalogId?: string | null;
    livestockGroupId?: string | null;
    livestockSpecies?: string | null;
  }): EnterpriseSummary {
    if (params.cropPlantingId) {
      const planting = plantingById.get(params.cropPlantingId);
      if (planting) {
        const cat = catalogById.get(planting.cropCatalogId);
        if (cat) return ensureCropBucket(cat.commonName);
      }
    }
    if (params.cropCatalogId) {
      const cat = catalogById.get(params.cropCatalogId);
      if (cat) return ensureCropBucket(cat.commonName);
    }
    if (params.livestockGroupId) {
      const group = livestockById.get(params.livestockGroupId);
      if (group) return ensureAnimalBucket(group.species);
    }
    if (params.livestockSpecies) {
      return ensureAnimalBucket(params.livestockSpecies);
    }
    return overheadBucket;
  }

  function formatTargetLabel(
    cropPlantingId: string | null | undefined,
    livestockGroupId: string | null | undefined,
    landParcelId?: string | null | undefined
  ): string | null {
    if (cropPlantingId) {
      const p = plantingById.get(cropPlantingId);
      if (p) {
        const crop = catalogById.get(p.cropCatalogId);
        const parcel = parcelById.get(p.landParcelId);
        return `${crop?.commonName || "Crop"} (${parcel?.name || "Field"} · ${p.seasonIdentifier})`;
      }
    }
    if (livestockGroupId) {
      const l = livestockById.get(livestockGroupId);
      if (l) {
        const base = `${l.identifier} (${speciesLabels[l.species] || l.species})`;
        const parcel = landParcelId ? parcelById.get(landParcelId) : undefined;
        return parcel ? `${base} · ${parcel.name}` : base;
      }
    }
    if (landParcelId) {
      const parcel = parcelById.get(landParcelId);
      if (parcel) {
        return `${parcel.name}${parcel.code ? ` (${parcel.code})` : ""}`;
      }
    }
    return null;
  }

  const ledgerEntries: FinanceLedgerEntry[] = [];

  // 1. Income from sale_line_items (non-cancelled sales)
  for (const line of input.saleLineItems) {
    const sale = activeSales.get(line.saleId);
    if (!sale) continue;

    const amountNet = round2(
      line.lineTotalNet ?? line.quantity * line.unitPriceNet
    );
    const bucket = resolveBucket({
      cropPlantingId: line.cropPlantingId,
      cropCatalogId: line.cropCatalogId,
      livestockGroupId: line.livestockGroupId,
      livestockSpecies: line.livestockSpecies,
    });
    bucket.incomeNet = round2(bucket.incomeNet + amountNet);
    bucket.incomeCount += 1;

    ledgerEntries.push({
      id: `sale_${line.id}`,
      date: sale.saleDate,
      entryType: "income",
      category: line.sourceType,
      unitKey: bucket.unitKey,
      unitName: bucket.name,
      unitType: bucket.unitType,
      counterparty: sale.buyerName,
      description: line.description,
      linkedTarget: formatTargetLabel(
        line.cropPlantingId,
        line.livestockGroupId
      ),
      cropPlantingId: line.cropPlantingId || null,
      livestockGroupId: line.livestockGroupId || null,
      amountNet,
    });
  }

  // 2. Direct expenses from purchase_line_items (excluding inventory_stock to avoid double counting)
  for (const line of input.purchaseLineItems) {
    if (line.lineDestination === "inventory_stock") continue;
    const purchase = activePurchases.get(line.purchaseId);
    if (!purchase) continue;

    const amountNet = round2(
      line.lineTotalNet ?? line.quantity * line.unitPriceNet
    );
    const bucket = resolveBucket({
      cropPlantingId: line.cropPlantingId,
      cropCatalogId: line.cropCatalogId,
      livestockGroupId: line.livestockGroupId,
      livestockSpecies: line.livestockSpecies,
    });
    bucket.directExpensesNet = round2(bucket.directExpensesNet + amountNet);
    bucket.expenseCount += 1;

    ledgerEntries.push({
      id: `pur_${line.id}`,
      date: purchase.purchaseDate,
      entryType: "expense",
      category: line.lineDestination,
      unitKey: bucket.unitKey,
      unitName: bucket.name,
      unitType: bucket.unitType,
      counterparty: purchase.vendorName,
      description: line.description,
      linkedTarget: formatTargetLabel(
        line.cropPlantingId,
        line.livestockGroupId
      ),
      cropPlantingId: line.cropPlantingId || null,
      livestockGroupId: line.livestockGroupId || null,
      amountNet,
    });
  }

  // 3. Applied inventory expenses (field_application & animal_feed)
  for (const tx of input.inventoryTransactions) {
    if (
      tx.transactionType !== "field_application" &&
      tx.transactionType !== "animal_feed"
    ) {
      continue;
    }

    const batch = batchById.get(tx.batchId);
    const item = batch ? itemById.get(batch.itemId) : undefined;
    const qtyUsed = Math.abs(tx.quantityDelta || 0);
    const amountNet = round2(qtyUsed * (batch?.unitCost ?? 0));

    let cropPlantingId: string | null = null;
    let livestockGroupId: string | null = null;

    if (tx.transactionType === "field_application" && tx.referenceId) {
      const activity = activityById.get(tx.referenceId);
      if (activity) {
        cropPlantingId = activity.plantingId;
      }
    } else if (tx.transactionType === "animal_feed" && tx.referenceId) {
      if (livestockById.has(tx.referenceId)) {
        livestockGroupId = tx.referenceId;
      }
    }

    const bucket = resolveBucket({ cropPlantingId, livestockGroupId });
    bucket.appliedInventoryNet = round2(bucket.appliedInventoryNet + amountNet);
    bucket.expenseCount += 1;

    ledgerEntries.push({
      id: `invtx_${tx.id}`,
      date: tx.transactionAt.slice(0, 10),
      entryType: "expense",
      category:
        tx.transactionType === "field_application"
          ? "applied_crop_stock"
          : "applied_feed_stock",
      unitKey: bucket.unitKey,
      unitName: bucket.name,
      unitType: bucket.unitType,
      counterparty: "Farm Stock Store",
      description: `${item?.name || "Inventory input"} (${qtyUsed} ${item?.unitOfMeasure || "units"})`,
      linkedTarget: formatTargetLabel(cropPlantingId, livestockGroupId),
      cropPlantingId,
      livestockGroupId,
      amountNet,
    });
  }

  // 4. Labor allocation logs
  for (const log of input.laborAllocationLogs) {
    const amountNet = round2(
      log.totalLaborCost ??
        log.numberOfWorkers * log.hoursWorked * log.effectiveHourlyRate
    );
    const bucket = resolveBucket({
      cropPlantingId: log.cropPlantingId,
      cropCatalogId: log.cropCatalogId,
      livestockGroupId: log.livestockGroupId,
      livestockSpecies: log.livestockSpecies,
    });
    bucket.laborMachineryNet = round2(bucket.laborMachineryNet + amountNet);
    bucket.expenseCount += 1;

    ledgerEntries.push({
      id: `lab_${log.id}`,
      date: log.workDate,
      entryType: "expense",
      category: "labor_allocation",
      unitKey: bucket.unitKey,
      unitName: bucket.name,
      unitType: bucket.unitType,
      counterparty: "Farm Labor Crew",
      description:
        log.taskDescription ||
        `${log.numberOfWorkers} workers × ${log.hoursWorked} hrs`,
      linkedTarget: formatTargetLabel(log.cropPlantingId, log.livestockGroupId),
      cropPlantingId: log.cropPlantingId || null,
      livestockGroupId: log.livestockGroupId || null,
      amountNet,
    });
  }

  // 5. Machinery usage logs (maintenance cost)
  for (const log of input.machineryUsageLogs) {
    const machine = machineryById.get(log.machineryId);
    const rate = machine?.hourlyMaintenanceRate ?? 0;
    const amountNet = round2(log.hoursRun * rate);
    if (amountNet <= 0) continue;

    const bucket = resolveBucket({
      cropPlantingId: log.cropPlantingId,
      cropCatalogId: log.cropCatalogId,
      livestockGroupId: log.livestockGroupId,
      livestockSpecies: log.livestockSpecies,
    });
    bucket.laborMachineryNet = round2(bucket.laborMachineryNet + amountNet);
    bucket.expenseCount += 1;

    ledgerEntries.push({
      id: `mac_${log.id}`,
      date: log.loggedDate,
      entryType: "expense",
      category: "machinery_usage",
      unitKey: bucket.unitKey,
      unitName: bucket.name,
      unitType: bucket.unitType,
      counterparty: machine?.name || "Farm Machinery",
      description: `${machine?.name || "Machinery"} (${log.hoursRun} hrs)`,
      linkedTarget: formatTargetLabel(log.cropPlantingId, log.livestockGroupId),
      cropPlantingId: log.cropPlantingId || null,
      livestockGroupId: log.livestockGroupId || null,
      amountNet,
    });
  }

  // 6. General farm expenses (casual labor, land clearing, contractor jobs, overhead)
  for (const exp of input.farmExpenses ?? []) {
    if (exp.status === "cancelled") continue;
    const amountNet = round2(exp.amountNet || 0);
    if (amountNet <= 0) continue;

    const bucket = resolveBucket({
      cropPlantingId: exp.cropPlantingId,
      cropCatalogId: exp.cropCatalogId,
      livestockGroupId: exp.livestockGroupId,
      livestockSpecies: exp.livestockSpecies,
    });
    if (
      exp.category === "seasonal_labor" ||
      exp.category === "permanent_labor"
    ) {
      bucket.laborMachineryNet = round2(bucket.laborMachineryNet + amountNet);
    } else {
      bucket.directExpensesNet = round2(bucket.directExpensesNet + amountNet);
    }
    bucket.expenseCount += 1;

    ledgerEntries.push({
      id: `exp_${exp.id}`,
      date: exp.expenseDate,
      entryType: "expense",
      category: exp.category,
      unitKey: bucket.unitKey,
      unitName: bucket.name,
      unitType: bucket.unitType,
      counterparty: exp.payeeName,
      description: exp.description,
      linkedTarget: formatTargetLabel(
        exp.cropPlantingId,
        exp.livestockGroupId,
        exp.landParcelId
      ),
      cropPlantingId: exp.cropPlantingId || null,
      livestockGroupId: exp.livestockGroupId || null,
      amountNet,
    });
  }

  const finalize = (b: EnterpriseSummary): EnterpriseSummary => {
    const totalExpensesNet = round2(
      b.directExpensesNet + b.appliedInventoryNet + b.laborMachineryNet
    );
    const netMarginNet = round2(b.incomeNet - totalExpensesNet);
    const marginPercent =
      b.incomeNet > 0 ? round2((netMarginNet / b.incomeNet) * 100) : null;
    return {
      ...b,
      totalExpensesNet,
      netMarginNet,
      marginPercent,
    };
  };

  const allEnterpriseSummaries = Array.from(buckets.values()).map(finalize);
  const cropSummaries = allEnterpriseSummaries
    .filter((u) => u.unitType === "crop")
    .sort((a, b) => a.name.localeCompare(b.name));
  const animalSummaries = allEnterpriseSummaries
    .filter((u) => u.unitType === "animal")
    .sort((a, b) => a.name.localeCompare(b.name));
  const finalizedOverhead = finalize(overheadBucket);

  const allUnitOptions = [
    ...cropSummaries.map((u) => ({
      key: u.unitKey,
      name: u.name,
      unitType: u.unitType,
    })),
    ...animalSummaries.map((u) => ({
      key: u.unitKey,
      name: u.name,
      unitType: u.unitType,
    })),
    {
      key: finalizedOverhead.unitKey,
      name: finalizedOverhead.name,
      unitType: finalizedOverhead.unitType,
    },
  ];

  const totalIncomeNet = round2(
    allEnterpriseSummaries.reduce((acc, u) => acc + u.incomeNet, 0) +
      finalizedOverhead.incomeNet
  );
  const enterpriseExpensesNet = round2(
    allEnterpriseSummaries.reduce((acc, u) => acc + u.totalExpensesNet, 0)
  );
  const overheadExpensesNet = finalizedOverhead.totalExpensesNet;
  const totalExpensesNet = round2(enterpriseExpensesNet + overheadExpensesNet);
  const netProfitNet = round2(totalIncomeNet - totalExpensesNet);
  const stockOnHandValue = round2(
    input.inventoryBatches.reduce(
      (acc, b) => acc + (b.quantityOnHand || 0) * (b.unitCost || 0),
      0
    )
  );

  ledgerEntries.sort((a, b) => b.date.localeCompare(a.date));

  return {
    cropSummaries,
    animalSummaries,
    overheadSummary: finalizedOverhead,
    allUnitOptions,
    farmTotals: {
      totalIncomeNet,
      enterpriseExpensesNet,
      overheadExpensesNet,
      totalExpensesNet,
      netProfitNet,
      stockOnHandValue,
    },
    ledgerEntries,
  };
}
