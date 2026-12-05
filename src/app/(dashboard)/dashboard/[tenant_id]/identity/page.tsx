import * as React from "react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { getCachedIdentityAndWorkers } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CreateFarmWorkerDialog,
  WorkerStatusToggleButton,
  InviteUserDialog,
} from "@/components/identity-dialogs";
import { PendingInvitationsList } from "@/components/pending-invitations-list";
import {
  permissionLabels,
  plainLabel,
  roleLabels,
  workerTypeLabels,
} from "@/lib/labels";
import { plural } from "@/lib/utils";

function roleLabel(role: string) {
  return plainLabel(roleLabels, role);
}

function permissionLabel(permission: string) {
  return plainLabel(permissionLabels, permission);
}

function workerTypeLabel(type: string) {
  return plainLabel(workerTypeLabels, type);
}

async function CachedIdentityContent({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  const resolvedParams = (await params) || ({} as { tenant_id?: string });
  const tenant_id = resolvedParams.tenant_id;
  const { farm } = await getActiveTenantContext(tenant_id);
  const data = await getCachedIdentityAndWorkers(farm.id);

  const pendingCount = (data.invitations || []).filter(
    (i) => i.status === "pending"
  ).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border border-line bg-paper p-5 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm text-muted">
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(data.members.length, "person with a login", "people with a login")}
          </span>
          {pendingCount > 0 && (
            <>
              ,{" "}
              <span className="font-semibold tabular-nums text-ink-strong">
                {plural(pendingCount, "invitation waiting", "invitations waiting")}
              </span>
            </>
          )}
          , and{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(data.workers.length, "field worker", "field workers")}
          </span>
          .
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <InviteUserDialog />
          <CreateFarmWorkerDialog />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>People with a login</CardTitle>
          <CardDescription>
            Owners, managers and agronomists who sign in to this farm, and what
            each of them can do
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <PendingInvitationsList invitations={data.invitations || []} />

          {data.members.length === 0 ? (
            <p className="text-sm text-muted">Nobody has a login yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line-strong text-xs font-medium text-muted">
                    <th scope="col" className="py-2 pe-4 text-start">
                      Name
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Role
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Phone
                    </th>
                    <th scope="col" className="py-2 text-start">
                      Can do
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.members.map((m) => (
                    <tr
                      key={m.id}
                      className="border-b border-line last:border-b-0"
                    >
                      <td className="py-3 pe-4">
                        <span className="font-medium text-ink-strong">
                          {m.user?.name || "Unnamed"}
                        </span>
                        <span className="block text-xs text-muted">
                          {m.user?.email}
                        </span>
                      </td>
                      <td className="py-3 pe-4 text-ink">
                        {roleLabel(m.role)}
                      </td>
                      <td className="py-3 pe-4 text-muted">
                        {m.user?.phoneNumber || "Not given"}
                      </td>
                      <td className="py-3">
                        <ul className="flex flex-wrap gap-1">
                          {(m.parsedPermissions.includes("farm:admin")
                            ? ["farm:admin"]
                            : m.parsedPermissions
                          ).map((perm) => (
                            <li
                              key={perm}
                              className="border border-line-strong bg-surface px-1.5 py-0.5 text-xs text-ink"
                            >
                              {permissionLabel(perm)}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Field workers and contractors</CardTitle>
          <CardDescription>
            People who work on the farm without a login. Their names are used
            when you record field work, treatments and moves.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.workers.length === 0 ? (
            <p className="text-sm text-muted">No field workers added yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line-strong text-xs font-medium text-muted">
                    <th scope="col" className="py-2 pe-4 text-start">
                      Name
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Type
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Company
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Status
                    </th>
                    <th scope="col" className="py-2 text-end">
                      <span className="sr-only">Change status</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.workers.map((w) => (
                    <tr
                      key={w.id}
                      className="border-b border-line last:border-b-0"
                    >
                      <td className="py-3 pe-4">
                        <span className="font-medium text-ink-strong">
                          {w.firstName} {w.lastName}
                        </span>
                        {w.employeeCode && (
                          <span className="block text-xs text-muted">
                            {w.employeeCode}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pe-4 text-ink">
                        {workerTypeLabel(w.workerType)}
                      </td>
                      <td className="py-3 pe-4 text-muted">
                        {w.organizationName || "Works for the farm"}
                      </td>
                      <td className="py-3 pe-4 text-ink">
                        {w.isActive ? "Active" : "Inactive"}
                      </td>
                      <td className="py-3 text-end">
                        <WorkerStatusToggleButton
                          workerId={w.id}
                          isActive={w.isActive}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function IdentityPage({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-line pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
          People
        </h1>
        <p className="text-sm text-muted">
          Everyone who works on the farm: the people with a login, and the field
          workers and contractors.
        </p>
      </header>

      <React.Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        }
      >
        <CachedIdentityContent params={params} />
      </React.Suspense>
    </div>
  );
}
