import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { eq, desc } from "drizzle-orm";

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
  ]);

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
  cacheTag(`farm-${farmId}`, `farm-${farmId}-crops`);

  await ensureSeeded();

  const [catalog, plantings, activities, chemApps, parcels, workers, users, batches, items] =
    await Promise.all([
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
    ]);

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

    return {
      ...p,
      crop,
      parcel,
      activities: plantingActivities,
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
  cacheTag(`farm-${farmId}`, `farm-${farmId}-livestock`);

  await ensureSeeded();

  const [groups, movements, treatments, weights, parcels, workers, users, batches, items] =
    await Promise.all([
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
    ]);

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

export async function getCachedStorageAndPurchases(farmId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`farm-${farmId}`, `farm-${farmId}-storage`);

  await ensureSeeded();

  const [
    purchases,
    lineItems,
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
    db.select().from(schema.purchaseLineItems),
    db.select().from(schema.chartOfAccounts).where(eq(schema.chartOfAccounts.farmId, farmId)),
    db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.farmId, farmId)),
    db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.farmId, farmId)),
    db.select().from(schema.cropPlantings).where(eq(schema.cropPlantings.farmId, farmId)),
    db.select().from(schema.cropCatalog).where(eq(schema.cropCatalog.farmId, farmId)),
    db.select().from(schema.landParcels).where(eq(schema.landParcels.farmId, farmId)),
    db.select().from(schema.livestockGroups).where(eq(schema.livestockGroups.farmId, farmId)),
  ]);

  return {
    purchases: purchases.map((p) => ({
      ...p,
      lines: lineItems.filter((l) => l.purchaseId === p.id),
    })),
    accounts,
    items,
    batches: batches.map((b) => ({
      ...b,
      item: items.find((i) => i.id === b.itemId),
    })),
    cropPlantings: plantings.map((p) => {
      const crop = crops.find((c) => c.id === p.cropCatalogId);
      const parcel = parcels.find((prc) => prc.id === p.landParcelId);
      return {
        id: p.id,
        label: `${crop?.commonName || "Crop"} (${parcel?.name || "Field"} - ${p.seasonIdentifier})`,
      };
    }),
    livestockGroups: livestock.map((g) => ({
      id: g.id,
      label: `${g.identifier} (${g.species}, ${g.currentHeadCount} head)`,
    })),
  };
}

