import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db, schema } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { eq, inArray } from "drizzle-orm";
import { getRolePermissions } from "./permissions";

export const ACTIVE_FARM_COOKIE = "farm_os_active_org_id";
export const ACTIVE_USER_COOKIE = "farm_os_active_user_id";

export const DEMO_FARM_IDS = ["farm_highveld", "farm_karoo"];
export const DEMO_USER_IDS = [
  "usr_owner_pieter",
  "usr_agro_thandiwe",
  "usr_mgr_sipho",
];
export const DEMO_DOMAINS = ["@highveldheritage.co.za"];

export function isDemoEnabled(): boolean {
  return (
    process.env.ENABLE_DEMO === "true" ||
    process.env.NEXT_PUBLIC_ENABLE_DEMO === "true"
  );
}

function parseMemberPermissions(
  role: string,
  rawPermissions: string | null | undefined
): string[] {
  if (rawPermissions) {
    try {
      const parsed = JSON.parse(rawPermissions);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((p): p is string => typeof p === "string");
      }
    } catch {
      // Fall back to role defaults below (never farm:admin)
    }
  }
  return getRolePermissions(role);
}

/**
 * Strict tenant + membership resolver for Server Actions and Route Handlers.
 * Fails closed by throwing instead of redirecting or falling back to another farm.
 */
export async function requireAuthorizedFarmContext(
  requestedFarmId?: string | null
) {
  if (isDemoEnabled()) {
    await ensureSeeded();
  }

  let sessionUser: any = null;
  try {
    const reqHeaders = await headers();
    const sessionData = await auth.api.getSession({
      headers: reqHeaders,
    });
    if (sessionData?.user?.id) {
      sessionUser = sessionData.user;
    }
  } catch {
    // Session retrieval error
  }

  if (!isDemoEnabled() && !sessionUser) {
    throw new Error("Unauthorized: Please sign in.");
  }

  let activeUserId = sessionUser?.id;
  if (!activeUserId && isDemoEnabled()) {
    const cookieStore = await cookies();
    activeUserId =
      cookieStore.get(ACTIVE_USER_COOKIE)?.value || "usr_owner_pieter";
  }

  const dbUsers = activeUserId
    ? await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.id, activeUserId))
    : [];
  const currentUser = dbUsers[0] || sessionUser;

  if (!currentUser?.id) {
    throw new Error("Unauthorized: Please sign in.");
  }

  const userMemberships = await db
    .select()
    .from(schema.member)
    .where(eq(schema.member.userId, currentUser.id));

  const connectedOrgIds = userMemberships.map((m) => m.organizationId);
  let allFarms: any[] = [];
  if (connectedOrgIds.length > 0) {
    allFarms = await db
      .select()
      .from(schema.organization)
      .where(inArray(schema.organization.id, connectedOrgIds));
  }

  if (!isDemoEnabled()) {
    allFarms = allFarms.filter((f) => {
      if (DEMO_FARM_IDS.includes(f.id)) return false;
      try {
        const meta = JSON.parse(f.metadata || "{}");
        if (meta?.isDemo) return false;
      } catch {}
      return true;
    });
  }

  const trimmedRequested = (requestedFarmId || "").trim();
  let currentFarm: any;
  if (trimmedRequested) {
    currentFarm = allFarms.find((f) => f.id === trimmedRequested);
    if (!currentFarm) {
      throw new Error("Unauthorized: You do not have access to this farm.");
    }
  } else {
    const cookieStore = await cookies();
    const cookieFarmId = cookieStore.get(ACTIVE_FARM_COOKIE)?.value;
    currentFarm = allFarms.find((f) => f.id === cookieFarmId) || allFarms[0];
  }

  if (!currentFarm) {
    throw new Error("Unauthorized: No authorized farm found.");
  }

  const currentMember = userMemberships.find(
    (m) => m.organizationId === currentFarm.id
  );
  if (!currentMember) {
    throw new Error("Unauthorized: You are not a member of this farm.");
  }

  const memberRole = currentMember.role;
  const memberPermissions = parseMemberPermissions(
    memberRole,
    currentMember.permissions
  );

  return {
    farm: currentFarm,
    allFarms,
    user: currentUser,
    memberRole,
    memberPermissions,
  };
}

export async function getActiveTenantContext(overrideFarmId?: string) {
  if (isDemoEnabled()) {
    await ensureSeeded();
  }

  // 1. Retrieve authenticated Better Auth session
  let sessionUser: any = null;
  try {
    const reqHeaders = await headers();
    const sessionData = await auth.api.getSession({
      headers: reqHeaders,
    });
    if (sessionData?.user?.id) {
      sessionUser = sessionData.user;
    }
  } catch {
    // Session retrieval error
  }

  // If demo is disabled and user is not authenticated, redirect to /login
  if (!isDemoEnabled() && !sessionUser) {
    redirect("/login");
  }

  // In demo mode without session, allow demo fallback user
  let activeUserId = sessionUser?.id;
  if (!activeUserId && isDemoEnabled()) {
    const cookieStore = await cookies();
    activeUserId = cookieStore.get(ACTIVE_USER_COOKIE)?.value || "usr_owner_pieter";
  }

  // 2. Resolve user record
  const dbUsers = activeUserId
    ? await db.select().from(schema.user).where(eq(schema.user.id, activeUserId))
    : [];
  let currentUser = dbUsers[0] || sessionUser;

  if (!currentUser) {
    if (!isDemoEnabled()) {
      redirect("/login");
    }
    // Fallback in demo
    const allUsers = await db.select().from(schema.user);
    currentUser = allUsers[0];
  }

  if (!currentUser) {
    redirect("/login");
  }

  // 3. Resolve user's connected farms via membership table (Strict Tenant Isolation)
  let userMemberships = await db
    .select()
    .from(schema.member)
    .where(eq(schema.member.userId, currentUser.id));

  let connectedOrgIds = userMemberships.map((m) => m.organizationId);

  let allFarms: any[] = [];
  if (connectedOrgIds.length > 0) {
    allFarms = await db
      .select()
      .from(schema.organization)
      .where(inArray(schema.organization.id, connectedOrgIds));
  }

  // If demo is disabled, filter out demo tenants
  if (!isDemoEnabled()) {
    allFarms = allFarms.filter((f) => {
      if (DEMO_FARM_IDS.includes(f.id)) return false;
      try {
        const meta = JSON.parse(f.metadata || "{}");
        if (meta?.isDemo) return false;
      } catch {}
      return true;
    });
  }

  // 4. Auto-initialize an initial farm property if authenticated user has no farms yet
  if (allFarms.length === 0 && currentUser?.id) {
    const defaultFarmId = `farm_${Date.now()}`;
    const farmName = `${currentUser.name || "Enterprise"} Farm`;
    const farmSlug = `${(currentUser.name || "farm")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-${Math.floor(100 + Math.random() * 900)}`;

    await db.insert(schema.organization).values({
      id: defaultFarmId,
      name: farmName,
      slug: farmSlug,
      currency: "ZAR",
      timezone: "Africa/Johannesburg",
      legalEntityName: farmName,
      metadata: JSON.stringify({ createdVia: "Auto Farm Setup" }),
    });

    const newMembershipId = `mem_${Date.now()}`;
    await db.insert(schema.member).values({
      id: newMembershipId,
      organizationId: defaultFarmId,
      userId: currentUser.id,
      role: "owner",
      permissions: JSON.stringify(getRolePermissions("owner")),
    });

    const newFarm = {
      id: defaultFarmId,
      name: farmName,
      slug: farmSlug,
      logo: null,
      currency: "ZAR",
      timezone: "Africa/Johannesburg",
      legalEntityName: farmName,
      metadata: "{}",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    allFarms.push(newFarm);
    userMemberships.push({
      id: newMembershipId,
      organizationId: defaultFarmId,
      userId: currentUser.id,
      role: "owner",
      permissions: JSON.stringify(getRolePermissions("owner")),
      createdAt: new Date().toISOString(),
    });
  }

  // 5. SECURITY CHECK: Verify that the user is connected to the requested farm
  if (overrideFarmId) {
    const isConnected = allFarms.some((f) => f.id === overrideFarmId);
    if (!isConnected) {
      // Cross-tenant access attempt blocked! Redirect to user's authorized farm
      if (allFarms.length > 0) {
        redirect(`/dashboard/${allFarms[0].id}`);
      } else {
        redirect("/login");
      }
    }
  }

  // 6. Select current active farm
  const cookieStore = await cookies();
  const cookieFarmId = cookieStore.get(ACTIVE_FARM_COOKIE)?.value;

  const currentFarm =
    allFarms.find((f) => f.id === (overrideFarmId || cookieFarmId)) ||
    allFarms[0];

  if (!currentFarm) {
    redirect("/login");
  }

  // 7. Resolve membership role & permissions for current user in current farm
  const currentMember = userMemberships.find(
    (m) => m.organizationId === currentFarm.id
  );
  if (!currentMember) {
    redirect("/login");
  }

  const memberRole = currentMember.role;
  const memberPermissions = parseMemberPermissions(
    memberRole,
    currentMember.permissions
  );

  // 8. Fetch users belonging ONLY to current farm (tenant-scoped workforce/identity)
  const farmMembers = await db
    .select()
    .from(schema.member)
    .where(eq(schema.member.organizationId, currentFarm.id));

  const farmUserIds = farmMembers.map((m) => m.userId);

  let farmUsers: any[] = [];
  if (farmUserIds.length > 0) {
    farmUsers = await db
      .select()
      .from(schema.user)
      .where(inArray(schema.user.id, farmUserIds));
  }

  if (!farmUsers.some((u) => u.id === currentUser.id)) {
    farmUsers.push(currentUser);
  }

  return {
    farm: currentFarm,
    allFarms,
    user: currentUser,
    allUsers: farmUsers,
    memberRole,
    memberPermissions,
  };
}
