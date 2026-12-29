"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { db, schema } from "@/db";
import { eq, and, inArray } from "drizzle-orm";
import { auth } from "./auth";
import {
  ACTIVE_FARM_COOKIE,
  ACTIVE_USER_COOKIE,
  getActiveTenantContext,
  isDemoEnabled,
  requireAuthorizedFarmContext,
} from "./tenant-context";
import { uploadFarmObject, confirmR2Upload, deleteFarmObjectByUrl } from "./r2";
import { MAX_SERVER_UPLOAD_BYTES, formatBytes } from "./document-upload";
import { getRolePermissions, hasPermission } from "./permissions";
import { getAppUrl, sendFarmInvitationEmail } from "./email";
import {
  CROP_ACTIVITY_TYPES,
  EXPENSE_CATEGORIES,
  LIVESTOCK_SPECIES,
  PURCHASE_STOCK_CATEGORIES,
  SUPPLIER_CATEGORIES,
  plainLabel,
  roleLabels,
  type CropActivityType,
  type ExpenseCategory,
  type LivestockSpecies,
  type PurchaseStockCategory,
  type SupplierCategory,
} from "./labels";
import {
  computePurchaseAllocation,
  computePurchaseLineAmounts,
  doesLineExceedRemainingPurchaseValue,
} from "./purchase-allocation";
import { formatCurrency } from "./utils";

function readRequestedFarmId(formData: FormData): string | undefined {
  const raw = String(formData.get("farmId") || "").trim();
  return raw || undefined;
}

function invalidateFarmCache(farmId: string) {
  updateTag(`farm-${farmId}`);
  updateTag(`farm-${farmId}-overview`);
  updateTag(`farm-${farmId}-parcels`);
  updateTag(`farm-${farmId}-crops`);
  updateTag(`farm-${farmId}-livestock`);
  updateTag(`farm-${farmId}-identity`);
  updateTag(`farm-${farmId}-suppliers`);
  updateTag(`farm-${farmId}-storage`);
  updateTag(`farm-${farmId}-finances`);
}

// ============================================================================
// 1. MULTI-TENANT FARM & OPERATOR CONTEXT SWITCHING
// ============================================================================

export async function switchActiveFarmAction(farmId: string) {
  const { allFarms } = await getActiveTenantContext();
  const isAllowed = allFarms.some((f) => f.id === farmId);
  if (!isAllowed) {
    throw new Error("Unauthorized: You do not have access to this farm property.");
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_FARM_COOKIE, farmId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  revalidatePath("/", "layout");
  return farmId;
}

export async function createNewFarmOrganizationAction(formData: FormData) {
  const { user } = await getActiveTenantContext();
  const name = String(formData.get("name") || "").trim();
  const legalEntityName = String(formData.get("legalEntityName") || "").trim();
  const currency = String(formData.get("currency") || "ZAR").trim();
  const timezone = String(formData.get("timezone") || "Africa/Johannesburg").trim();

  if (!name) return null;

  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
    "-" +
    Math.floor(100 + Math.random() * 900);

  const farmId = `farm_${Date.now()}`;

  await db.insert(schema.organization).values({
    id: farmId,
    name,
    slug,
    currency,
    timezone,
    legalEntityName: legalEntityName || name,
    metadata: JSON.stringify({ createdVia: "FarmOS Multi-Tenant Console" }),
  });

  await db.insert(schema.member).values({
    id: `mem_${Date.now()}`,
    organizationId: farmId,
    userId: user.id,
    role: "owner",
    permissions: JSON.stringify(getRolePermissions("owner")),
  });

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_FARM_COOKIE, farmId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  invalidateFarmCache(farmId);
  revalidatePath("/", "layout");
  return farmId;
}

export async function updateFarmDetailsAction(formData: FormData) {
  const { farm, memberRole } = await getActiveTenantContext();

  if (memberRole !== "owner" && memberRole !== "admin") {
    return {
      status: "error",
      message:
        "Unauthorized: Only farm owners and administrators can edit property settings.",
    };
  }

  const farmId = String(formData.get("farmId") || farm.id).trim();
  const name = String(formData.get("name") || "").trim();
  const legalEntityName = String(formData.get("legalEntityName") || "").trim();
  const currency = String(formData.get("currency") || "ZAR").trim().toUpperCase();
  const timezone = String(formData.get("timezone") || "Africa/Johannesburg").trim();

  // Location and land attributes
  const province = String(formData.get("province") || "").trim();
  const nearestTown = String(formData.get("nearestTown") || "").trim();
  const totalTitleDeedHa = String(formData.get("totalTitleDeedHa") || "").trim();
  const rainSeason = String(formData.get("rainSeason") || "").trim();
  const vatNumber = String(formData.get("vatNumber") || "").trim();

  if (!name) {
    return {
      status: "error",
      message: "Farm trading name is required.",
    };
  }

  if (!currency) {
    return {
      status: "error",
      message: "Base currency is required.",
    };
  }

  // Fetch current farm to preserve any other metadata
  const currentFarms = await db
    .select()
    .from(schema.organization)
    .where(eq(schema.organization.id, farmId));

  const currentOrg = currentFarms[0];
  if (!currentOrg) {
    return {
      status: "error",
      message: "Farm property not found.",
    };
  }

  let prevMeta: Record<string, unknown> = {};
  try {
    prevMeta = JSON.parse(currentOrg.metadata || "{}");
  } catch {
    prevMeta = {};
  }

  const updatedMeta: Record<string, unknown> = {
    ...prevMeta,
    province: province || undefined,
    nearestTown: nearestTown || undefined,
    totalTitleDeedHa: totalTitleDeedHa ? parseFloat(totalTitleDeedHa) : undefined,
    rainSeason: rainSeason || undefined,
    vatNumber: vatNumber || undefined,
  };

  await db
    .update(schema.organization)
    .set({
      name,
      legalEntityName: legalEntityName || name,
      currency,
      timezone,
      metadata: JSON.stringify(updatedMeta),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.organization.id, farmId));

  invalidateFarmCache(farmId);
  revalidatePath("/", "layout");
  revalidatePath(`/dashboard/${farmId}`);

  return {
    status: "success",
    message: "Farm details and currency updated successfully.",
  };
}

export async function registerInitialFarmAction(farmName?: string, phone?: string) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session?.user?.id) return null;

  const userId = session.user.id;
  const finalFarmName =
    (farmName && farmName.trim()) ||
    `${session.user.name || "Operator"}'s Farm`;
  const farmId = `farm_${Date.now()}`;
  const slug =
    finalFarmName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
    "-" +
    Math.floor(100 + Math.random() * 900);

  await db.insert(schema.organization).values({
    id: farmId,
    name: finalFarmName,
    slug,
    currency: "ZAR",
    timezone: "Africa/Johannesburg",
    legalEntityName: finalFarmName,
    metadata: JSON.stringify({ createdVia: "Enterprise Registration" }),
  });

  await db.insert(schema.member).values({
    id: `mem_${Date.now()}`,
    organizationId: farmId,
    userId: userId,
    role: "owner",
    permissions: JSON.stringify(getRolePermissions("owner")),
  });

  if (phone && phone.trim()) {
    await db
      .update(schema.user)
      .set({ phoneNumber: phone.trim() })
      .where(eq(schema.user.id, userId));
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_FARM_COOKIE, farmId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  cookieStore.set(ACTIVE_USER_COOKIE, userId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  invalidateFarmCache(farmId);
  revalidatePath("/", "layout");
  return farmId;
}

export async function inviteSystemUserAction(formData: FormData) {
  const { farm, user } = await getActiveTenantContext();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const role = String(formData.get("role") || "member").trim();

  if (!email || !email.includes("@")) {
    return {
      status: "error",
      message: "Please enter a valid email address.",
    };
  }

  // Check if user is already a member of this farm
  const existingUser = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.email, email));

  if (existingUser[0]) {
    const existingMember = await db
      .select()
      .from(schema.member)
      .where(
        and(
          eq(schema.member.organizationId, farm.id),
          eq(schema.member.userId, existingUser[0].id)
        )
      );
    if (existingMember.length > 0) {
      return {
        status: "error",
        message: `${email} is already an active team member of ${farm.name}.`,
      };
    }
  }

  // Check if an invitation is already pending
  const existingInvite = await db
    .select()
    .from(schema.invitation)
    .where(
      and(
        eq(schema.invitation.organizationId, farm.id),
        eq(schema.invitation.email, email),
        eq(schema.invitation.status, "pending")
      )
    );

  const inviteId =
    existingInvite[0]?.id ||
    `inv_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  if (existingInvite[0]) {
    await db
      .update(schema.invitation)
      .set({
        role,
        expiresAt,
        inviterId: user.id,
      })
      .where(eq(schema.invitation.id, existingInvite[0].id));
  } else {
    await db.insert(schema.invitation).values({
      id: inviteId,
      organizationId: farm.id,
      email,
      role,
      status: "pending",
      expiresAt,
      inviterId: user.id,
    });
  }

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/identity`);
  revalidatePath("/identity");
  revalidatePath("/");

  const inviteUrl = `${getAppUrl()}/invite/${inviteId}`;
  const emailResult = await sendFarmInvitationEmail({
    to: email,
    farmName: farm.name,
    inviterName: user.name || user.email || "A teammate",
    inviterEmail: user.email,
    roleLabel: plainLabel(roleLabels, role),
    inviteUrl,
    expiresAt,
  });

  const emailSent = emailResult.ok && emailResult.provider === "resend";

  return {
    status: "success" as const,
    message: emailSent
      ? `Invitation emailed to ${email}.`
      : `Invitation created for ${email}.`,
    inviteId,
    emailSent,
    emailProvider: emailResult.provider,
    emailWarning: emailResult.ok ? undefined : emailResult.error,
  };
}

export async function resendInvitationEmailAction(invitationId: string) {
  const { farm, user } = await getActiveTenantContext();

  const [invite] = await db
    .select()
    .from(schema.invitation)
    .where(
      and(
        eq(schema.invitation.id, invitationId),
        eq(schema.invitation.organizationId, farm.id),
        eq(schema.invitation.status, "pending")
      )
    );

  if (!invite) {
    return {
      status: "error" as const,
      message: "Pending invitation not found for this farm.",
    };
  }

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await db
    .update(schema.invitation)
    .set({
      expiresAt,
      inviterId: user.id,
    })
    .where(eq(schema.invitation.id, invite.id));

  const inviteUrl = `${getAppUrl()}/invite/${invite.id}`;
  const emailResult = await sendFarmInvitationEmail({
    to: invite.email,
    farmName: farm.name,
    inviterName: user.name || user.email || "A teammate",
    inviterEmail: user.email,
    roleLabel: plainLabel(roleLabels, invite.role),
    inviteUrl,
    expiresAt,
  });

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/identity`);
  revalidatePath("/identity");
  revalidatePath("/");

  if (!emailResult.ok) {
    return {
      status: "error" as const,
      message: emailResult.error,
      emailProvider: emailResult.provider,
    };
  }

  return {
    status: "success" as const,
    message:
      emailResult.provider === "resend"
        ? `Invitation email resent to ${invite.email}.`
        : `Invitation email logged locally for ${invite.email}.`,
    emailProvider: emailResult.provider,
  };
}

export async function cancelInvitationAction(invitationId: string) {
  const { farm } = await getActiveTenantContext();
  await db
    .update(schema.invitation)
    .set({ status: "canceled" })
    .where(
      and(
        eq(schema.invitation.id, invitationId),
        eq(schema.invitation.organizationId, farm.id)
      )
    );

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/identity`);
  revalidatePath("/identity");
  revalidatePath("/");
}

export async function acceptInvitationAction(invitationId: string) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  let userId = session?.user?.id;

  if (!userId && isDemoEnabled()) {
    const cookieStore = await cookies();
    userId = cookieStore.get(ACTIVE_USER_COOKIE)?.value || "usr_owner_pieter";
  }

  if (!userId) {
    return {
      status: "error",
      message: "You must be signed in to accept this farm invitation.",
    };
  }

  const [invite] = await db
    .select()
    .from(schema.invitation)
    .where(eq(schema.invitation.id, invitationId));

  if (!invite || invite.status !== "pending") {
    return {
      status: "error",
      message: "This invitation is invalid, has expired, or was already accepted.",
    };
  }

  if (new Date(invite.expiresAt).getTime() < Date.now()) {
    return {
      status: "error",
      message: "This invitation link has expired. Please request a new invite from the farm owner.",
    };
  }

  // Check if already a member
  const existingMember = await db
    .select()
    .from(schema.member)
    .where(
      and(
        eq(schema.member.organizationId, invite.organizationId),
        eq(schema.member.userId, userId)
      )
    );

  if (existingMember.length === 0) {
    const permissions = getRolePermissions(invite.role);
    await db.insert(schema.member).values({
      id: `mem_${Date.now()}`,
      organizationId: invite.organizationId,
      userId,
      role: invite.role,
      permissions: JSON.stringify(permissions),
    });
  }

  // Mark invitation accepted
  await db
    .update(schema.invitation)
    .set({ status: "accepted" })
    .where(eq(schema.invitation.id, invitationId));

  // Switch active farm cookie
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_FARM_COOKIE, invite.organizationId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  invalidateFarmCache(invite.organizationId);
  revalidatePath("/", "layout");

  return {
    status: "success",
    message: "Welcome to the farm team!",
    farmId: invite.organizationId,
  };
}

// ============================================================================
// 2. PHYSICAL FARM WORKERS (DECOUPLED FROM BETTER AUTH LOGINS)
// ============================================================================

export async function createFarmWorkerAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();

  const firstName = String(formData.get("firstName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const employeeCode = String(formData.get("employeeCode") || "").trim();
  const workerType = String(
    formData.get("workerType") || "permanent_laborer"
  ) as
    | "permanent_laborer"
    | "seasonal_worker"
    | "external_contractor"
    | "attending_vet";
  const organizationName = String(formData.get("organizationName") || "").trim();

  if (!firstName) return;

  await db.insert(schema.farmWorkers).values({
    id: `wrk_${Date.now()}`,
    farmId: farm.id,
    firstName,
    lastName: lastName || null,
    employeeCode: employeeCode || `EMP-${Math.floor(100 + Math.random() * 900)}`,
    workerType,
    organizationName: organizationName || null,
    isActive: true,
  });

  invalidateFarmCache(farm.id);
  revalidatePath("/identity");
  revalidatePath("/");
}

export async function toggleFarmWorkerStatusAction(
  workerId: string,
  nextStatus: boolean
) {
  const { farm } = await getActiveTenantContext();
  await db
    .update(schema.farmWorkers)
    .set({ isActive: nextStatus })
    .where(eq(schema.farmWorkers.id, workerId));

  invalidateFarmCache(farm.id);
  revalidatePath("/identity");
}

// ============================================================================
// 3. SPATIAL & LAND INFRASTRUCTURE (LAND PARCELS)
// ============================================================================

export async function createLandParcelAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();

  const name = String(formData.get("name") || "").trim();
  const code = String(formData.get("code") || "").trim();
  const type = String(formData.get("type") || "arable_field") as
    | "arable_field"
    | "greenhouse"
    | "orchard"
    | "pasture_camp"
    | "barn_shed"
    | "kraal"
    | "feedlot_pen";
  const areaHectares = parseFloat(String(formData.get("areaHectares") || "0"));
  const parentParcelId = String(formData.get("parentParcelId") || "").trim();
  const soilOrNotes = String(formData.get("soilOrNotes") || "").trim();
  const boundaryGeojson = String(formData.get("boundaryGeojson") || "").trim();

  if (!name) return;

  await db.insert(schema.landParcels).values({
    id: `prc_${Date.now()}`,
    farmId: farm.id,
    parentParcelId:
      parentParcelId && parentParcelId !== "none" ? parentParcelId : null,
    name,
    code: code || `PRC-${Math.floor(10 + Math.random() * 90)}`,
    type,
    areaHectares: Number.isNaN(areaHectares) ? 0 : areaHectares,
    boundaryGeojson: boundaryGeojson || null,
    isActive: true,
    metadata: JSON.stringify({
      notes: soilOrNotes || "Standard operational parcel",
    }),
  });

  invalidateFarmCache(farm.id);
  revalidatePath("/parcels");
  revalidatePath("/");
}

export async function updateLandParcelAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();

  const parcelId = String(formData.get("parcelId") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const code = String(formData.get("code") || "").trim();
  const type = String(formData.get("type") || "arable_field") as
    | "arable_field"
    | "greenhouse"
    | "orchard"
    | "pasture_camp"
    | "barn_shed"
    | "kraal"
    | "feedlot_pen";
  const areaHectares = parseFloat(String(formData.get("areaHectares") || "0"));
  const parentParcelId = String(formData.get("parentParcelId") || "").trim();
  const soilOrNotes = String(formData.get("soilOrNotes") || "").trim();
  const boundaryGeojson = String(formData.get("boundaryGeojson") || "").trim();

  if (!parcelId || !name || Number.isNaN(areaHectares) || areaHectares <= 0) {
    throw new Error("Invalid parcel parameters.");
  }

  const existing = await db
    .select()
    .from(schema.landParcels)
    .where(
      and(
        eq(schema.landParcels.id, parcelId),
        eq(schema.landParcels.farmId, farm.id)
      )
    )
    .limit(1);

  if (existing.length === 0) {
    throw new Error("Land parcel not found.");
  }

  let currentMeta: Record<string, any> = {};
  try {
    currentMeta = JSON.parse(existing[0].metadata || "{}");
  } catch {
    currentMeta = {};
  }
  if (soilOrNotes) {
    currentMeta.notes = soilOrNotes;
  }

  await db
    .update(schema.landParcels)
    .set({
      name,
      code: code || existing[0].code,
      type,
      areaHectares,
      parentParcelId:
        parentParcelId && parentParcelId !== "none" && parentParcelId !== parcelId
          ? parentParcelId
          : null,
      boundaryGeojson: boundaryGeojson || null,
      metadata: JSON.stringify(currentMeta),
    })
    .where(
      and(
        eq(schema.landParcels.id, parcelId),
        eq(schema.landParcels.farmId, farm.id)
      )
    );

  invalidateFarmCache(farm.id);
  revalidatePath("/parcels");
  revalidatePath("/crops");
  revalidatePath("/livestock");
  revalidatePath("/");
}

export async function deleteLandParcelAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();
  const parcelId = String(formData.get("parcelId") || "").trim();
  if (!parcelId) return;

  const parcel = await db
    .select()
    .from(schema.landParcels)
    .where(
      and(
        eq(schema.landParcels.id, parcelId),
        eq(schema.landParcels.farmId, farm.id)
      )
    )
    .limit(1);

  if (parcel.length === 0) return;

  await db
    .delete(schema.landParcels)
    .where(
      and(
        eq(schema.landParcels.id, parcelId),
        eq(schema.landParcels.farmId, farm.id)
      )
    );

  invalidateFarmCache(farm.id);
  revalidatePath("/parcels");
  revalidatePath("/crops");
  revalidatePath("/livestock");
  revalidatePath("/");
}

// ============================================================================
// 4. CROPS & PLANTING LIFECYCLE
// ============================================================================

export async function createCropCatalogAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();

  const commonName = String(formData.get("commonName") || "").trim();
  const botanicalName = String(formData.get("botanicalName") || "").trim();
  const variety = String(formData.get("variety") || "").trim();
  const typicalDaysToMaturity = parseInt(
    String(formData.get("typicalDaysToMaturity") || "120"),
    10
  );

  if (!commonName || !variety) return;

  await db.insert(schema.cropCatalog).values({
    id: `crp_${Date.now()}`,
    farmId: farm.id,
    commonName,
    botanicalName: botanicalName || null,
    variety,
    typicalDaysToMaturity: Number.isNaN(typicalDaysToMaturity)
      ? 120
      : typicalDaysToMaturity,
  });

  invalidateFarmCache(farm.id);
  revalidatePath("/crops");
  revalidatePath(`/dashboard/${farm.id}/finances`);
}

export async function createCropPlantingAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();

  const landParcelId = String(formData.get("landParcelId") || "").trim();
  const cropCatalogId = String(formData.get("cropCatalogId") || "").trim();
  const seasonIdentifier = String(
    formData.get("seasonIdentifier") || "2026/2027 Summer"
  ).trim();
  const status = String(formData.get("status") || "planned") as
    | "planned"
    | "in_ground"
    | "harvesting"
    | "terminated"
    | "destroyed";
  const plantingDate = String(formData.get("plantingDate") || "").trim();
  const expectedHarvestDate = String(
    formData.get("expectedHarvestDate") || ""
  ).trim();
  const allocatedHectares = parseFloat(
    String(formData.get("allocatedHectares") || "0")
  );
  const targetYieldTons = parseFloat(
    String(formData.get("targetYieldTons") || "0")
  );

  if (!landParcelId || !cropCatalogId || allocatedHectares <= 0) {
    throw new Error("Missing required planting fields or invalid hectares.");
  }

  const [parcel] = await db
    .select()
    .from(schema.landParcels)
    .where(
      and(
        eq(schema.landParcels.id, landParcelId),
        eq(schema.landParcels.farmId, farm.id)
      )
    );

  if (!parcel) {
    throw new Error("Target land parcel was not found.");
  }

  if (allocatedHectares > parcel.areaHectares) {
    throw new Error(
      `Allocated hectares (${allocatedHectares} ha) exceeds parcel capacity (${parcel.areaHectares} ha).`
    );
  }

  await db.insert(schema.cropPlantings).values({
    id: `plt_${Date.now()}`,
    farmId: farm.id,
    landParcelId,
    cropCatalogId,
    seasonIdentifier,
    status,
    plantingDate: plantingDate || null,
    expectedHarvestDate: expectedHarvestDate || null,
    allocatedHectares,
    targetYieldTons: Number.isNaN(targetYieldTons) ? null : targetYieldTons,
  });

  invalidateFarmCache(farm.id);
  revalidatePath("/crops");
  revalidatePath("/parcels");
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/");
}

export async function updatePlantingStatusAction(
  plantingId: string,
  status: "planned" | "in_ground" | "harvesting" | "terminated" | "destroyed"
) {
  const { farm } = await getActiveTenantContext();

  await db
    .update(schema.cropPlantings)
    .set({
      status,
      actualTerminationDate:
        status === "terminated" || status === "destroyed"
          ? new Date().toISOString().slice(0, 10)
          : null,
    })
    .where(eq(schema.cropPlantings.id, plantingId));

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/crops/${plantingId}`);
  revalidatePath("/crops");
  revalidatePath("/");
}

export async function logCropActivityAction(formData: FormData) {
  const { farm, user } = await getActiveTenantContext();

  const plantingId = String(formData.get("plantingId") || "").trim();
  const rawActivityType = String(formData.get("activityType") || "scouting").trim();
  const activityType: CropActivityType = (
    CROP_ACTIVITY_TYPES as readonly string[]
  ).includes(rawActivityType)
    ? (rawActivityType as CropActivityType)
    : "scouting";
  const supervisorWorkerId = String(
    formData.get("supervisorWorkerId") || ""
  ).trim();
  const weatherConditions = String(
    formData.get("weatherConditions") || ""
  ).trim();
  let notes = String(formData.get("notes") || "").trim();

  if (!plantingId) return;

  const activityId = `act_${Date.now()}`;
  const nowIso = new Date().toISOString();

  // Retrieve planting and parcel details for area and crop metadata
  const plantingRows = await db
    .select()
    .from(schema.cropPlantings)
    .where(eq(schema.cropPlantings.id, plantingId))
    .limit(1);

  let parcelAreaHectares = 0;
  if (plantingRows.length > 0) {
    const parcelRows = await db
      .select()
      .from(schema.landParcels)
      .where(eq(schema.landParcels.id, plantingRows[0].landParcelId))
      .limit(1);
    if (parcelRows.length > 0) {
      parcelAreaHectares = parcelRows[0].areaHectares || 0;
    }
  }

  // Inventory Batch deduction calculation
  const inventoryBatchId = String(formData.get("inventoryBatchId") || "").trim();
  const applicationRatePerHa = parseFloat(
    String(formData.get("applicationRatePerHa") || "0")
  );
  let appliedQuantity = parseFloat(
    String(formData.get("appliedQuantity") || "0")
  );

  if (
    (Number.isNaN(appliedQuantity) || appliedQuantity <= 0) &&
    !Number.isNaN(applicationRatePerHa) &&
    applicationRatePerHa > 0 &&
    parcelAreaHectares > 0
  ) {
    appliedQuantity = Number(
      (applicationRatePerHa * parcelAreaHectares).toFixed(2)
    );
  }

  // Deduct inventory batch if selected
  if (
    inventoryBatchId &&
    inventoryBatchId !== "none" &&
    !Number.isNaN(appliedQuantity) &&
    appliedQuantity > 0
  ) {
    const batchRows = await db
      .select()
      .from(schema.inventoryBatches)
      .where(eq(schema.inventoryBatches.id, inventoryBatchId))
      .limit(1);

    if (batchRows.length > 0) {
      const currentQty = batchRows[0].quantityOnHand || 0;
      const newQty = Math.max(0, currentQty - appliedQuantity);

      await db
        .update(schema.inventoryBatches)
        .set({ quantityOnHand: newQty })
        .where(eq(schema.inventoryBatches.id, inventoryBatchId));

      await db.insert(schema.inventoryTransactions).values({
        id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        farmId: farm.id,
        batchId: inventoryBatchId,
        quantityDelta: -appliedQuantity,
        transactionType: "field_application",
        referenceId: activityId,
        createdBy: user.id,
      });

      // Find item name to enrich notes
      const itemRows = await db
        .select()
        .from(schema.inventoryItems)
        .where(eq(schema.inventoryItems.id, batchRows[0].itemId))
        .limit(1);
      const itemName = itemRows[0]?.name || "Input";
      const uom = itemRows[0]?.unitOfMeasure || "units";
      const deductionNote = `Used ${appliedQuantity} ${uom} of ${itemName} (batch ${batchRows[0].batchNumber || "not set"})`;
      notes = notes ? `${notes} • ${deductionNote}` : deductionNote;
    }
  }

  await db.insert(schema.cropActivities).values({
    id: activityId,
    farmId: farm.id,
    plantingId,
    activityType,
    executedByUserId: user.id,
    supervisorWorkerId:
      supervisorWorkerId && supervisorWorkerId !== "none"
        ? supervisorWorkerId
        : null,
    startedAt: nowIso,
    completedAt: nowIso,
    weatherConditions: weatherConditions || null,
    notes: notes || null,
  });

  // If chemical_spray, record chemical compliance
  if (
    activityType === "chemical_spray" &&
    inventoryBatchId &&
    inventoryBatchId !== "none"
  ) {
    const targetPestDisease = String(
      formData.get("targetPestDisease") || ""
    ).trim();
    const activeIngredient = String(
      formData.get("activeIngredient") || ""
    ).trim();
    const waterVolumePerHa = parseFloat(
      String(formData.get("waterVolumePerHa") || "150")
    );
    const phiDays = parseInt(String(formData.get("phiDays") || "14"), 10);

    await db.insert(schema.chemicalApplications).values({
      id: `chem_${Date.now()}`,
      cropActivityId: activityId,
      inventoryBatchId,
      targetPestDisease: targetPestDisease || "General Weed / Pest Control",
      activeIngredient: activeIngredient || "Registered Active",
      applicationRatePerHa:
        Number.isNaN(applicationRatePerHa) || applicationRatePerHa <= 0
          ? 1.5
          : applicationRatePerHa,
      waterVolumePerHa: Number.isNaN(waterVolumePerHa) ? 150 : waterVolumePerHa,
      phiDays: Number.isNaN(phiDays) ? 14 : phiDays,
    });
  }

  // If seeding or transplanting, advance planned planting to in_ground
  if (
    (activityType === "seeding" || activityType === "transplanting") &&
    plantingRows.length > 0
  ) {
    if (plantingRows[0].status === "planned") {
      await db
        .update(schema.cropPlantings)
        .set({
          status: "in_ground",
          plantingDate: nowIso.slice(0, 10),
        })
        .where(eq(schema.cropPlantings.id, plantingId));
    }
  }

  // If harvest, log production yield and advance planting status
  if (activityType === "harvest" && plantingRows.length > 0) {
    const harvestQuantity = parseFloat(
      String(formData.get("harvestQuantity") || "0")
    );
    const harvestCommodity = String(
      formData.get("harvestCommodity") || ""
    ).trim();
    const harvestQualityGrade = String(
      formData.get("harvestQualityGrade") || ""
    ).trim();

    if (!Number.isNaN(harvestQuantity) && harvestQuantity > 0) {
      await db.insert(schema.productionYields).values({
        id: `yld_${Date.now()}`,
        farmId: farm.id,
        sourceType: "crop_planting",
        cropPlantingId: plantingId,
        commodityName: harvestCommodity || "Harvested Crop",
        quantity: harvestQuantity,
        unitOfMeasure: "ton",
        qualityGrade: harvestQualityGrade || "Grade 1",
        recordedBy: user.id,
      });

      if (plantingRows[0].status === "in_ground") {
        await db
          .update(schema.cropPlantings)
          .set({ status: "harvesting" })
          .where(eq(schema.cropPlantings.id, plantingId));
      }
    }
  }

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/crops/${plantingId}`);
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath(`/dashboard/${farm.id}/storage`);
  revalidatePath("/crops");
  revalidatePath("/storage");
  revalidatePath("/");
}

// ============================================================================
// 5. LIVESTOCK SYSTEM (INDIVIDUALS & COHORTS)
// ============================================================================

export async function createLivestockGroupAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();

  const trackingMode = String(
    formData.get("trackingMode") || "individual"
  ) as "individual" | "cohort_batch";
  const species = String(formData.get("species") || "cattle") as LivestockSpecies;
  const breed = String(formData.get("breed") || "").trim();
  const identifier = String(formData.get("identifier") || "").trim();
  const rfidTag = String(formData.get("rfidTag") || "").trim();
  const sex = String(formData.get("sex") || "female") as
    | "male"
    | "female"
    | "castrated_male"
    | "mixed_flock";
  const birthDate = String(formData.get("birthDate") || "").trim();
  const currentParcelId = String(formData.get("currentParcelId") || "").trim();
  const sireId = String(formData.get("sireId") || "").trim();
  const damId = String(formData.get("damId") || "").trim();
  const headCountRaw = parseInt(String(formData.get("headCount") || "1"), 10);
  const headCount =
    trackingMode === "individual"
      ? 1
      : Number.isNaN(headCountRaw) || headCountRaw < 1
      ? 1
      : headCountRaw;

  if (!identifier) return;

  await db.insert(schema.livestockGroups).values({
    id: `lvs_${Date.now()}`,
    farmId: farm.id,
    trackingMode,
    species,
    breed: breed || null,
    identifier,
    rfidTag: rfidTag || null,
    sex,
    birthDate: birthDate || null,
    sireId: sireId && sireId !== "none" ? sireId : null,
    damId: damId && damId !== "none" ? damId : null,
    currentParcelId:
      currentParcelId && currentParcelId !== "none" ? currentParcelId : null,
    initialHeadCount: headCount,
    currentHeadCount: headCount,
    status: "active",
  });

  invalidateFarmCache(farm.id);
  revalidatePath("/livestock");
  revalidatePath("/parcels");
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/");
}

export async function logLivestockMovementAction(formData: FormData) {
  const { farm, user } = await getActiveTenantContext();

  const livestockGroupId = String(formData.get("livestockGroupId") || "").trim();
  const toParcelId = String(formData.get("toParcelId") || "").trim();
  const movementReason = String(formData.get("movementReason") || "").trim();

  if (!livestockGroupId || !toParcelId) return;

  const existing = await db
    .select()
    .from(schema.livestockGroups)
    .where(eq(schema.livestockGroups.id, livestockGroupId));
  const group = existing[0];
  if (!group) return;

  await db.insert(schema.livestockMovements).values({
    id: `mov_${Date.now()}`,
    farmId: farm.id,
    livestockGroupId,
    fromParcelId: group.currentParcelId,
    toParcelId,
    movedByUserId: user.id,
    headCount: group.currentHeadCount,
    movementReason: movementReason || "Rotational grazing / camp transfer",
  });

  await db
    .update(schema.livestockGroups)
    .set({ currentParcelId: toParcelId })
    .where(eq(schema.livestockGroups.id, livestockGroupId));

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  revalidatePath(`/dashboard/${farm.id}/livestock/${livestockGroupId}`);
  revalidatePath("/livestock");
  revalidatePath("/parcels");
}

export async function logHealthTreatmentAction(formData: FormData) {
  const { farm, user } = await getActiveTenantContext();

  const livestockGroupId = String(formData.get("livestockGroupId") || "").trim();
  const treatmentType = String(
    formData.get("treatmentType") || "vaccination"
  ) as
    | "vaccination"
    | "antibiotic"
    | "deworming"
    | "surgery"
    | "hoof_care"
    | "dipping";
  const administeredByWorkerId = String(
    formData.get("administeredByWorkerId") || ""
  ).trim();
  const inventoryBatchId = String(formData.get("inventoryBatchId") || "").trim();
  const supervisingVetName = String(
    formData.get("supervisingVetName") || ""
  ).trim();
  const vetPrescriptionNumber = String(
    formData.get("vetPrescriptionNumber") || ""
  ).trim();
  const dosage = parseFloat(String(formData.get("dosage") || "2.0"));
  const dosageUnit = String(formData.get("dosageUnit") || "ml").trim();
  const administrationRoute = String(
    formData.get("administrationRoute") || "Subcutaneous (SC)"
  ).trim();
  const meatWithdrawalDays = parseInt(
    String(formData.get("meatWithdrawalDays") || "14"),
    10
  );
  const milkWithdrawalDays = parseInt(
    String(formData.get("milkWithdrawalDays") || "0"),
    10
  );
  const notes = String(formData.get("notes") || "").trim();

  if (!livestockGroupId) return;

  await db.insert(schema.livestockHealthTreatments).values({
    id: `hlt_${Date.now()}`,
    farmId: farm.id,
    livestockGroupId,
    inventoryBatchId:
      inventoryBatchId && inventoryBatchId !== "none" ? inventoryBatchId : null,
    treatmentType,
    recordedBy: user.id,
    administeredByWorkerId:
      administeredByWorkerId && administeredByWorkerId !== "none"
        ? administeredByWorkerId
        : null,
    supervisingVetName: supervisingVetName || null,
    vetPrescriptionNumber: vetPrescriptionNumber || null,
    dosage: Number.isNaN(dosage) ? 2.0 : dosage,
    dosageUnit,
    administrationRoute,
    meatWithdrawalDays: Number.isNaN(meatWithdrawalDays)
      ? 0
      : meatWithdrawalDays,
    milkWithdrawalDays: Number.isNaN(milkWithdrawalDays)
      ? 0
      : milkWithdrawalDays,
    notes: notes || null,
  });

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  revalidatePath(`/dashboard/${farm.id}/livestock/${livestockGroupId}`);
  revalidatePath("/livestock");
}

export async function logLivestockWeightAction(formData: FormData) {
  const { farm, user } = await getActiveTenantContext();

  const livestockGroupId = String(formData.get("livestockGroupId") || "").trim();
  const weightKg = parseFloat(String(formData.get("weightKg") || "0"));
  const isSampleAverage = formData.get("isSampleAverage") === "true";

  if (!livestockGroupId || weightKg <= 0) return;

  await db.insert(schema.livestockWeightLogs).values({
    id: `wgt_${Date.now()}`,
    farmId: farm.id,
    livestockGroupId,
    recordedBy: user.id,
    weightKg,
    isSampleAverage,
  });

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  revalidatePath(`/dashboard/${farm.id}/livestock/${livestockGroupId}`);
  revalidatePath("/livestock");
}

// ============================================================================
// 6. CLOUDFLARE R2 STORAGE & CO-OP RECEIPT UPLOADS
// ============================================================================

export async function ensureFarmChartOfAccounts(farmId: string) {
  const existing = await db
    .select()
    .from(schema.chartOfAccounts)
    .where(eq(schema.chartOfAccounts.farmId, farmId));

  const standardAccounts = [
    {
      id: `coa_inv_asset_${farmId}`,
      farmId,
      accountCode: "1300",
      name: "Agricultural Input Inventory Asset",
      classification: "asset" as const,
      isActive: true,
    },
    {
      id: `coa_rev_crop_${farmId}`,
      farmId,
      accountCode: "4100",
      name: "Crop Sales Revenue",
      classification: "revenue" as const,
      isActive: true,
    },
    {
      id: `coa_rev_livestock_${farmId}`,
      farmId,
      accountCode: "4200",
      name: "Livestock & Animal Product Revenue",
      classification: "revenue" as const,
      isActive: true,
    },
    {
      id: `coa_rev_other_${farmId}`,
      farmId,
      accountCode: "4900",
      name: "Other Farm Income",
      classification: "revenue" as const,
      isActive: true,
    },
    {
      id: `coa_crop_direct_${farmId}`,
      farmId,
      accountCode: "5100",
      name: "Direct Crop Production Inputs",
      classification: "direct_cost_crop" as const,
      isActive: true,
    },
    {
      id: `coa_livestock_direct_${farmId}`,
      farmId,
      accountCode: "5200",
      name: "Direct Livestock Feed & Veterinary",
      classification: "direct_cost_livestock" as const,
      isActive: true,
    },
    {
      id: `coa_overhead_${farmId}`,
      farmId,
      accountCode: "6100",
      name: "General Farm Overhead & Maintenance",
      classification: "overhead_expense" as const,
      isActive: true,
    },
    {
      id: `coa_operating_${farmId}`,
      farmId,
      accountCode: "6200",
      name: "Casual Labor, Contractors & Field Services",
      classification: "operating_expense" as const,
      isActive: true,
    },
  ];

  const existingCodes = new Set(existing.map((a) => a.accountCode));
  const missing = standardAccounts.filter((a) => !existingCodes.has(a.accountCode));

  if (missing.length > 0) {
    await db.insert(schema.chartOfAccounts).values(missing);
    return [...existing, ...missing];
  }
  return existing;
}

const LIVESTOCK_SPECIES_SET = new Set<string>(LIVESTOCK_SPECIES);

function normalizeLivestockSpecies(
  val: string | null | undefined
): LivestockSpecies | null {
  const trimmed = (val || "").trim().toLowerCase();
  if (!trimmed || trimmed === "none" || !LIVESTOCK_SPECIES_SET.has(trimmed)) {
    return null;
  }
  return trimmed as LivestockSpecies;
}

const STOCK_CATEGORY_SET = new Set<string>(PURCHASE_STOCK_CATEGORIES);

function normalizeStockCategory(
  val: string | null | undefined
): PurchaseStockCategory | null {
  const trimmed = (val || "").trim();
  if (!trimmed || trimmed === "none" || !STOCK_CATEGORY_SET.has(trimmed)) {
    return null;
  }
  return trimmed as PurchaseStockCategory;
}

async function findOrCreateStockItem(params: {
  farmId: string;
  name: string;
  category: PurchaseStockCategory;
  unitOfMeasure: string;
}) {
  const existing = await db
    .select()
    .from(schema.inventoryItems)
    .where(
      and(
        eq(schema.inventoryItems.farmId, params.farmId),
        eq(schema.inventoryItems.name, params.name),
        eq(schema.inventoryItems.category, params.category)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    return existing[0].id;
  }

  const inventoryItemId = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  await db.insert(schema.inventoryItems).values({
    id: inventoryItemId,
    farmId: params.farmId,
    name: params.name,
    category: params.category,
    unitOfMeasure: params.unitOfMeasure || "unit",
  });
  return inventoryItemId;
}

async function resolvePurchaseLineDetails(params: {
  farmId: string;
  lineDestination: string;
  cropPlantingIdRaw?: string | null;
  cropCatalogIdRaw?: string | null;
  livestockGroupIdRaw?: string | null;
  livestockSpeciesRaw?: string | null;
  accounts: { id: string; classification: string }[];
}) {
  const cropPlantingId =
    params.cropPlantingIdRaw && params.cropPlantingIdRaw !== "none"
      ? params.cropPlantingIdRaw
      : null;
  let cropCatalogId =
    params.cropCatalogIdRaw && params.cropCatalogIdRaw !== "none"
      ? params.cropCatalogIdRaw
      : null;
  const livestockGroupId =
    params.livestockGroupIdRaw && params.livestockGroupIdRaw !== "none"
      ? params.livestockGroupIdRaw
      : null;
  let livestockSpecies = normalizeLivestockSpecies(params.livestockSpeciesRaw);

  if (cropPlantingId) {
    const [planting] = await db
      .select()
      .from(schema.cropPlantings)
      .where(
        and(
          eq(schema.cropPlantings.id, cropPlantingId),
          eq(schema.cropPlantings.farmId, params.farmId)
        )
      );
    if (planting?.cropCatalogId) {
      cropCatalogId = planting.cropCatalogId;
    }
  }

  if (livestockGroupId) {
    const [group] = await db
      .select()
      .from(schema.livestockGroups)
      .where(
        and(
          eq(schema.livestockGroups.id, livestockGroupId),
          eq(schema.livestockGroups.farmId, params.farmId)
        )
      );
    if (group?.species) {
      livestockSpecies = group.species;
    }
  }

  if (params.lineDestination === "direct_crop" && !cropPlantingId && !cropCatalogId) {
    throw new Error("Choose a crop or a planting.");
  }
  if (
    params.lineDestination === "direct_livestock" &&
    !livestockGroupId &&
    !livestockSpecies
  ) {
    throw new Error("Choose an animal type or an animal group.");
  }

  const targetAccount =
    params.accounts.find((a) => {
      if (params.lineDestination === "inventory_stock") {
        return a.classification === "asset";
      }
      if (params.lineDestination === "direct_crop") {
        return a.classification === "direct_cost_crop";
      }
      if (params.lineDestination === "direct_livestock") {
        return a.classification === "direct_cost_livestock";
      }
      return a.classification === "overhead_expense";
    }) || params.accounts[0];

  return {
    cropPlantingId,
    cropCatalogId,
    livestockGroupId,
    livestockSpecies,
    targetAccount,
  };
}

export async function uploadReceiptAndCreatePurchaseAction(formData: FormData) {
  const { farm, user, memberPermissions } = await requireAuthorizedFarmContext(
    readRequestedFarmId(formData)
  );
  if (
    !hasPermission(memberPermissions, "storage:write") &&
    !hasPermission(memberPermissions, "finances:write")
  ) {
    throw new Error(
      "Unauthorized: You do not have permission to record purchases."
    );
  }

  const resolvedSupplier = await resolvePurchaseSupplier(farm.id, formData);
  const vendorName = resolvedSupplier.vendorName;
  const invoiceNumber = String(formData.get("invoiceNumber") || "").trim();
  const purchaseDate =
    String(formData.get("purchaseDate") || "").trim() ||
    new Date().toISOString().slice(0, 10);
  const totalGrossAmount = parseFloat(
    String(formData.get("totalGrossAmount") || "0")
  );
  const paymentMethod = String(formData.get("paymentMethod") || "EFT").trim();
  const file = formData.get("receiptFile") as File | null;
  // Set when the browser uploaded the document straight to R2 (see /api/r2/presign).
  const receiptFileKey = String(formData.get("receiptFileKey") || "").trim();
  const lineItemsJson = String(formData.get("lineItemsJson") || "").trim();

  if (!vendorName || totalGrossAmount <= 0) return;

  let receiptImageUrl: string | null = null;

  if (receiptFileKey) {
    receiptImageUrl = await confirmR2Upload({ farmId: farm.id, key: receiptFileKey });
  }

  if (!receiptImageUrl && file && file.size > 0) {
    if (file.size > MAX_SERVER_UPLOAD_BYTES) {
      throw new Error(
        `That receipt is ${formatBytes(file.size)}. The largest upload we can accept right now is ${formatBytes(MAX_SERVER_UPLOAD_BYTES)}.`
      );
    }

    const uploaded = await uploadFarmObject({
      farmId: farm.id,
      folder: "receipts",
      file,
    });
    receiptImageUrl = uploaded.url;
  }

  const taxAmount = Number(((totalGrossAmount * 0.15) / 1.15).toFixed(2));
  const purchaseId = `pur_${Date.now()}`;

  await db.insert(schema.purchases).values({
    id: purchaseId,
    farmId: farm.id,
    supplierId: resolvedSupplier.supplierId,
    vendorName,
    invoiceNumber: invoiceNumber || `INV-${Math.floor(1000 + Math.random() * 9000)}`,
    purchaseDate,
    status: "received",
    totalTaxAmount: taxAmount,
    totalGrossAmount,
    paymentMethod,
    receiptImageUrl,
    recordedBy: user.id,
  });

  if (lineItemsJson) {
    try {
      const parsedLines = JSON.parse(lineItemsJson);
      if (Array.isArray(parsedLines) && parsedLines.length > 0) {
        const accounts = await ensureFarmChartOfAccounts(farm.id);
        for (const item of parsedLines) {
          const dest = item.lineDestination || "inventory_stock";
          const resolved = await resolvePurchaseLineDetails({
            farmId: farm.id,
            lineDestination: dest,
            cropPlantingIdRaw: item.cropPlantingId,
            cropCatalogIdRaw: item.cropCatalogId,
            livestockGroupIdRaw: item.livestockGroupId,
            livestockSpeciesRaw: item.livestockSpecies,
            accounts,
          });

          let inventoryItemId: string | null = null;
          let createdInventoryBatchId: string | null = null;
          const qty = parseFloat(item.quantity) || 1;
          const unitPrice = parseFloat(item.unitPriceNet) || 0;
          const stockCategory = normalizeStockCategory(item.itemCategory);

          if (dest === "inventory_stock") {
            const category = stockCategory || "seed";
            inventoryItemId = await findOrCreateStockItem({
              farmId: farm.id,
              name: item.description,
              category,
              unitOfMeasure: item.unitOfMeasure || "unit",
            });

            createdInventoryBatchId = `bat_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
            await db.insert(schema.inventoryBatches).values({
              id: createdInventoryBatchId,
              farmId: farm.id,
              itemId: inventoryItemId,
              batchNumber: `LOT-${Date.now().toString().slice(-6)}`,
              quantityOnHand: qty,
              unitCost: unitPrice,
              storageLocation: item.storageLocation || "Main Store",
            });

            await db.insert(schema.inventoryTransactions).values({
              id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
              farmId: farm.id,
              batchId: createdInventoryBatchId,
              quantityDelta: qty,
              transactionType: "purchase",
              referenceId: purchaseId,
              createdBy: user.id,
            });
          } else if (stockCategory) {
            inventoryItemId = await findOrCreateStockItem({
              farmId: farm.id,
              name: item.description,
              category: stockCategory,
              unitOfMeasure: item.unitOfMeasure || "unit",
            });
          }

          await db.insert(schema.purchaseLineItems).values({
            id: `pli_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            purchaseId,
            lineDestination: dest,
            description: item.description,
            quantity: qty,
            unitOfMeasure: item.unitOfMeasure || "unit",
            unitPriceNet: unitPrice,
            taxRate: 0.15,
            inventoryItemId,
            createdInventoryBatchId,
            cropPlantingId: resolved.cropPlantingId,
            cropCatalogId: resolved.cropCatalogId,
            livestockGroupId: resolved.livestockGroupId,
            livestockSpecies: resolved.livestockSpecies,
            accountId: resolved.targetAccount.id,
          });
        }
      }
    } catch {
      // Ignore invalid initial line items JSON
    }
  }

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/storage`);
  revalidatePath("/storage");
  revalidatePath(`/dashboard/${farm.id}/suppliers`);
  revalidatePath("/suppliers");
  if (resolvedSupplier.supplierId) {
    revalidatePath(
      `/dashboard/${farm.id}/suppliers/${resolvedSupplier.supplierId}`
    );
  }
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/finances");
  revalidatePath("/");
}

export async function addPurchaseLineItemAction(formData: FormData) {
  const { farm, user } = await getActiveTenantContext();

  const purchaseId = String(formData.get("purchaseId") || "").trim();
  const lineDestination = String(formData.get("lineDestination") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const quantity = parseFloat(String(formData.get("quantity") || "0"));
  const unitOfMeasure = String(formData.get("unitOfMeasure") || "unit").trim();
  const unitPriceNet = parseFloat(String(formData.get("unitPriceNet") || "0"));
  const taxRate = parseFloat(String(formData.get("taxRate") || "0.15"));
  const rawItemCategory = String(formData.get("itemCategory") || "").trim();
  const normalizedCategory = normalizeStockCategory(rawItemCategory);
  const storageLocation = String(formData.get("storageLocation") || "Main Store").trim();
  const cropPlantingIdRaw = String(formData.get("cropPlantingId") || "").trim();
  const cropCatalogIdRaw = String(formData.get("cropCatalogId") || "").trim();
  const livestockGroupIdRaw = String(formData.get("livestockGroupId") || "").trim();
  const livestockSpeciesRaw = String(formData.get("livestockSpecies") || "").trim();

  if (!purchaseId || !lineDestination || !description || quantity <= 0 || unitPriceNet < 0) {
    throw new Error("Invalid line item parameters.");
  }

  const purchase = await db
    .select()
    .from(schema.purchases)
    .where(and(eq(schema.purchases.id, purchaseId), eq(schema.purchases.farmId, farm.id)))
    .limit(1);

  if (purchase.length === 0) {
    throw new Error("Purchase not found.");
  }

  const accounts = await ensureFarmChartOfAccounts(farm.id);
  const resolved = await resolvePurchaseLineDetails({
    farmId: farm.id,
    lineDestination,
    cropPlantingIdRaw,
    cropCatalogIdRaw,
    livestockGroupIdRaw,
    livestockSpeciesRaw,
    accounts,
  });

  let inventoryItemId: string | null = null;
  let createdInventoryBatchId: string | null = null;

  if (lineDestination === "inventory_stock") {
    const category = normalizedCategory || "seed";
    inventoryItemId = await findOrCreateStockItem({
      farmId: farm.id,
      name: description,
      category,
      unitOfMeasure,
    });

    createdInventoryBatchId = `bat_${Date.now()}`;
    await db.insert(schema.inventoryBatches).values({
      id: createdInventoryBatchId,
      farmId: farm.id,
      itemId: inventoryItemId,
      batchNumber: `LOT-${Date.now().toString().slice(-6)}`,
      quantityOnHand: quantity,
      unitCost: unitPriceNet,
      storageLocation,
    });

    await db.insert(schema.inventoryTransactions).values({
      id: `tx_${Date.now()}`,
      farmId: farm.id,
      batchId: createdInventoryBatchId,
      quantityDelta: quantity,
      transactionType: "purchase",
      referenceId: purchaseId,
      createdBy: user.id,
    });
  } else if (normalizedCategory) {
    inventoryItemId = await findOrCreateStockItem({
      farmId: farm.id,
      name: description,
      category: normalizedCategory,
      unitOfMeasure,
    });
  }

  const lineId = `pli_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  await db.insert(schema.purchaseLineItems).values({
    id: lineId,
    purchaseId,
    lineDestination: lineDestination as any,
    description,
    quantity,
    unitOfMeasure,
    unitPriceNet,
    taxRate,
    inventoryItemId,
    createdInventoryBatchId,
    cropPlantingId: resolved.cropPlantingId,
    cropCatalogId: resolved.cropCatalogId,
    livestockGroupId: resolved.livestockGroupId,
    livestockSpecies: resolved.livestockSpecies,
    accountId: resolved.targetAccount.id,
  });

  invalidateFarmCache(farm.id);
  revalidatePath("/storage");
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/");
}

export async function deletePurchaseLineItemAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();
  const lineId = String(formData.get("lineId") || "").trim();
  if (!lineId) return;

  const line = await db
    .select()
    .from(schema.purchaseLineItems)
    .where(eq(schema.purchaseLineItems.id, lineId))
    .limit(1);

  if (line.length === 0) return;

  const [parentPurchase] = await db
    .select()
    .from(schema.purchases)
    .where(
      and(
        eq(schema.purchases.id, line[0].purchaseId),
        eq(schema.purchases.farmId, farm.id)
      )
    )
    .limit(1);

  if (!parentPurchase) {
    throw new Error("Unauthorized: Purchase does not belong to active farm.");
  }

  if (line[0].createdInventoryBatchId) {
    await db
      .delete(schema.inventoryTransactions)
      .where(eq(schema.inventoryTransactions.batchId, line[0].createdInventoryBatchId));
    await db
      .delete(schema.inventoryBatches)
      .where(eq(schema.inventoryBatches.id, line[0].createdInventoryBatchId));
  }

  await db
    .delete(schema.purchaseLineItems)
    .where(eq(schema.purchaseLineItems.id, lineId));

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/storage`);
  revalidatePath("/storage");
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  if (line[0].cropPlantingId) {
    revalidatePath(`/dashboard/${farm.id}/crops/${line[0].cropPlantingId}`);
  }
  if (line[0].livestockGroupId) {
    revalidatePath(`/dashboard/${farm.id}/livestock/${line[0].livestockGroupId}`);
  }
  revalidatePath("/");
}

export async function deletePurchaseAction(
  formData: FormData
): Promise<{ status: "success" | "error"; message: string }> {
  let farm: { id: string };
  let memberRole: string;
  try {
    const ctx = await requireAuthorizedFarmContext(
      readRequestedFarmId(formData)
    );
    farm = ctx.farm;
    memberRole = ctx.memberRole;
  } catch (err) {
    return {
      status: "error",
      message:
        err instanceof Error
          ? err.message
          : "Unauthorized: You do not have access to this farm.",
    };
  }

  if (memberRole !== "owner" && memberRole !== "admin") {
    return {
      status: "error",
      message:
        "Unauthorized: Only farm owners and administrators can delete purchases.",
    };
  }

  const purchaseId = String(formData.get("purchaseId") || "").trim();
  if (!purchaseId) {
    return {
      status: "error",
      message: "Purchase ID is required.",
    };
  }

  const [purchase] = await db
    .select()
    .from(schema.purchases)
    .where(
      and(
        eq(schema.purchases.id, purchaseId),
        eq(schema.purchases.farmId, farm.id)
      )
    )
    .limit(1);

  if (!purchase) {
    return {
      status: "error",
      message: "Purchase not found for this farm.",
    };
  }

  const lines = await db
    .select()
    .from(schema.purchaseLineItems)
    .where(eq(schema.purchaseLineItems.purchaseId, purchaseId));

  const createdBatchIds = Array.from(
    new Set(
      lines
        .map((l) => l.createdInventoryBatchId)
        .filter((id): id is string => Boolean(id))
    )
  );
  const cropPlantingIds = Array.from(
    new Set(
      lines
        .map((l) => l.cropPlantingId)
        .filter((id): id is string => Boolean(id))
    )
  );
  const livestockGroupIds = Array.from(
    new Set(
      lines
        .map((l) => l.livestockGroupId)
        .filter((id): id is string => Boolean(id))
    )
  );

  if (createdBatchIds.length > 0) {
    const [batchTxs, chemApps, treatments] = await Promise.all([
      db
        .select({
          transactionType: schema.inventoryTransactions.transactionType,
        })
        .from(schema.inventoryTransactions)
        .where(inArray(schema.inventoryTransactions.batchId, createdBatchIds)),
      db
        .select({ id: schema.chemicalApplications.id })
        .from(schema.chemicalApplications)
        .where(
          inArray(schema.chemicalApplications.inventoryBatchId, createdBatchIds)
        )
        .limit(1),
      db
        .select({ id: schema.livestockHealthTreatments.id })
        .from(schema.livestockHealthTreatments)
        .where(
          inArray(
            schema.livestockHealthTreatments.inventoryBatchId,
            createdBatchIds
          )
        )
        .limit(1),
    ]);

    const hasUsageTx = batchTxs.some((tx) => tx.transactionType !== "purchase");
    if (hasUsageTx || chemApps.length > 0 || treatments.length > 0) {
      return {
        status: "error",
        message:
          "Cannot delete this purchase because stock created from it has already been used in field work, feeding, or livestock treatments.",
      };
    }
  }

  await db
    .delete(schema.purchases)
    .where(
      and(
        eq(schema.purchases.id, purchaseId),
        eq(schema.purchases.farmId, farm.id)
      )
    );

  if (createdBatchIds.length > 0) {
    await db
      .delete(schema.inventoryTransactions)
      .where(inArray(schema.inventoryTransactions.batchId, createdBatchIds));
    await db
      .delete(schema.inventoryBatches)
      .where(
        and(
          inArray(schema.inventoryBatches.id, createdBatchIds),
          eq(schema.inventoryBatches.farmId, farm.id)
        )
      );
  }

  await deleteFarmObjectByUrl({
    farmId: farm.id,
    url: purchase.receiptImageUrl,
  });

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/storage`);
  revalidatePath("/storage");
  revalidatePath(`/dashboard/${farm.id}/suppliers`);
  revalidatePath("/suppliers");
  if (purchase.supplierId) {
    revalidatePath(`/dashboard/${farm.id}/suppliers/${purchase.supplierId}`);
  }
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/finances");
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  revalidatePath(`/dashboard/${farm.id}`);
  revalidatePath("/");
  for (const plantingId of cropPlantingIds) {
    revalidatePath(`/dashboard/${farm.id}/crops/${plantingId}`);
  }
  for (const groupId of livestockGroupIds) {
    revalidatePath(`/dashboard/${farm.id}/livestock/${groupId}`);
  }

  return {
    status: "success",
    message: "Purchase deleted.",
  };
}

// ============================================================================
// 7. SALES & INCOME LEDGER (GROUPED BY CROP & ANIMAL ENTERPRISE)
// ============================================================================

async function resolveSaleLineDetails(params: {
  farmId: string;
  sourceType: string;
  cropPlantingIdRaw?: string | null;
  cropCatalogIdRaw?: string | null;
  livestockGroupIdRaw?: string | null;
  livestockSpeciesRaw?: string | null;
  accounts: { id: string; accountCode: string; classification: string }[];
}) {
  const cropPlantingId =
    params.cropPlantingIdRaw && params.cropPlantingIdRaw !== "none"
      ? params.cropPlantingIdRaw
      : null;
  let cropCatalogId =
    params.cropCatalogIdRaw && params.cropCatalogIdRaw !== "none"
      ? params.cropCatalogIdRaw
      : null;
  const livestockGroupId =
    params.livestockGroupIdRaw && params.livestockGroupIdRaw !== "none"
      ? params.livestockGroupIdRaw
      : null;
  let livestockSpecies = normalizeLivestockSpecies(params.livestockSpeciesRaw);

  if (cropPlantingId) {
    const [planting] = await db
      .select()
      .from(schema.cropPlantings)
      .where(
        and(
          eq(schema.cropPlantings.id, cropPlantingId),
          eq(schema.cropPlantings.farmId, params.farmId)
        )
      );
    if (planting?.cropCatalogId) {
      cropCatalogId = planting.cropCatalogId;
    }
  }

  if (livestockGroupId) {
    const [group] = await db
      .select()
      .from(schema.livestockGroups)
      .where(
        and(
          eq(schema.livestockGroups.id, livestockGroupId),
          eq(schema.livestockGroups.farmId, params.farmId)
        )
      );
    if (group?.species) {
      livestockSpecies = group.species;
    }
  }

  const preferredCode =
    params.sourceType === "crop_sale"
      ? "4100"
      : params.sourceType === "livestock_sale" ||
          params.sourceType === "animal_product"
        ? "4200"
        : "4900";

  const targetAccount =
    params.accounts.find((a) => a.accountCode === preferredCode) ||
    params.accounts.find((a) => a.classification === "revenue") ||
    params.accounts[0];

  return {
    cropPlantingId,
    cropCatalogId,
    livestockGroupId,
    livestockSpecies,
    targetAccount,
  };
}

export async function createSaleAction(formData: FormData) {
  const { farm, user } = await getActiveTenantContext();

  const buyerName = String(formData.get("buyerName") || "").trim();
  const invoiceNumber = String(formData.get("invoiceNumber") || "").trim();
  const saleDate =
    String(formData.get("saleDate") || "").trim() ||
    new Date().toISOString().slice(0, 10);
  const status = String(formData.get("status") || "paid") as
    | "draft"
    | "invoiced"
    | "paid"
    | "cancelled";
  const totalGrossAmount = parseFloat(
    String(formData.get("totalGrossAmount") || "0")
  );
  const paymentMethod = String(formData.get("paymentMethod") || "EFT").trim();
  const notes = String(formData.get("notes") || "").trim();
  const lineItemsJson = String(formData.get("lineItemsJson") || "").trim();

  if (!buyerName || Number.isNaN(totalGrossAmount) || totalGrossAmount <= 0) {
    throw new Error("Buyer name and total amount are required.");
  }

  const taxAmount = Number(((totalGrossAmount * 0.15) / 1.15).toFixed(2));
  const saleId = `sal_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;

  await db.insert(schema.sales).values({
    id: saleId,
    farmId: farm.id,
    buyerName,
    invoiceNumber:
      invoiceNumber || `SL-${Math.floor(1000 + Math.random() * 9000)}`,
    saleDate,
    status,
    totalTaxAmount: taxAmount,
    totalGrossAmount,
    paymentMethod,
    notes: notes || null,
    recordedBy: user.id,
  });

  if (lineItemsJson) {
    const parsedLines = JSON.parse(lineItemsJson);
    if (Array.isArray(parsedLines) && parsedLines.length > 0) {
      const accounts = await ensureFarmChartOfAccounts(farm.id);
      for (const item of parsedLines) {
        const description = String(item.description || "").trim();
        const qty = parseFloat(item.quantity) || 0;
        const unitPrice = parseFloat(item.unitPriceNet) || 0;
        if (!description || qty <= 0) continue;

        const sourceType = (item.sourceType || "crop_sale") as
          | "crop_sale"
          | "livestock_sale"
          | "animal_product"
          | "other_income";

        const resolved = await resolveSaleLineDetails({
          farmId: farm.id,
          sourceType,
          cropPlantingIdRaw: item.cropPlantingId,
          cropCatalogIdRaw: item.cropCatalogId,
          livestockGroupIdRaw: item.livestockGroupId,
          livestockSpeciesRaw: item.livestockSpecies,
          accounts,
        });

        await db.insert(schema.saleLineItems).values({
          id: `sli_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          saleId,
          sourceType,
          description,
          quantity: qty,
          unitOfMeasure: String(item.unitOfMeasure || "unit").trim(),
          unitPriceNet: unitPrice,
          taxRate: 0.15,
          cropPlantingId: resolved.cropPlantingId,
          cropCatalogId: resolved.cropCatalogId,
          livestockGroupId: resolved.livestockGroupId,
          livestockSpecies: resolved.livestockSpecies,
          accountId: resolved.targetAccount.id,
        });
      }
    }
  }

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/finances");
  revalidatePath("/");
}

export async function addSaleLineItemAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();

  const saleId = String(formData.get("saleId") || "").trim();
  const sourceType = String(formData.get("sourceType") || "crop_sale") as
    | "crop_sale"
    | "livestock_sale"
    | "animal_product"
    | "other_income";
  const description = String(formData.get("description") || "").trim();
  const quantity = parseFloat(String(formData.get("quantity") || "0"));
  const unitOfMeasure = String(formData.get("unitOfMeasure") || "unit").trim();
  const unitPriceNet = parseFloat(String(formData.get("unitPriceNet") || "0"));
  const taxRate = parseFloat(String(formData.get("taxRate") || "0.15"));
  const cropPlantingIdRaw = String(formData.get("cropPlantingId") || "").trim();
  const cropCatalogIdRaw = String(formData.get("cropCatalogId") || "").trim();
  const livestockGroupIdRaw = String(formData.get("livestockGroupId") || "").trim();
  const livestockSpeciesRaw = String(formData.get("livestockSpecies") || "").trim();

  if (!saleId || !description || quantity <= 0 || unitPriceNet < 0) {
    throw new Error("Invalid sale line item parameters.");
  }

  const existingSale = await db
    .select()
    .from(schema.sales)
    .where(and(eq(schema.sales.id, saleId), eq(schema.sales.farmId, farm.id)))
    .limit(1);

  if (existingSale.length === 0) {
    throw new Error("Sale record not found.");
  }

  const accounts = await ensureFarmChartOfAccounts(farm.id);
  const resolved = await resolveSaleLineDetails({
    farmId: farm.id,
    sourceType,
    cropPlantingIdRaw,
    cropCatalogIdRaw,
    livestockGroupIdRaw,
    livestockSpeciesRaw,
    accounts,
  });

  await db.insert(schema.saleLineItems).values({
    id: `sli_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    saleId,
    sourceType,
    description,
    quantity,
    unitOfMeasure,
    unitPriceNet,
    taxRate: Number.isNaN(taxRate) ? 0.15 : taxRate,
    cropPlantingId: resolved.cropPlantingId,
    cropCatalogId: resolved.cropCatalogId,
    livestockGroupId: resolved.livestockGroupId,
    livestockSpecies: resolved.livestockSpecies,
    accountId: resolved.targetAccount.id,
  });

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/finances");
  revalidatePath("/");
}

export async function deleteSaleLineItemAction(formData: FormData) {
  const { farm } = await getActiveTenantContext();
  const lineId = String(formData.get("lineId") || "").trim();
  if (!lineId) return;

  const [line] = await db
    .select()
    .from(schema.saleLineItems)
    .where(eq(schema.saleLineItems.id, lineId))
    .limit(1);

  if (!line) return;

  const [parentSale] = await db
    .select()
    .from(schema.sales)
    .where(and(eq(schema.sales.id, line.saleId), eq(schema.sales.farmId, farm.id)))
    .limit(1);

  if (!parentSale) {
    throw new Error("Unauthorized: Sale does not belong to active farm.");
  }

  await db
    .delete(schema.saleLineItems)
    .where(eq(schema.saleLineItems.id, lineId));

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  if (line.cropPlantingId) {
    revalidatePath(`/dashboard/${farm.id}/crops/${line.cropPlantingId}`);
  }
  if (line.livestockGroupId) {
    revalidatePath(`/dashboard/${farm.id}/livestock/${line.livestockGroupId}`);
  }
  revalidatePath("/finances");
  revalidatePath("/");
}

export async function updateSaleStatusAction(
  saleId: string,
  status: "draft" | "invoiced" | "paid" | "cancelled"
) {
  const { farm } = await getActiveTenantContext();

  await db
    .update(schema.sales)
    .set({ status })
    .where(and(eq(schema.sales.id, saleId), eq(schema.sales.farmId, farm.id)));

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/finances");
  revalidatePath("/");
}

// ============================================================================
// 8. DIRECT ENTITY EXPENSE & INCOME (FROM CROP / LIVESTOCK DETAIL PAGES)
// ============================================================================

export async function recordDirectEntityExpenseAction(formData: FormData) {
  const { farm, user, memberPermissions } = await requireAuthorizedFarmContext(
    readRequestedFarmId(formData)
  );
  if (
    !hasPermission(memberPermissions, "storage:write") &&
    !hasPermission(memberPermissions, "finances:write")
  ) {
    throw new Error(
      "Unauthorized: You do not have permission to record direct costs."
    );
  }

  const entityType = String(formData.get("entityType") || "").trim() as
    | "crop_planting"
    | "livestock_group";
  const entityId = String(formData.get("entityId") || "").trim();
  const entryMode = (String(formData.get("entryMode") || "new_purchase").trim() ||
    "new_purchase") as
    | "new_purchase"
    | "existing_purchase"
    | "link_existing_line";
  const existingPurchaseId = String(
    formData.get("existingPurchaseId") || ""
  ).trim();
  const existingLineId = String(formData.get("existingLineId") || "").trim();
  const isStockItem = String(formData.get("isStockItem") || "false") === "true";
  const stockCategory = normalizeStockCategory(
    String(formData.get("itemCategory") || "").trim()
  );
  const vendorName = String(formData.get("vendorName") || "").trim();
  const invoiceNumber = String(formData.get("invoiceNumber") || "").trim();
  const purchaseDate =
    String(formData.get("purchaseDate") || "").trim() ||
    new Date().toISOString().slice(0, 10);
  const paymentMethod = String(formData.get("paymentMethod") || "EFT").trim();
  const status = String(formData.get("status") || "paid") as
    | "paid"
    | "received"
    | "draft";
  const description = String(formData.get("description") || "").trim();
  const quantity = parseFloat(String(formData.get("quantity") || "0"));
  const unitOfMeasure = String(formData.get("unitOfMeasure") || "unit").trim();
  const unitPriceNet = parseFloat(String(formData.get("unitPriceNet") || "0"));
  const rawTaxRate = parseFloat(String(formData.get("taxRate") || "0.15"));
  const taxRate = Number.isNaN(rawTaxRate) || rawTaxRate < 0 ? 0.15 : rawTaxRate;

  if (
    (entityType !== "crop_planting" && entityType !== "livestock_group") ||
    !entityId
  ) {
    throw new Error("Target item is required.");
  }

  if (entityType === "crop_planting") {
    const [planting] = await db
      .select()
      .from(schema.cropPlantings)
      .where(
        and(
          eq(schema.cropPlantings.id, entityId),
          eq(schema.cropPlantings.farmId, farm.id)
        )
      )
      .limit(1);
    if (!planting) {
      throw new Error("Target planting was not found.");
    }
  } else {
    const [group] = await db
      .select()
      .from(schema.livestockGroups)
      .where(
        and(
          eq(schema.livestockGroups.id, entityId),
          eq(schema.livestockGroups.farmId, farm.id)
        )
      )
      .limit(1);
    if (!group) {
      throw new Error("Target animal or group was not found.");
    }
  }

  if (isStockItem && !stockCategory) {
    throw new Error("Choose a stock type for the stock item.");
  }

  const accounts = await ensureFarmChartOfAccounts(farm.id);
  const lineDestination =
    entityType === "crop_planting" ? "direct_crop" : "direct_livestock";

  const resolved = await resolvePurchaseLineDetails({
    farmId: farm.id,
    lineDestination,
    cropPlantingIdRaw: entityType === "crop_planting" ? entityId : null,
    cropCatalogIdRaw: null,
    livestockGroupIdRaw: entityType === "livestock_group" ? entityId : null,
    livestockSpeciesRaw: null,
    accounts,
  });

  let prevCropPlantingId: string | null = null;
  let prevLivestockGroupId: string | null = null;

  if (entryMode === "link_existing_line") {
    if (!existingLineId) {
      throw new Error("Choose a purchase line item to map.");
    }

    const [line] = await db
      .select()
      .from(schema.purchaseLineItems)
      .where(eq(schema.purchaseLineItems.id, existingLineId))
      .limit(1);

    if (!line) {
      throw new Error("Purchase line item was not found.");
    }

    const [parentPurchase] = await db
      .select()
      .from(schema.purchases)
      .where(
        and(
          eq(schema.purchases.id, line.purchaseId),
          eq(schema.purchases.farmId, farm.id)
        )
      )
      .limit(1);

    if (!parentPurchase || parentPurchase.status === "cancelled") {
      throw new Error("Parent purchase was not found or is cancelled.");
    }

    prevCropPlantingId = line.cropPlantingId;
    prevLivestockGroupId = line.livestockGroupId;

    if (line.createdInventoryBatchId) {
      const batchTxs = await db
        .select()
        .from(schema.inventoryTransactions)
        .where(
          eq(schema.inventoryTransactions.batchId, line.createdInventoryBatchId)
        );
      if (batchTxs.some((tx) => tx.transactionType !== "purchase")) {
        throw new Error(
          "This stock batch has already been applied in field work or feeding and cannot be moved to a direct cost."
        );
      }

      await db
        .delete(schema.inventoryTransactions)
        .where(
          eq(schema.inventoryTransactions.batchId, line.createdInventoryBatchId)
        );
      await db
        .delete(schema.inventoryBatches)
        .where(eq(schema.inventoryBatches.id, line.createdInventoryBatchId));
    }

    const inventoryItemId =
      isStockItem && stockCategory
        ? await findOrCreateStockItem({
            farmId: farm.id,
            name: line.description,
            category: stockCategory,
            unitOfMeasure: line.unitOfMeasure,
          })
        : null;

    await db
      .update(schema.purchaseLineItems)
      .set({
        lineDestination,
        inventoryItemId,
        createdInventoryBatchId: null,
        cropPlantingId: resolved.cropPlantingId,
        cropCatalogId: resolved.cropCatalogId,
        livestockGroupId: resolved.livestockGroupId,
        livestockSpecies: resolved.livestockSpecies,
        accountId: resolved.targetAccount.id,
      })
      .where(eq(schema.purchaseLineItems.id, existingLineId));
  } else {
    if (
      !description ||
      Number.isNaN(quantity) ||
      quantity <= 0 ||
      Number.isNaN(unitPriceNet) ||
      unitPriceNet < 0
    ) {
      throw new Error("Please complete all required cost line details.");
    }

    const randSuffix = Math.random().toString(36).substring(2, 6);
    let targetPurchaseId = existingPurchaseId;

    if (entryMode === "existing_purchase") {
      if (!existingPurchaseId) {
        throw new Error("Choose an existing purchase.");
      }
      const [existingPurchase] = await db
        .select()
        .from(schema.purchases)
        .where(
          and(
            eq(schema.purchases.id, existingPurchaseId),
            eq(schema.purchases.farmId, farm.id)
          )
        )
        .limit(1);
      if (!existingPurchase || existingPurchase.status === "cancelled") {
        throw new Error("Selected purchase was not found or is cancelled.");
      }

      const existingLines = await db
        .select({
          quantity: schema.purchaseLineItems.quantity,
          unitPriceNet: schema.purchaseLineItems.unitPriceNet,
          lineTotalNet: schema.purchaseLineItems.lineTotalNet,
          taxRate: schema.purchaseLineItems.taxRate,
        })
        .from(schema.purchaseLineItems)
        .where(eq(schema.purchaseLineItems.purchaseId, existingPurchaseId));

      const allocation = computePurchaseAllocation(
        existingPurchase.totalGrossAmount,
        existingLines
      );

      if (allocation.isFullyAllocated) {
        throw new Error(
          "This purchase is already fully allocated and cannot be assigned to another direct cost."
        );
      }

      const newLineAmounts = computePurchaseLineAmounts({
        quantity,
        unitPriceNet,
        taxRate,
      });

      if (
        doesLineExceedRemainingPurchaseValue(
          newLineAmounts.gross,
          allocation.remainingGross
        )
      ) {
        throw new Error(
          `This direct cost (${formatCurrency(newLineAmounts.gross, farm.currency)} incl. tax) exceeds the remaining unallocated value (${formatCurrency(allocation.remainingGross, farm.currency)}) on this purchase.`
        );
      }
    } else {
      const resolvedSupplier = await resolvePurchaseSupplier(farm.id, formData);
      if (!resolvedSupplier.vendorName) {
        throw new Error("Supplier or payee is required.");
      }
      const netTotal = Number((quantity * unitPriceNet).toFixed(2));
      const taxAmount = Number((netTotal * taxRate).toFixed(2));
      const totalGrossAmount = Number((netTotal + taxAmount).toFixed(2));

      targetPurchaseId = `pur_${Date.now()}_${randSuffix}`;
      await db.insert(schema.purchases).values({
        id: targetPurchaseId,
        farmId: farm.id,
        supplierId: resolvedSupplier.supplierId,
        vendorName: resolvedSupplier.vendorName,
        invoiceNumber:
          invoiceNumber || `INV-${Math.floor(1000 + Math.random() * 9000)}`,
        purchaseDate,
        status,
        totalTaxAmount: taxAmount,
        totalGrossAmount,
        paymentMethod,
        receiptImageUrl: null,
        recordedBy: user.id,
      });
    }

    const inventoryItemId =
      isStockItem && stockCategory
        ? await findOrCreateStockItem({
            farmId: farm.id,
            name: description,
            category: stockCategory,
            unitOfMeasure: unitOfMeasure || "unit",
          })
        : null;

    await db.insert(schema.purchaseLineItems).values({
      id: `pli_${Date.now()}_${randSuffix}`,
      purchaseId: targetPurchaseId,
      lineDestination,
      description,
      quantity,
      unitOfMeasure: unitOfMeasure || "unit",
      unitPriceNet,
      taxRate,
      inventoryItemId,
      createdInventoryBatchId: null,
      cropPlantingId: resolved.cropPlantingId,
      cropCatalogId: resolved.cropCatalogId,
      livestockGroupId: resolved.livestockGroupId,
      livestockSpecies: resolved.livestockSpecies,
      accountId: resolved.targetAccount.id,
    });
  }

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  revalidatePath(
    entityType === "crop_planting"
      ? `/dashboard/${farm.id}/crops/${entityId}`
      : `/dashboard/${farm.id}/livestock/${entityId}`
  );
  if (prevCropPlantingId && prevCropPlantingId !== entityId) {
    revalidatePath(`/dashboard/${farm.id}/crops/${prevCropPlantingId}`);
  }
  if (prevLivestockGroupId && prevLivestockGroupId !== entityId) {
    revalidatePath(`/dashboard/${farm.id}/livestock/${prevLivestockGroupId}`);
  }
  revalidatePath(`/dashboard/${farm.id}/storage`);
  revalidatePath(`/dashboard/${farm.id}/suppliers`);
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/storage");
  revalidatePath("/suppliers");
  revalidatePath("/finances");
  revalidatePath("/");
}

export async function recordDirectEntityIncomeAction(formData: FormData) {
  const { farm, user } = await getActiveTenantContext();

  const entityType = String(formData.get("entityType") || "").trim() as
    | "crop_planting"
    | "livestock_group";
  const entityId = String(formData.get("entityId") || "").trim();
  const entryMode = (String(formData.get("entryMode") || "new_sale").trim() ||
    "new_sale") as "new_sale" | "existing_sale" | "link_existing_line";
  const existingSaleId = String(formData.get("existingSaleId") || "").trim();
  const existingLineId = String(formData.get("existingLineId") || "").trim();
  const sourceType = String(
    formData.get("sourceType") ||
      (entityType === "crop_planting" ? "crop_sale" : "livestock_sale")
  ).trim() as "crop_sale" | "livestock_sale" | "animal_product" | "other_income";
  const buyerName = String(formData.get("buyerName") || "").trim();
  const invoiceNumber = String(formData.get("invoiceNumber") || "").trim();
  const saleDate =
    String(formData.get("saleDate") || "").trim() ||
    new Date().toISOString().slice(0, 10);
  const paymentMethod = String(formData.get("paymentMethod") || "EFT").trim();
  const status = String(formData.get("status") || "paid") as
    | "paid"
    | "invoiced"
    | "draft";
  const description = String(formData.get("description") || "").trim();
  const quantity = parseFloat(String(formData.get("quantity") || "0"));
  const unitOfMeasure = String(formData.get("unitOfMeasure") || "unit").trim();
  const unitPriceNet = parseFloat(String(formData.get("unitPriceNet") || "0"));
  const rawTaxRate = parseFloat(String(formData.get("taxRate") || "0.15"));
  const taxRate = Number.isNaN(rawTaxRate) || rawTaxRate < 0 ? 0.15 : rawTaxRate;
  const notes = String(formData.get("notes") || "").trim();

  if (
    (entityType !== "crop_planting" && entityType !== "livestock_group") ||
    !entityId
  ) {
    throw new Error("Target item is required.");
  }

  if (entityType === "crop_planting") {
    const [planting] = await db
      .select()
      .from(schema.cropPlantings)
      .where(
        and(
          eq(schema.cropPlantings.id, entityId),
          eq(schema.cropPlantings.farmId, farm.id)
        )
      )
      .limit(1);
    if (!planting) {
      throw new Error("Target planting was not found.");
    }
  } else {
    const [group] = await db
      .select()
      .from(schema.livestockGroups)
      .where(
        and(
          eq(schema.livestockGroups.id, entityId),
          eq(schema.livestockGroups.farmId, farm.id)
        )
      )
      .limit(1);
    if (!group) {
      throw new Error("Target animal or group was not found.");
    }
  }

  const accounts = await ensureFarmChartOfAccounts(farm.id);
  const resolved = await resolveSaleLineDetails({
    farmId: farm.id,
    sourceType,
    cropPlantingIdRaw: entityType === "crop_planting" ? entityId : null,
    cropCatalogIdRaw: null,
    livestockGroupIdRaw: entityType === "livestock_group" ? entityId : null,
    livestockSpeciesRaw: null,
    accounts,
  });

  let prevCropPlantingId: string | null = null;
  let prevLivestockGroupId: string | null = null;

  if (entryMode === "link_existing_line") {
    if (!existingLineId) {
      throw new Error("Choose a sale line item to map.");
    }

    const [line] = await db
      .select()
      .from(schema.saleLineItems)
      .where(eq(schema.saleLineItems.id, existingLineId))
      .limit(1);

    if (!line) {
      throw new Error("Sale line item was not found.");
    }

    const [parentSale] = await db
      .select()
      .from(schema.sales)
      .where(
        and(
          eq(schema.sales.id, line.saleId),
          eq(schema.sales.farmId, farm.id)
        )
      )
      .limit(1);

    if (!parentSale || parentSale.status === "cancelled") {
      throw new Error("Parent sale was not found or is cancelled.");
    }

    prevCropPlantingId = line.cropPlantingId;
    prevLivestockGroupId = line.livestockGroupId;

    await db
      .update(schema.saleLineItems)
      .set({
        sourceType,
        cropPlantingId: resolved.cropPlantingId,
        cropCatalogId: resolved.cropCatalogId,
        livestockGroupId: resolved.livestockGroupId,
        livestockSpecies: resolved.livestockSpecies,
        accountId: resolved.targetAccount.id,
      })
      .where(eq(schema.saleLineItems.id, existingLineId));
  } else {
    if (
      !description ||
      Number.isNaN(quantity) ||
      quantity <= 0 ||
      Number.isNaN(unitPriceNet) ||
      unitPriceNet < 0
    ) {
      throw new Error("Please complete all required sale line details.");
    }

    const randSuffix = Math.random().toString(36).substring(2, 6);
    let targetSaleId = existingSaleId;

    if (entryMode === "existing_sale") {
      if (!existingSaleId) {
        throw new Error("Choose an existing sale.");
      }
      const [existingSale] = await db
        .select()
        .from(schema.sales)
        .where(
          and(
            eq(schema.sales.id, existingSaleId),
            eq(schema.sales.farmId, farm.id)
          )
        )
        .limit(1);
      if (!existingSale || existingSale.status === "cancelled") {
        throw new Error("Selected sale was not found or is cancelled.");
      }
    } else {
      if (!buyerName) {
        throw new Error("Buyer name is required.");
      }
      const netTotal = Number((quantity * unitPriceNet).toFixed(2));
      const taxAmount = Number((netTotal * taxRate).toFixed(2));
      const totalGrossAmount = Number((netTotal + taxAmount).toFixed(2));

      targetSaleId = `sal_${Date.now()}_${randSuffix}`;
      await db.insert(schema.sales).values({
        id: targetSaleId,
        farmId: farm.id,
        buyerName,
        invoiceNumber:
          invoiceNumber || `SL-${Math.floor(1000 + Math.random() * 9000)}`,
        saleDate,
        status,
        totalTaxAmount: taxAmount,
        totalGrossAmount,
        paymentMethod,
        notes: notes || null,
        recordedBy: user.id,
      });
    }

    await db.insert(schema.saleLineItems).values({
      id: `sli_${Date.now()}_${randSuffix}`,
      saleId: targetSaleId,
      sourceType,
      description,
      quantity,
      unitOfMeasure: unitOfMeasure || "unit",
      unitPriceNet,
      taxRate,
      cropPlantingId: resolved.cropPlantingId,
      cropCatalogId: resolved.cropCatalogId,
      livestockGroupId: resolved.livestockGroupId,
      livestockSpecies: resolved.livestockSpecies,
      accountId: resolved.targetAccount.id,
    });
  }

  invalidateFarmCache(farm.id);
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  revalidatePath(
    entityType === "crop_planting"
      ? `/dashboard/${farm.id}/crops/${entityId}`
      : `/dashboard/${farm.id}/livestock/${entityId}`
  );
  if (prevCropPlantingId && prevCropPlantingId !== entityId) {
    revalidatePath(`/dashboard/${farm.id}/crops/${prevCropPlantingId}`);
  }
  if (prevLivestockGroupId && prevLivestockGroupId !== entityId) {
    revalidatePath(`/dashboard/${farm.id}/livestock/${prevLivestockGroupId}`);
  }
  revalidatePath(`/dashboard/${farm.id}/finances`);
  revalidatePath("/finances");
  revalidatePath("/");
}

// ============================================================================
// 9. SUPPLIERS & GENERAL FARM EXPENSES / AD-HOC COSTS
// ============================================================================

const EXPENSE_CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES);
const SUPPLIER_CATEGORY_SET = new Set<string>(SUPPLIER_CATEGORIES);
const OPERATING_EXPENSE_CATEGORIES = new Set<string>([
  "seasonal_labor",
  "land_clearing_prep",
  "contractor_service",
  "permanent_labor",
]);
const EXPENSE_STATUS_SET = new Set<string>([
  "draft",
  "unpaid",
  "paid",
  "cancelled",
]);

function normalizeSupplierCategory(
  val: string | null | undefined
): SupplierCategory {
  const trimmed = (val || "").trim();
  return SUPPLIER_CATEGORY_SET.has(trimmed)
    ? (trimmed as SupplierCategory)
    : "other";
}

async function findOrCreateFarmSupplier(params: {
  farmId: string;
  name: string;
  category: SupplierCategory;
}): Promise<{ id: string; name: string }> {
  const cleanName = params.name.trim();
  const existingSuppliers = await db
    .select()
    .from(schema.farmSuppliers)
    .where(eq(schema.farmSuppliers.farmId, params.farmId));
  const matched = existingSuppliers.find(
    (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (matched) {
    if (!matched.isActive) {
      await db
        .update(schema.farmSuppliers)
        .set({ isActive: true })
        .where(eq(schema.farmSuppliers.id, matched.id));
    }
    return { id: matched.id, name: matched.name };
  }

  const supplierId = `sup_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  await db.insert(schema.farmSuppliers).values({
    id: supplierId,
    farmId: params.farmId,
    name: cleanName,
    category: params.category,
    isActive: true,
  });
  return { id: supplierId, name: cleanName };
}

async function resolvePurchaseSupplier(
  farmId: string,
  formData: FormData
): Promise<{ supplierId: string | null; vendorName: string }> {
  const supplierIdRaw = String(formData.get("supplierId") || "").trim();
  const vendorName = String(formData.get("vendorName") || "").trim();
  const newSupplierCategory = normalizeSupplierCategory(
    String(formData.get("newSupplierCategory") || "coop_agri_store")
  );

  if (supplierIdRaw === "__new__") {
    if (!vendorName) {
      throw new Error("Enter the new supplier name.");
    }
    const created = await findOrCreateFarmSupplier({
      farmId,
      name: vendorName,
      category: newSupplierCategory,
    });
    return { supplierId: created.id, vendorName: created.name };
  }

  if (supplierIdRaw && supplierIdRaw !== "none") {
    const [supplier] = await db
      .select({
        id: schema.farmSuppliers.id,
        name: schema.farmSuppliers.name,
      })
      .from(schema.farmSuppliers)
      .where(
        and(
          eq(schema.farmSuppliers.id, supplierIdRaw),
          eq(schema.farmSuppliers.farmId, farmId)
        )
      )
      .limit(1);
    if (!supplier) {
      throw new Error("Selected supplier was not found.");
    }
    return { supplierId: supplier.id, vendorName: supplier.name };
  }

  return { supplierId: null, vendorName };
}

export async function createFarmSupplierAction(formData: FormData) {
  const { farm, memberPermissions } = await requireAuthorizedFarmContext(
    readRequestedFarmId(formData)
  );
  if (
    !hasPermission(memberPermissions, "finances:write") &&
    !hasPermission(memberPermissions, "storage:write")
  ) {
    throw new Error(
      "Unauthorized: You do not have permission to manage suppliers."
    );
  }

  const name = String(formData.get("name") || "").trim();
  if (!name) {
    throw new Error("Supplier name is required.");
  }

  const category = normalizeSupplierCategory(
    String(formData.get("category") || "other")
  );
  const phone = String(formData.get("phone") || "").trim();
  const accountNumber = String(formData.get("accountNumber") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  const supplierId = `sup_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  await db.insert(schema.farmSuppliers).values({
    id: supplierId,
    farmId: farm.id,
    name,
    category,
    phone: phone || null,
    accountNumber: accountNumber || null,
    notes: notes || null,
    isActive: true,
  });

  invalidateFarmCache(farm.id);
  revalidateExpensePaths(farm.id);
  revalidatePath(`/dashboard/${farm.id}/storage`);
  revalidatePath("/storage");
  revalidatePath(`/dashboard/${farm.id}/suppliers/${supplierId}`);
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
  return supplierId;
}

export async function updateFarmSupplierAction(formData: FormData) {
  const { farm, memberPermissions } = await requireAuthorizedFarmContext(
    readRequestedFarmId(formData)
  );
  if (
    !hasPermission(memberPermissions, "finances:write") &&
    !hasPermission(memberPermissions, "storage:write")
  ) {
    throw new Error(
      "Unauthorized: You do not have permission to manage suppliers."
    );
  }

  const supplierId = String(formData.get("supplierId") || "").trim();
  const name = String(formData.get("name") || "").trim();
  if (!supplierId) {
    throw new Error("Supplier ID is required.");
  }
  if (!name) {
    throw new Error("Supplier name is required.");
  }

  const [existing] = await db
    .select({ id: schema.farmSuppliers.id })
    .from(schema.farmSuppliers)
    .where(
      and(
        eq(schema.farmSuppliers.id, supplierId),
        eq(schema.farmSuppliers.farmId, farm.id)
      )
    )
    .limit(1);

  if (!existing) {
    throw new Error("Supplier was not found.");
  }

  const category = normalizeSupplierCategory(
    String(formData.get("category") || "other")
  );
  const phone = String(formData.get("phone") || "").trim();
  const accountNumber = String(formData.get("accountNumber") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  await db
    .update(schema.farmSuppliers)
    .set({
      name,
      category,
      phone: phone || null,
      accountNumber: accountNumber || null,
      notes: notes || null,
    })
    .where(
      and(
        eq(schema.farmSuppliers.id, supplierId),
        eq(schema.farmSuppliers.farmId, farm.id)
      )
    );

  invalidateFarmCache(farm.id);
  revalidateExpensePaths(farm.id);
  revalidatePath(`/dashboard/${farm.id}/suppliers/${supplierId}`);
  revalidatePath(`/dashboard/${farm.id}/storage`);
  revalidatePath("/storage");
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
}

export async function toggleFarmSupplierStatusAction(
  supplierId: string,
  nextStatus: boolean,
  farmId?: string
) {
  const { farm, memberPermissions } = await requireAuthorizedFarmContext(
    farmId
  );
  if (
    !hasPermission(memberPermissions, "finances:write") &&
    !hasPermission(memberPermissions, "storage:write")
  ) {
    throw new Error(
      "Unauthorized: You do not have permission to manage suppliers."
    );
  }
  if (!supplierId) return;

  await db
    .update(schema.farmSuppliers)
    .set({ isActive: nextStatus })
    .where(
      and(
        eq(schema.farmSuppliers.id, supplierId),
        eq(schema.farmSuppliers.farmId, farm.id)
      )
    );

  invalidateFarmCache(farm.id);
  revalidateExpensePaths(farm.id);
  revalidatePath(`/dashboard/${farm.id}/suppliers/${supplierId}`);
  revalidatePath(`/dashboard/${farm.id}/storage`);
  revalidatePath("/storage");
  revalidatePath(`/dashboard/${farm.id}/crops`);
  revalidatePath(`/dashboard/${farm.id}/livestock`);
}

function revalidateExpensePaths(
  farmId: string,
  cropPlantingId?: string | null,
  livestockGroupId?: string | null,
  supplierIds?: (string | null | undefined)[]
) {
  revalidatePath(`/dashboard/${farmId}/finances`);
  revalidatePath("/finances");
  revalidatePath(`/dashboard/${farmId}/suppliers`);
  revalidatePath("/suppliers");
  for (const supplierId of new Set(
    (supplierIds || []).filter((id): id is string => Boolean(id))
  )) {
    revalidatePath(`/dashboard/${farmId}/suppliers/${supplierId}`);
  }
  revalidatePath(`/dashboard/${farmId}/parcels`);
  revalidatePath("/parcels");
  revalidatePath(`/dashboard/${farmId}`);
  revalidatePath("/");
  if (cropPlantingId) {
    revalidatePath(`/dashboard/${farmId}/crops`);
    revalidatePath(`/dashboard/${farmId}/crops/${cropPlantingId}`);
  }
  if (livestockGroupId) {
    revalidatePath(`/dashboard/${farmId}/livestock`);
    revalidatePath(`/dashboard/${farmId}/livestock/${livestockGroupId}`);
  }
}

async function parseAndResolveFarmExpenseInput(
  farmId: string,
  formData: FormData,
  options?: { allowCancelled?: boolean }
) {
  const rawCategory = String(formData.get("category") || "").trim();
  if (!EXPENSE_CATEGORY_SET.has(rawCategory)) {
    throw new Error("Choose a valid expense category.");
  }
  const category = rawCategory as ExpenseCategory;

  const description = String(formData.get("description") || "").trim();
  let payeeName = String(formData.get("payeeName") || "").trim();
  const expenseDate =
    String(formData.get("expenseDate") || "").trim() ||
    new Date().toISOString().slice(0, 10);
  const amountNet = parseFloat(String(formData.get("amountNet") || "0"));
  const rawTaxRate = parseFloat(String(formData.get("taxRate") || "0"));
  const taxRate = Number.isNaN(rawTaxRate) || rawTaxRate < 0 ? 0 : rawTaxRate;
  const paymentMethod = String(formData.get("paymentMethod") || "Cash").trim();
  const rawStatus = String(formData.get("status") || "paid").trim();
  const status = (
    rawStatus === "draft" ||
    rawStatus === "unpaid" ||
    rawStatus === "paid" ||
    (options?.allowCancelled && rawStatus === "cancelled")
      ? rawStatus
      : "paid"
  ) as "draft" | "unpaid" | "paid" | "cancelled";
  const referenceNumber = String(formData.get("referenceNumber") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  const rawPayeeType = String(formData.get("payeeType") || "").trim();
  const supplierIdRaw = String(formData.get("supplierId") || "").trim();
  const newSupplierCategory = normalizeSupplierCategory(
    String(formData.get("newSupplierCategory") || "other")
  );
  const workerIdRaw = String(formData.get("workerId") || "").trim();

  const payeeType =
    rawPayeeType === "supplier" ||
    rawPayeeType === "worker" ||
    rawPayeeType === "other"
      ? rawPayeeType
      : supplierIdRaw && supplierIdRaw !== "none"
        ? "supplier"
        : workerIdRaw && workerIdRaw !== "none"
          ? "worker"
          : "other";

  const rawEnterpriseType = String(formData.get("enterpriseType") || "").trim();
  const legacyAllocationScope = String(
    formData.get("allocationScope") || ""
  ).trim();
  const enterpriseType =
    rawEnterpriseType === "crop" || rawEnterpriseType === "livestock"
      ? rawEnterpriseType
      : rawEnterpriseType === "none"
        ? "none"
        : legacyAllocationScope === "crop" ||
            legacyAllocationScope === "livestock"
          ? legacyAllocationScope
          : "none";

  const landParcelIdRaw = String(formData.get("landParcelId") || "").trim();
  const cropCatalogIdRaw = String(formData.get("cropCatalogId") || "").trim();
  const cropPlantingIdRaw = String(formData.get("cropPlantingId") || "").trim();
  const livestockSpeciesRaw = String(
    formData.get("livestockSpecies") || ""
  ).trim();
  const livestockGroupIdRaw = String(
    formData.get("livestockGroupId") || ""
  ).trim();

  if (!description) {
    throw new Error("Describe what this expense was for.");
  }
  if (Number.isNaN(amountNet) || amountNet <= 0) {
    throw new Error("Amount must be greater than 0.");
  }

  let supplierId: string | null = null;
  let workerId: string | null = null;

  if (payeeType === "supplier") {
    if (supplierIdRaw === "__new__") {
      if (!payeeName) {
        throw new Error("Enter the new supplier name.");
      }
      const resolved = await findOrCreateFarmSupplier({
        farmId,
        name: payeeName,
        category: newSupplierCategory,
      });
      supplierId = resolved.id;
      payeeName = resolved.name;
    } else {
      if (!supplierIdRaw || supplierIdRaw === "none") {
        throw new Error("Choose a supplier or add a new supplier name.");
      }
      const [supplier] = await db
        .select({
          id: schema.farmSuppliers.id,
          name: schema.farmSuppliers.name,
        })
        .from(schema.farmSuppliers)
        .where(
          and(
            eq(schema.farmSuppliers.id, supplierIdRaw),
            eq(schema.farmSuppliers.farmId, farmId)
          )
        )
        .limit(1);
      if (!supplier) {
        throw new Error("Selected supplier was not found.");
      }
      supplierId = supplier.id;
      payeeName = supplier.name;
    }
  } else if (payeeType === "worker") {
    if (!workerIdRaw || workerIdRaw === "none") {
      throw new Error("Choose a farm worker or contractor.");
    }
    const [worker] = await db
      .select({
        id: schema.farmWorkers.id,
        firstName: schema.farmWorkers.firstName,
        lastName: schema.farmWorkers.lastName,
      })
      .from(schema.farmWorkers)
      .where(
        and(
          eq(schema.farmWorkers.id, workerIdRaw),
          eq(schema.farmWorkers.farmId, farmId)
        )
      )
      .limit(1);
    if (!worker) {
      throw new Error("Selected farm worker or contractor was not found.");
    }
    workerId = worker.id;
    payeeName = [worker.firstName, worker.lastName].filter(Boolean).join(" ");
  } else if (!payeeName) {
    throw new Error("Enter who was paid.");
  }

  let landParcelId: string | null = null;
  if (landParcelIdRaw && landParcelIdRaw !== "none") {
    const [parcel] = await db
      .select({ id: schema.landParcels.id })
      .from(schema.landParcels)
      .where(
        and(
          eq(schema.landParcels.id, landParcelIdRaw),
          eq(schema.landParcels.farmId, farmId)
        )
      )
      .limit(1);
    if (!parcel) {
      throw new Error("Selected field or camp was not found.");
    }
    landParcelId = parcel.id;
  }

  let cropPlantingId: string | null = null;
  let cropCatalogId: string | null = null;
  let livestockGroupId: string | null = null;
  let livestockSpecies: LivestockSpecies | null = null;

  if (enterpriseType === "crop") {
    if (cropPlantingIdRaw && cropPlantingIdRaw !== "none") {
      const [planting] = await db
        .select({
          id: schema.cropPlantings.id,
          cropCatalogId: schema.cropPlantings.cropCatalogId,
          landParcelId: schema.cropPlantings.landParcelId,
        })
        .from(schema.cropPlantings)
        .where(
          and(
            eq(schema.cropPlantings.id, cropPlantingIdRaw),
            eq(schema.cropPlantings.farmId, farmId)
          )
        )
        .limit(1);
      if (!planting) {
        throw new Error("Selected planting was not found.");
      }
      cropPlantingId = planting.id;
      cropCatalogId = planting.cropCatalogId;
      if (!landParcelId) {
        landParcelId = planting.landParcelId;
      }
    } else if (cropCatalogIdRaw && cropCatalogIdRaw !== "none") {
      const [catalogRow] = await db
        .select({ id: schema.cropCatalog.id })
        .from(schema.cropCatalog)
        .where(
          and(
            eq(schema.cropCatalog.id, cropCatalogIdRaw),
            eq(schema.cropCatalog.farmId, farmId)
          )
        )
        .limit(1);
      if (!catalogRow) {
        throw new Error("Selected crop was not found.");
      }
      cropCatalogId = catalogRow.id;
    }
    if (!cropPlantingId && !cropCatalogId) {
      throw new Error("Choose a crop or planting.");
    }
  } else if (enterpriseType === "livestock") {
    if (livestockGroupIdRaw && livestockGroupIdRaw !== "none") {
      const [group] = await db
        .select({
          id: schema.livestockGroups.id,
          species: schema.livestockGroups.species,
        })
        .from(schema.livestockGroups)
        .where(
          and(
            eq(schema.livestockGroups.id, livestockGroupIdRaw),
            eq(schema.livestockGroups.farmId, farmId)
          )
        )
        .limit(1);
      if (!group) {
        throw new Error("Selected animal or group was not found.");
      }
      livestockGroupId = group.id;
      livestockSpecies = group.species;
    } else {
      livestockSpecies = normalizeLivestockSpecies(livestockSpeciesRaw);
    }
    if (!livestockGroupId && !livestockSpecies) {
      throw new Error("Choose an animal type or group.");
    }
  }

  const accounts = await ensureFarmChartOfAccounts(farmId);
  const preferredClassification =
    cropPlantingId || cropCatalogId
      ? "direct_cost_crop"
      : livestockGroupId || livestockSpecies
        ? "direct_cost_livestock"
        : OPERATING_EXPENSE_CATEGORIES.has(category)
          ? "operating_expense"
          : "overhead_expense";

  const targetAccount =
    accounts.find((a) => a.classification === preferredClassification) ||
    accounts.find((a) => a.classification === "overhead_expense") ||
    accounts[0];

  const roundedNet = Number(amountNet.toFixed(2));
  const taxAmount = Number((roundedNet * taxRate).toFixed(2));
  const totalGrossAmount = Number((roundedNet + taxAmount).toFixed(2));

  return {
    expenseDate,
    category,
    description,
    payeeName,
    supplierId,
    workerId,
    amountNet: roundedNet,
    taxRate,
    taxAmount,
    totalGrossAmount,
    paymentMethod: paymentMethod || "Cash",
    status,
    referenceNumber: referenceNumber || null,
    notes: notes || null,
    landParcelId,
    cropPlantingId,
    cropCatalogId,
    livestockGroupId,
    livestockSpecies,
    accountId: targetAccount.id,
  };
}

export async function createFarmExpenseAction(formData: FormData) {
  const { farm, user, memberPermissions } = await requireAuthorizedFarmContext(
    readRequestedFarmId(formData)
  );
  if (!hasPermission(memberPermissions, "finances:write")) {
    throw new Error(
      "Unauthorized: You do not have permission to record expenses."
    );
  }
  const resolved = await parseAndResolveFarmExpenseInput(farm.id, formData);
  const expenseId = `exp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  await db.insert(schema.farmExpenses).values({
    id: expenseId,
    farmId: farm.id,
    ...resolved,
    recordedBy: user.id,
  });

  invalidateFarmCache(farm.id);
  revalidateExpensePaths(
    farm.id,
    resolved.cropPlantingId,
    resolved.livestockGroupId,
    [resolved.supplierId]
  );
}

export async function updateFarmExpenseAction(formData: FormData) {
  const { farm, memberPermissions } = await requireAuthorizedFarmContext(
    readRequestedFarmId(formData)
  );
  if (!hasPermission(memberPermissions, "finances:write")) {
    throw new Error(
      "Unauthorized: You do not have permission to update expenses."
    );
  }
  const expenseId = String(formData.get("expenseId") || "").trim();
  if (!expenseId) {
    throw new Error("Expense ID is required.");
  }

  const [existing] = await db
    .select({
      id: schema.farmExpenses.id,
      supplierId: schema.farmExpenses.supplierId,
      cropPlantingId: schema.farmExpenses.cropPlantingId,
      livestockGroupId: schema.farmExpenses.livestockGroupId,
    })
    .from(schema.farmExpenses)
    .where(
      and(
        eq(schema.farmExpenses.id, expenseId),
        eq(schema.farmExpenses.farmId, farm.id)
      )
    )
    .limit(1);

  if (!existing) {
    throw new Error("Expense was not found.");
  }

  const resolved = await parseAndResolveFarmExpenseInput(farm.id, formData, {
    allowCancelled: true,
  });

  await db
    .update(schema.farmExpenses)
    .set(resolved)
    .where(
      and(
        eq(schema.farmExpenses.id, expenseId),
        eq(schema.farmExpenses.farmId, farm.id)
      )
    );

  invalidateFarmCache(farm.id);
  revalidateExpensePaths(
    farm.id,
    existing.cropPlantingId,
    existing.livestockGroupId,
    [existing.supplierId, resolved.supplierId]
  );
  if (
    resolved.cropPlantingId &&
    resolved.cropPlantingId !== existing.cropPlantingId
  ) {
    revalidateExpensePaths(farm.id, resolved.cropPlantingId, null);
  }
  if (
    resolved.livestockGroupId &&
    resolved.livestockGroupId !== existing.livestockGroupId
  ) {
    revalidateExpensePaths(farm.id, null, resolved.livestockGroupId);
  }
}

export async function updateFarmExpenseStatusAction(
  expenseId: string,
  status: "draft" | "unpaid" | "paid" | "cancelled",
  farmId?: string
) {
  const { farm, memberPermissions } = await requireAuthorizedFarmContext(
    farmId
  );
  if (!hasPermission(memberPermissions, "finances:write")) {
    throw new Error(
      "Unauthorized: You do not have permission to update expenses."
    );
  }
  if (!expenseId || !EXPENSE_STATUS_SET.has(status)) return;

  const [existing] = await db
    .select({
      id: schema.farmExpenses.id,
      supplierId: schema.farmExpenses.supplierId,
      cropPlantingId: schema.farmExpenses.cropPlantingId,
      livestockGroupId: schema.farmExpenses.livestockGroupId,
    })
    .from(schema.farmExpenses)
    .where(
      and(
        eq(schema.farmExpenses.id, expenseId),
        eq(schema.farmExpenses.farmId, farm.id)
      )
    )
    .limit(1);

  if (!existing) return;

  await db
    .update(schema.farmExpenses)
    .set({ status })
    .where(
      and(
        eq(schema.farmExpenses.id, expenseId),
        eq(schema.farmExpenses.farmId, farm.id)
      )
    );

  invalidateFarmCache(farm.id);
  revalidateExpensePaths(
    farm.id,
    existing.cropPlantingId,
    existing.livestockGroupId,
    [existing.supplierId]
  );
}

export async function deleteFarmExpenseAction(formData: FormData) {
  const { farm, memberPermissions } = await requireAuthorizedFarmContext(
    readRequestedFarmId(formData)
  );
  if (!hasPermission(memberPermissions, "finances:write")) {
    throw new Error(
      "Unauthorized: You do not have permission to delete expenses."
    );
  }
  const expenseId = String(formData.get("expenseId") || "").trim();
  if (!expenseId) return;

  const [existing] = await db
    .select({
      id: schema.farmExpenses.id,
      supplierId: schema.farmExpenses.supplierId,
      cropPlantingId: schema.farmExpenses.cropPlantingId,
      livestockGroupId: schema.farmExpenses.livestockGroupId,
    })
    .from(schema.farmExpenses)
    .where(
      and(
        eq(schema.farmExpenses.id, expenseId),
        eq(schema.farmExpenses.farmId, farm.id)
      )
    )
    .limit(1);

  if (!existing) return;

  await db
    .delete(schema.farmExpenses)
    .where(
      and(
        eq(schema.farmExpenses.id, expenseId),
        eq(schema.farmExpenses.farmId, farm.id)
      )
    );

  invalidateFarmCache(farm.id);
  revalidateExpensePaths(
    farm.id,
    existing.cropPlantingId,
    existing.livestockGroupId,
    [existing.supplierId]
  );
}

