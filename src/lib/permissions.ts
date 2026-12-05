// ============================================================================
// AGRI-PULSE ROLE-BASED ACCESS CONTROL (RBAC) & PERMISSIONS SPECIFICATION
// ============================================================================

export type FarmRole = "owner" | "admin" | "manager" | "agronomist" | "member";

export type FarmPermission =
  | "farm:admin"
  | "parcels:read"
  | "parcels:write"
  | "crops:read"
  | "crops:write"
  | "livestock:read"
  | "livestock:write"
  | "workers:read"
  | "workers:write"
  | "storage:read"
  | "storage:write";

export const ROLE_PERMISSIONS: Record<FarmRole, FarmPermission[]> = {
  owner: [
    "farm:admin",
    "parcels:read",
    "parcels:write",
    "crops:read",
    "crops:write",
    "livestock:read",
    "livestock:write",
    "workers:read",
    "workers:write",
    "storage:read",
    "storage:write",
  ],
  admin: [
    "farm:admin",
    "parcels:read",
    "parcels:write",
    "crops:read",
    "crops:write",
    "livestock:read",
    "livestock:write",
    "workers:read",
    "workers:write",
    "storage:read",
    "storage:write",
  ],
  manager: [
    "parcels:read",
    "parcels:write",
    "crops:read",
    "crops:write",
    "livestock:read",
    "livestock:write",
    "workers:read",
    "workers:write",
    "storage:read",
    "storage:write",
  ],
  agronomist: [
    "parcels:read",
    "crops:read",
    "crops:write",
    "storage:read",
  ],
  member: [
    "parcels:read",
    "crops:read",
    "livestock:read",
    "storage:read",
  ],
};

/**
 * Returns the standard permissions array for a given role.
 * Fallback to 'member' role permissions if unrecognized.
 */
export function getRolePermissions(role: string): FarmPermission[] {
  const normalized = (role || "").toLowerCase().trim() as FarmRole;
  return ROLE_PERMISSIONS[normalized] ?? ROLE_PERMISSIONS.member;
}

/**
 * Helper to check whether a permission list satisfies a required permission.
 * 'farm:admin' grants universal bypass.
 */
export function hasPermission(
  userPermissions: string[],
  requiredPermission: FarmPermission
): boolean {
  if (userPermissions.includes("farm:admin")) return true;
  return userPermissions.includes(requiredPermission);
}

