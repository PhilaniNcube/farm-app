import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { hasPermission } from "@/lib/permissions";
import { getCachedSupplierDetail } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DeleteExpenseButton,
  EditExpenseDialog,
  EditSupplierDialog,
  ExpenseStatusSelector,
  RecordExpenseDialog,
  SupplierStatusToggleButton,
} from "@/components/finance-dialogs";
import { UploadReceiptDialog } from "@/components/storage-upload-dialog";
import { DeletePurchaseButton } from "@/components/delete-purchase-button";
import { formatCurrency, formatDate, plural } from "@/lib/utils";
import {
  expenseCategoryLabels,
  expenseStatusLabels,
  plainLabel,
  purchaseStatusLabels,
  supplierCategoryLabels,
} from "@/lib/labels";

function KpiTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="flex flex-col justify-between gap-2 border border-line bg-paper p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="text-2xl font-bold tracking-tight tabular-nums text-ink-strong">
        {value}
      </p>
      <p className="text-xs leading-relaxed text-muted">{detail}</p>
    </div>
  );
}

async function CachedSupplierDetailContent({
  params,
}: {
  params: Promise<{ tenant_id: string; supplier_id: string }>;
}) {
  const { tenant_id, supplier_id } = await params;
  const { farm, memberRole, memberPermissions } =
    await getActiveTenantContext(tenant_id);
  const data = await getCachedSupplierDetail(farm.id, supplier_id);

  if (!data) {
    notFound();
  }

  const currency = farm.currency || "ZAR";
  const canWriteFinances = hasPermission(memberPermissions, "finances:write");
  const canWritePurchases =
    hasPermission(memberPermissions, "storage:write") || canWriteFinances;
  const canManageSuppliers = canWriteFinances || canWritePurchases;
  const canDeletePurchase = memberRole === "owner" || memberRole === "admin";
  const { supplier, summary } = data;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/dashboard/${farm.id}/suppliers`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted underline-offset-4 hover:text-ink-strong hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All suppliers
        </Link>
      </div>

      <section className="flex flex-col gap-4 border border-line bg-paper p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs text-muted">
            {plainLabel(supplierCategoryLabels, supplier.category)} ·{" "}
            {supplier.isActive ? "Active" : "Inactive"}
            {supplier.accountNumber ? ` · Account ${supplier.accountNumber}` : ""}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
            {supplier.name}
          </h1>
          {supplier.phone && (
            <p className="text-xs text-muted">{supplier.phone}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageSuppliers && (
            <>
              <EditSupplierDialog supplier={supplier} variant="button" />
              <SupplierStatusToggleButton
                supplierId={supplier.id}
                isActive={supplier.isActive}
              />
            </>
          )}
          {canWriteFinances && (
            <RecordExpenseDialog
              currency={currency}
              cropOptions={data.cropOptions}
              cropPlantings={data.cropPlantings}
              livestockGroups={data.livestockGroups}
              workers={data.workerOptions}
              suppliers={data.supplierOptions}
              parcels={data.parcelOptions}
              defaultPayeeType="supplier"
              defaultSupplierId={supplier.id}
            />
          )}
          {canWritePurchases && (
            <UploadReceiptDialog
              currency={currency}
              cropOptions={data.cropOptions}
              cropPlantings={data.cropPlantings}
              livestockGroups={data.livestockGroups}
              suppliers={data.supplierOptions}
              defaultSupplierId={supplier.id}
            />
          )}
        </div>
      </section>

      <section
        aria-label="Supplier summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiTile
          label="Total spend (net)"
          value={formatCurrency(summary.totalSpendNet, currency)}
          detail={`Gross ${formatCurrency(summary.totalSpendGross, currency)}`}
        />
        <KpiTile
          label="Purchases (net)"
          value={formatCurrency(summary.purchaseSpendNet, currency)}
          detail={plural(
            summary.purchaseCount,
            "active purchase",
            "active purchases"
          )}
        />
        <KpiTile
          label="General expenses (net)"
          value={formatCurrency(summary.expenseSpendNet, currency)}
          detail={plural(
            summary.expenseCount,
            "active expense",
            "active expenses"
          )}
        />
        <KpiTile
          label="Latest activity"
          value={
            summary.lastActivityDate
              ? formatDate(summary.lastActivityDate)
              : "—"
          }
          detail={plural(
            summary.purchaseCount + summary.expenseCount,
            "total active record",
            "total active records"
          )}
        />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Supplier details</CardTitle>
          <CardDescription>
            Contact details, account reference and notes for this vendor.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-muted">Type</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {plainLabel(supplierCategoryLabels, supplier.category)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Account number</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {supplier.accountNumber || "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Phone</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {supplier.phone || "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Status</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {supplier.isActive ? "Active" : "Inactive"}
              </dd>
            </div>
            {supplier.notes && (
              <div className="sm:col-span-2 lg:col-span-4">
                <dt className="text-muted">Notes</dt>
                <dd className="mt-0.5 text-ink-strong">{supplier.notes}</dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>

      <Tabs defaultValue="activity">
        <TabsList>
          <TabsTrigger value="activity">
            All activity ({data.activities.length})
          </TabsTrigger>
          <TabsTrigger value="purchases">
            Purchases ({data.purchases.length})
          </TabsTrigger>
          <TabsTrigger value="expenses">
            General expenses ({data.expenses.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardHeader className="border-b border-line">
              <CardTitle>Activity history</CardTitle>
              <CardDescription>
                Every purchase invoice and general expense recorded with{" "}
                {supplier.name}.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              {data.activities.length === 0 ? (
                <p className="text-sm text-muted">
                  No purchases or expenses have been recorded with{" "}
                  {supplier.name} yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line-strong text-xs font-medium text-muted">
                        <th scope="col" className="py-2 pe-4 text-start">
                          Date
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Type
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Description
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Linked to
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Status
                        </th>
                        <th scope="col" className="py-2 pe-4 text-end">
                          Net amount
                        </th>
                        <th scope="col" className="py-2 text-end">
                          <span className="sr-only">Receipt</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.activities.map((item) => (
                        <tr
                          key={item.id}
                          className={`border-b border-line last:border-b-0 ${item.isCancelled ? "opacity-50" : ""}`}
                        >
                          <td className="whitespace-nowrap py-3 pe-4 text-xs text-muted">
                            {formatDate(item.date)}
                          </td>
                          <td className="py-3 pe-4 text-xs text-muted">
                            {item.categoryLabel}
                          </td>
                          <td className="py-3 pe-4">
                            <span className="font-medium text-ink-strong">
                              {item.description}
                            </span>
                            {(item.reference || item.paymentMethod) && (
                              <span className="block text-xs text-muted">
                                {[item.reference, item.paymentMethod]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pe-4 text-xs text-muted">
                            {item.cropPlantingId ? (
                              <Link
                                href={`/dashboard/${farm.id}/crops/${item.cropPlantingId}`}
                                className="underline-offset-4 hover:text-ink-strong hover:underline"
                              >
                                {item.linkedLabel}
                              </Link>
                            ) : item.livestockGroupId ? (
                              <Link
                                href={`/dashboard/${farm.id}/livestock/${item.livestockGroupId}`}
                                className="underline-offset-4 hover:text-ink-strong hover:underline"
                              >
                                {item.linkedLabel}
                              </Link>
                            ) : (
                              <span>{item.linkedLabel}</span>
                            )}
                          </td>
                          <td className="py-3 pe-4 text-xs text-ink">
                            {item.kind === "purchase"
                              ? plainLabel(purchaseStatusLabels, item.status)
                              : plainLabel(expenseStatusLabels, item.status)}
                          </td>
                          <td className="whitespace-nowrap py-3 pe-4 text-end">
                            <span className="font-medium tabular-nums text-ink-strong">
                              {formatCurrency(item.amountNet, currency)}
                            </span>
                            {item.taxAmount > 0 && (
                              <span className="block text-xs tabular-nums text-muted">
                                Gross{" "}
                                {formatCurrency(item.totalGrossAmount, currency)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-end">
                            {item.receiptImageUrl && (
                              <a
                                href={item.receiptImageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex h-7 w-7 items-center justify-center text-muted hover:bg-surface-strong hover:text-ink-strong"
                                title="View receipt"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span className="sr-only">View receipt</span>
                              </a>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="purchases" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle>Purchases ({data.purchases.length})</CardTitle>
                <CardDescription>
                  Supplier invoices and receipts recorded under Purchases.
                </CardDescription>
              </div>
              {canWritePurchases && (
                <UploadReceiptDialog
                  currency={currency}
                  cropOptions={data.cropOptions}
                  cropPlantings={data.cropPlantings}
                  livestockGroups={data.livestockGroups}
                  suppliers={data.supplierOptions}
                  defaultSupplierId={supplier.id}
                />
              )}
            </CardHeader>
            <CardContent className="pt-5">
              {data.purchases.length === 0 ? (
                <p className="text-sm text-muted">
                  No purchases recorded from {supplier.name} yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line-strong text-xs font-medium text-muted">
                        <th scope="col" className="py-2 pe-4 text-start">
                          Date
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Invoice &amp; items
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Status
                        </th>
                        <th scope="col" className="py-2 pe-4 text-end">
                          Net / Gross
                        </th>
                        <th scope="col" className="py-2 text-end">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.purchases.map((pur) => (
                        <tr
                          key={pur.id}
                          className={`border-b border-line last:border-b-0 ${pur.isCancelled ? "opacity-50" : ""}`}
                        >
                          <td className="whitespace-nowrap py-3 pe-4 text-xs text-muted">
                            {formatDate(pur.purchaseDate)}
                          </td>
                          <td className="py-3 pe-4">
                            <span className="font-medium text-ink-strong">
                              {pur.invoiceNumber || "No invoice number"}
                            </span>
                            <span className="block text-xs text-muted">
                              {pur.lineSummary}
                            </span>
                          </td>
                          <td className="py-3 pe-4 text-xs text-ink">
                            {plainLabel(purchaseStatusLabels, pur.status)}
                          </td>
                          <td className="whitespace-nowrap py-3 pe-4 text-end">
                            <span className="font-medium tabular-nums text-ink-strong">
                              {formatCurrency(pur.amountNet, currency)}
                            </span>
                            <span className="block text-xs tabular-nums text-muted">
                              Gross{" "}
                              {formatCurrency(pur.totalGrossAmount, currency)}
                            </span>
                          </td>
                          <td className="py-3 text-end">
                            <div className="inline-flex items-center gap-1.5">
                              {pur.receiptImageUrl && (
                                <a
                                  href={pur.receiptImageUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex h-7 w-7 items-center justify-center text-muted hover:bg-surface-strong hover:text-ink-strong"
                                  title="View receipt"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  <span className="sr-only">View receipt</span>
                                </a>
                              )}
                              {canDeletePurchase && (
                                <DeletePurchaseButton
                                  purchaseId={pur.id}
                                  vendorName={pur.vendorName}
                                  invoiceNumber={pur.invoiceNumber}
                                  totalGrossLabel={formatCurrency(
                                    pur.totalGrossAmount,
                                    currency
                                  )}
                                  lineCount={pur.lineCount}
                                />
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expenses" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle>General expenses ({data.expenses.length})</CardTitle>
                <CardDescription>
                  General and ad-hoc expenses paid to {supplier.name}.
                </CardDescription>
              </div>
              {canWriteFinances && (
                <RecordExpenseDialog
                  currency={currency}
                  cropOptions={data.cropOptions}
                  cropPlantings={data.cropPlantings}
                  livestockGroups={data.livestockGroups}
                  workers={data.workerOptions}
                  suppliers={data.supplierOptions}
                  parcels={data.parcelOptions}
                  defaultPayeeType="supplier"
                  defaultSupplierId={supplier.id}
                />
              )}
            </CardHeader>
            <CardContent className="pt-5">
              {data.expenses.length === 0 ? (
                <p className="text-sm text-muted">
                  No general expenses recorded for {supplier.name} yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line-strong text-xs font-medium text-muted">
                        <th scope="col" className="py-2 pe-4 text-start">
                          Date
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Category &amp; description
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Allocated to
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Status
                        </th>
                        <th scope="col" className="py-2 pe-4 text-end">
                          Net amount
                        </th>
                        {canWriteFinances && (
                          <th scope="col" className="py-2 text-end">
                            <span className="sr-only">Actions</span>
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {data.expenses.map((exp) => (
                        <tr
                          key={exp.id}
                          className={`border-b border-line last:border-b-0 ${exp.isCancelled ? "opacity-50" : ""}`}
                        >
                          <td className="whitespace-nowrap py-3 pe-4 text-xs text-muted">
                            {formatDate(exp.expenseDate)}
                          </td>
                          <td className="py-3 pe-4">
                            <span className="block text-xs text-muted">
                              {plainLabel(expenseCategoryLabels, exp.category)}
                              {exp.referenceNumber
                                ? ` · ${exp.referenceNumber}`
                                : ""}
                            </span>
                            <span className="font-medium text-ink-strong">
                              {exp.description}
                            </span>
                            {exp.notes && (
                              <span className="block text-xs text-muted">
                                {exp.notes}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pe-4 text-xs">
                            <span className="font-medium text-ink-strong">
                              {exp.unitLabel}
                            </span>
                            {exp.linkedTargetLabel &&
                              (exp.cropPlantingId ? (
                                <Link
                                  href={`/dashboard/${farm.id}/crops/${exp.cropPlantingId}`}
                                  className="block text-muted underline-offset-4 hover:text-ink-strong hover:underline"
                                >
                                  {exp.linkedTargetLabel}
                                </Link>
                              ) : exp.livestockGroupId ? (
                                <Link
                                  href={`/dashboard/${farm.id}/livestock/${exp.livestockGroupId}`}
                                  className="block text-muted underline-offset-4 hover:text-ink-strong hover:underline"
                                >
                                  {exp.linkedTargetLabel}
                                </Link>
                              ) : (
                                <span className="block text-muted">
                                  {exp.linkedTargetLabel}
                                </span>
                              ))}
                            {exp.parcelName && !exp.cropPlantingId && (
                              <span className="block text-muted">
                                {exp.parcelName}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pe-4">
                            {canWriteFinances ? (
                              <ExpenseStatusSelector
                                expenseId={exp.id}
                                currentStatus={exp.status}
                              />
                            ) : (
                              <span className="text-xs text-ink">
                                {plainLabel(expenseStatusLabels, exp.status)}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap py-3 pe-4 text-end">
                            <span className="font-medium tabular-nums text-ink-strong">
                              {formatCurrency(exp.amountNet, currency)}
                            </span>
                            {exp.taxAmount > 0 && (
                              <span className="block text-xs tabular-nums text-muted">
                                Gross{" "}
                                {formatCurrency(exp.totalGrossAmount, currency)}
                              </span>
                            )}
                          </td>
                          {canWriteFinances && (
                            <td className="py-3 text-end">
                              <div className="inline-flex items-center gap-1">
                                <EditExpenseDialog
                                  expense={exp}
                                  currency={currency}
                                  cropOptions={data.cropOptions}
                                  cropPlantings={data.cropPlantings}
                                  livestockGroups={data.livestockGroups}
                                  workers={data.workerOptions}
                                  suppliers={data.supplierOptions}
                                  parcels={data.parcelOptions}
                                />
                                <DeleteExpenseButton expenseId={exp.id} />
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
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function SupplierDetailPage({
  params,
}: {
  params: Promise<{ tenant_id: string; supplier_id: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-28 w-full" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <CachedSupplierDetailContent params={params} />
    </React.Suspense>
  );
}
