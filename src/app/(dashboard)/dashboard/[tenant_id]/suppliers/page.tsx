import * as React from "react";
import Link from "next/link";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { hasPermission } from "@/lib/permissions";
import { getCachedSuppliers } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CreateSupplierDialog,
  EditSupplierDialog,
  SupplierStatusToggleButton,
} from "@/components/finance-dialogs";
import { formatCurrency, formatDate, plural } from "@/lib/utils";
import { plainLabel, supplierCategoryLabels } from "@/lib/labels";

async function CachedSuppliersContent({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  const resolvedParams = (await params) || ({} as { tenant_id?: string });
  const { farm, memberPermissions } = await getActiveTenantContext(
    resolvedParams.tenant_id
  );
  const canManageSuppliers =
    hasPermission(memberPermissions, "finances:write") ||
    hasPermission(memberPermissions, "storage:write");
  const { suppliers, summary } = await getCachedSuppliers(farm.id);
  const currency = farm.currency || "ZAR";

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(summary.activeCount, "active supplier", "active suppliers")}
          </span>
          {summary.totalCount > summary.activeCount && (
            <>
              {" "}
              ({summary.totalCount - summary.activeCount} inactive)
            </>
          )}
          ,{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(summary.totalActivities, "record", "records")}
          </span>{" "}
          total, and{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {formatCurrency(summary.totalSpendNet, currency)}
          </span>{" "}
          net spend recorded.
        </p>

        {canManageSuppliers && <CreateSupplierDialog />}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Supplier directory</CardTitle>
          <CardDescription>
            Fuel stations, co-ops, hardware stores and service businesses used
            across purchases and general expenses. Click a supplier to view all
            activity.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {suppliers.length === 0 ? (
            <div className="flex flex-col items-start gap-3 border border-dashed border-line-strong p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink-strong">
                  No regular suppliers saved yet.
                </p>
                <p className="text-xs leading-relaxed text-muted">
                  Add your regular fuel station, co-op, hardware store or
                  mechanic here, or save them when recording an expense or
                  purchase.
                </p>
              </div>
              {canManageSuppliers && (
                <CreateSupplierDialog
                  buttonVariant="default"
                  buttonLabel="Add first supplier"
                />
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line-strong text-xs font-medium text-muted">
                    <th scope="col" className="py-2 pe-4 text-start">
                      Supplier
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Type
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Account &amp; phone
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Activity
                    </th>
                    <th scope="col" className="py-2 pe-4 text-end">
                      Total spend (net)
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Status
                    </th>
                    {canManageSuppliers && (
                      <th scope="col" className="py-2 text-end">
                        <span className="sr-only">Actions</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((sup) => (
                    <tr
                      key={sup.id}
                      className={`border-b border-line last:border-b-0 ${sup.isActive ? "" : "opacity-60"}`}
                    >
                      <td className="py-3 pe-4">
                        <Link
                          href={`/dashboard/${farm.id}/suppliers/${sup.id}`}
                          className="font-medium text-ink-strong underline-offset-4 hover:underline"
                        >
                          {sup.name}
                        </Link>
                        {sup.notes && (
                          <span className="block text-xs text-muted">
                            {sup.notes}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pe-4 text-xs text-muted">
                        {plainLabel(supplierCategoryLabels, sup.category)}
                      </td>
                      <td className="py-3 pe-4 text-xs text-muted">
                        {sup.accountNumber && (
                          <span className="block font-medium text-ink-strong">
                            {sup.accountNumber}
                          </span>
                        )}
                        <span>
                          {sup.phone || (sup.accountNumber ? "" : "—")}
                        </span>
                      </td>
                      <td className="py-3 pe-4 text-xs text-muted">
                        <span className="block text-ink-strong">
                          {plural(sup.purchaseCount, "purchase", "purchases")} ·{" "}
                          {plural(sup.expenseCount, "expense", "expenses")}
                        </span>
                        <span>
                          {sup.lastActivityDate
                            ? `Last ${formatDate(sup.lastActivityDate)}`
                            : "No activity yet"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 pe-4 text-end font-medium tabular-nums text-ink-strong">
                        {formatCurrency(sup.totalSpendNet, currency)}
                      </td>
                      <td className="py-3 pe-4 text-xs text-ink">
                        {sup.isActive ? "Active" : "Inactive"}
                      </td>
                      {canManageSuppliers && (
                        <td className="py-3 text-end">
                          <div className="inline-flex items-center gap-1.5">
                            <EditSupplierDialog supplier={sup} />
                            <SupplierStatusToggleButton
                              supplierId={sup.id}
                              isActive={sup.isActive}
                            />
                          </div>
                        </td>
                      )}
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

export default function SuppliersPage({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-line pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
          Suppliers
        </h1>
        <p className="text-sm text-muted">
          Regular vendors and service businesses across your purchases and
          general expenses.
        </p>
      </header>

      <React.Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        }
      >
        <CachedSuppliersContent params={params} />
      </React.Suspense>
    </div>
  );
}
