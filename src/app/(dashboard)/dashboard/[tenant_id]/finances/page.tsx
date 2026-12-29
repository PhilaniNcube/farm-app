import * as React from "react";
import Link from "next/link";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { hasPermission } from "@/lib/permissions";
import { getCachedFarmFinances } from "@/lib/queries";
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
  AddSaleLineDialog,
  CreateSupplierDialog,
  DeleteExpenseButton,
  DeleteSaleLineButton,
  EditExpenseDialog,
  EditSupplierDialog,
  ExpenseStatusSelector,
  RecordExpenseDialog,
  RecordSaleDialog,
  SaleStatusSelector,
  SupplierStatusToggleButton,
} from "@/components/finance-dialogs";
import { FinancesLedgerFilter } from "@/components/finances-ledger-filter";
import { formatCurrency, formatDate, formatNumber, plural } from "@/lib/utils";
import {
  expenseCategoryLabels,
  expenseStatusLabels,
  plainLabel,
  saleSourceTypeLabels,
  saleStatusLabels,
  supplierCategoryLabels,
} from "@/lib/labels";
import type { EnterpriseSummary } from "@/lib/finance-rollup";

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

function formatScale(row: EnterpriseSummary) {
  if (row.unitType === "crop") {
    return `${formatNumber(row.allocatedHectares)} ha (${plural(row.plantingsCount, "planting", "plantings")})`;
  }
  if (row.unitType === "animal") {
    return `${formatNumber(row.headCount, 0)} head (${plural(row.livestockGroupsCount, "group", "groups")})`;
  }
  return "—";
}

function PnlRows({
  rows,
  currency,
}: {
  rows: EnterpriseSummary[];
  currency: string;
}) {
  return (
    <>
      {rows.map((row) => (
        <tr key={row.unitKey} className="border-b border-line last:border-b-0">
          <td className="py-3 pe-4">
            <span className="font-medium text-ink-strong">{row.name}</span>
          </td>
          <td className="py-3 pe-4 text-xs text-muted">
            {row.unitType === "crop"
              ? "Crop"
              : row.unitType === "animal"
                ? "Animals"
                : "Overhead"}
          </td>
          <td className="py-3 pe-4 text-xs text-muted">{formatScale(row)}</td>
          <td className="py-3 pe-4 text-end tabular-nums text-ink-strong">
            {formatCurrency(row.incomeNet, currency)}
          </td>
          <td className="py-3 pe-4 text-end tabular-nums text-muted">
            {formatCurrency(row.totalExpensesNet, currency)}
          </td>
          <td className="py-3 pe-4 text-end font-semibold tabular-nums text-ink-strong">
            {formatCurrency(row.netMarginNet, currency)}
          </td>
          <td className="py-3 text-end text-xs tabular-nums text-muted">
            {row.marginPercent !== null ? `${row.marginPercent}%` : "—"}
          </td>
        </tr>
      ))}
    </>
  );
}

async function CachedFinancesContent({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  const resolvedParams = (await params) || ({} as { tenant_id?: string });
  const tenant_id = resolvedParams.tenant_id;
  const { farm, memberPermissions } = await getActiveTenantContext(tenant_id);
  const canWriteFinances = hasPermission(memberPermissions, "finances:write");
  const canManageSuppliers =
    canWriteFinances || hasPermission(memberPermissions, "storage:write");
  const data = await getCachedFarmFinances(farm.id);

  const currency = farm.currency || "ZAR";
  const enterpriseCount =
    data.cropSummaries.length + data.animalSummaries.length;
  const hasOverheadActivity =
    data.overheadSummary.incomeNet > 0 ||
    data.overheadSummary.totalExpensesNet > 0;

  return (
    <div className="space-y-8">
      <section
        aria-label="Financial summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiTile
          label="Total income (net)"
          value={formatCurrency(data.farmTotals.totalIncomeNet, currency)}
          detail={plural(data.sales.length, "sale recorded", "sales recorded")}
        />
        <KpiTile
          label="Crop & animal costs (net)"
          value={formatCurrency(
            data.farmTotals.enterpriseExpensesNet,
            currency
          )}
          detail="Direct purchases, expenses & applied stock"
        />
        <KpiTile
          label="General overhead (net)"
          value={formatCurrency(data.farmTotals.overheadExpensesNet, currency)}
          detail="General expenses, labor & shared farm costs"
        />
        <KpiTile
          label="Net margin (net)"
          value={formatCurrency(data.farmTotals.netProfitNet, currency)}
          detail={`Stock on hand (${formatCurrency(data.farmTotals.stockOnHandValue, currency)}) held as asset until used`}
        />
      </section>

      <div className="flex flex-col gap-3 border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Tracking{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(data.cropSummaries.length, "crop", "crops")}
          </span>{" "}
          and{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(data.animalSummaries.length, "animal type", "animal types")}
          </span>{" "}
          automatically from your Crops and Livestock records.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {canWriteFinances && (
            <RecordExpenseDialog
              currency={currency}
              cropOptions={data.cropOptions}
              cropPlantings={data.cropPlantings}
              livestockGroups={data.livestockGroups}
              workers={data.workers}
              suppliers={data.supplierOptions}
              parcels={data.parcels}
            />
          )}
          <RecordSaleDialog
            currency={currency}
            cropOptions={data.cropOptions}
            cropPlantings={data.cropPlantings}
            livestockGroups={data.livestockGroups}
          />
        </div>
      </div>

      <Tabs defaultValue="pnl">
        <TabsList>
          <TabsTrigger value="pnl">Profit &amp; Loss</TabsTrigger>
          <TabsTrigger value="expenses">
            Expenses &amp; general costs ({data.expenses.length})
          </TabsTrigger>
          <TabsTrigger value="sales">
            Sales &amp; income ({data.sales.length})
          </TabsTrigger>
          <TabsTrigger value="suppliers">
            Suppliers ({data.suppliers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pnl" className="space-y-6">
          <Card>
            <CardHeader className="border-b border-line">
              <CardTitle>Profit &amp; Loss by crop and animal</CardTitle>
              <CardDescription>
                Every crop variety and animal species on your farm forms its own
                profit center. Stock bought into inventory is only charged as an
                expense when applied to a field or fed to animals.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              {enterpriseCount === 0 && !hasOverheadActivity ? (
                <p className="text-sm text-muted">
                  Add crops or livestock first, or record a purchase or sale to
                  see your Profit &amp; Loss breakdown.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line-strong text-xs font-medium text-muted">
                        <th scope="col" className="py-2 pe-4 text-start">
                          Crop / Animal
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Group
                        </th>
                        <th scope="col" className="py-2 pe-4 text-start">
                          Scale
                        </th>
                        <th scope="col" className="py-2 pe-4 text-end">
                          Income
                        </th>
                        <th scope="col" className="py-2 pe-4 text-end">
                          Expenses
                        </th>
                        <th scope="col" className="py-2 pe-4 text-end">
                          Net margin
                        </th>
                        <th scope="col" className="py-2 text-end">
                          Margin %
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.cropSummaries.length > 0 && (
                        <>
                          <tr className="border-b border-line bg-surface">
                            <td
                              colSpan={7}
                              className="py-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-muted"
                            >
                              Crops
                            </td>
                          </tr>
                          <PnlRows
                            rows={data.cropSummaries}
                            currency={currency}
                          />
                        </>
                      )}

                      {data.animalSummaries.length > 0 && (
                        <>
                          <tr className="border-b border-line bg-surface">
                            <td
                              colSpan={7}
                              className="py-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-muted"
                            >
                              Animals
                            </td>
                          </tr>
                          <PnlRows
                            rows={data.animalSummaries}
                            currency={currency}
                          />
                        </>
                      )}

                      {hasOverheadActivity && (
                        <>
                          <tr className="border-b border-line bg-surface">
                            <td
                              colSpan={7}
                              className="py-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-muted"
                            >
                              Shared farm overhead
                            </td>
                          </tr>
                          <PnlRows
                            rows={[data.overheadSummary]}
                            currency={currency}
                          />
                        </>
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-ink-strong bg-surface-strong font-semibold text-ink-strong">
                        <td className="py-3 pe-4" colSpan={3}>
                          Farm total (net of tax)
                        </td>
                        <td className="py-3 pe-4 text-end tabular-nums">
                          {formatCurrency(
                            data.farmTotals.totalIncomeNet,
                            currency
                          )}
                        </td>
                        <td className="py-3 pe-4 text-end tabular-nums">
                          {formatCurrency(
                            data.farmTotals.totalExpensesNet,
                            currency
                          )}
                        </td>
                        <td className="py-3 pe-4 text-end tabular-nums">
                          {formatCurrency(
                            data.farmTotals.netProfitNet,
                            currency
                          )}
                        </td>
                        <td className="py-3 text-end text-xs tabular-nums">
                          {data.farmTotals.totalIncomeNet > 0
                            ? `${Math.round((data.farmTotals.netProfitNet / data.farmTotals.totalIncomeNet) * 1000) / 10}%`
                            : "—"}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <FinancesLedgerFilter
            entries={data.ledgerEntries}
            unitOptions={data.allUnitOptions}
            currency={currency}
            farmId={farm.id}
          />
        </TabsContent>

        <TabsContent value="expenses" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle>General expenses &amp; ad-hoc costs</CardTitle>
                <CardDescription>
                  Seasonal workers, land clearing, contractor jobs, repairs,
                  utilities and other costs recorded directly without creating a
                  supplier purchase invoice.
                </CardDescription>
              </div>
              {canWriteFinances && (
                <RecordExpenseDialog
                  currency={currency}
                  cropOptions={data.cropOptions}
                  cropPlantings={data.cropPlantings}
                  livestockGroups={data.livestockGroups}
                  workers={data.workers}
                  suppliers={data.supplierOptions}
                  parcels={data.parcels}
                />
              )}
            </CardHeader>
            <CardContent className="pt-5">
              {data.expenses.length === 0 ? (
                <div className="flex flex-col items-start gap-3 border border-dashed border-line-strong p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-ink-strong">
                      No general expenses recorded yet.
                    </p>
                    <p className="text-xs leading-relaxed text-muted">
                      Record seasonal workers, land clearing, contractor jobs,
                      repairs and general costs directly here without creating a
                      purchase.
                    </p>
                  </div>
                  {canWriteFinances && (
                    <RecordExpenseDialog
                      currency={currency}
                      cropOptions={data.cropOptions}
                      cropPlantings={data.cropPlantings}
                      livestockGroups={data.livestockGroups}
                      workers={data.workers}
                      suppliers={data.supplierOptions}
                      parcels={data.parcels}
                      buttonVariant="default"
                      buttonLabel="Record first expense"
                    />
                  )}
                </div>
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
                          Paid to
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
                          className={`border-b border-line last:border-b-0 ${exp.status === "cancelled" ? "opacity-50" : ""}`}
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
                              {exp.payeeName}
                            </span>
                            <span className="block text-muted">
                              {exp.paymentMethod || "Cash"}
                              {exp.supplierId && exp.supplierCategory
                                ? ` · ${plainLabel(supplierCategoryLabels, exp.supplierCategory)}`
                                : exp.workerId
                                  ? " · Worker"
                                  : ""}
                            </span>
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
                              <>
                                <ExpenseStatusSelector
                                  expenseId={exp.id}
                                  currentStatus={exp.status}
                                />
                                <span className="sr-only">
                                  {plainLabel(expenseStatusLabels, exp.status)}
                                </span>
                              </>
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
                                {formatCurrency(exp.totalGrossAmount, currency)}{" "}
                                (Tax {formatCurrency(exp.taxAmount, currency)})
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
                                  workers={data.workers}
                                  suppliers={data.supplierOptions}
                                  parcels={data.parcels}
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

        <TabsContent value="sales" className="space-y-4">
          {data.sales.length === 0 ? (
            <p className="border border-line bg-paper p-5 text-sm text-muted">
              No sales recorded for this farm yet. Click &ldquo;Record a sale&rdquo;
              to log crop or livestock income.
            </p>
          ) : (
            data.sales.map((sale) => (
              <Card key={sale.id}>
                <CardHeader className="border-b border-line">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1">
                      <p className="text-xs text-muted">
                        {plainLabel(saleStatusLabels, sale.status)}
                        {sale.invoiceNumber
                          ? ` · Invoice ${sale.invoiceNumber}`
                          : ""}
                      </p>
                      <CardTitle className="text-lg">
                        {sale.buyerName}
                      </CardTitle>
                      <p className="text-xs text-muted">
                        {formatDate(sale.saleDate)}
                        {sale.paymentMethod ? ` · ${sale.paymentMethod}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <SaleStatusSelector
                        saleId={sale.id}
                        currentStatus={sale.status}
                      />
                      <div className="text-start lg:text-end">
                        <p className="text-sm font-semibold tabular-nums text-ink-strong">
                          {formatCurrency(sale.totalGrossAmount, currency)}
                        </p>
                        <p className="text-xs tabular-nums text-muted">
                          Tax{" "}
                          {formatCurrency(sale.totalTaxAmount || 0, currency)}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-5">
                  {sale.lines.length === 0 ? (
                    <div className="flex flex-col items-start gap-3 border border-dashed border-line-strong p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-ink-strong">
                          Nothing has been itemised on this sale yet.
                        </p>
                        <p className="text-xs leading-relaxed text-muted">
                          Tag what was sold to a crop or animal group so income
                          appears in your Profit &amp; Loss.
                        </p>
                      </div>
                      <AddSaleLineDialog
                        sale={sale}
                        currency={currency}
                        cropOptions={data.cropOptions}
                        cropPlantings={data.cropPlantings}
                        livestockGroups={data.livestockGroups}
                        buttonVariant="default"
                        buttonSize="sm"
                        buttonLabel="Add first line"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-line-strong text-xs font-medium text-muted">
                              <th scope="col" className="py-2 pe-4 text-start">
                                Source
                              </th>
                              <th scope="col" className="py-2 pe-4 text-start">
                                Crop / Animal
                              </th>
                              <th scope="col" className="py-2 pe-4 text-start">
                                Item
                              </th>
                              <th scope="col" className="py-2 pe-4 text-end">
                                Quantity &amp; price
                              </th>
                              <th scope="col" className="py-2 pe-4 text-end">
                                Net total
                              </th>
                              <th scope="col" className="py-2 text-end">
                                <span className="sr-only">Remove</span>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {sale.lines.map((line) => (
                              <tr
                                key={line.id}
                                className="border-b border-line last:border-b-0"
                              >
                                <td className="py-3 pe-4 text-xs text-muted">
                                  {plainLabel(
                                    saleSourceTypeLabels,
                                    line.sourceType
                                  )}
                                </td>
                                <td className="py-3 pe-4 text-xs">
                                  <span className="font-medium text-ink-strong">
                                    {line.unitLabel}
                                  </span>
                                  {line.linkedTargetLabel && (
                                    line.cropPlantingId ? (
                                      <Link
                                        href={`/dashboard/${farm.id}/crops/${line.cropPlantingId}`}
                                        className="block text-muted underline-offset-4 hover:text-ink-strong hover:underline"
                                      >
                                        {line.linkedTargetLabel}
                                      </Link>
                                    ) : line.livestockGroupId ? (
                                      <Link
                                        href={`/dashboard/${farm.id}/livestock/${line.livestockGroupId}`}
                                        className="block text-muted underline-offset-4 hover:text-ink-strong hover:underline"
                                      >
                                        {line.linkedTargetLabel}
                                      </Link>
                                    ) : (
                                      <span className="block text-muted">
                                        {line.linkedTargetLabel}
                                      </span>
                                    )
                                  )}
                                </td>
                                <td className="py-3 pe-4 font-medium text-ink-strong">
                                  {line.description}
                                </td>
                                <td className="py-3 pe-4 text-end tabular-nums text-muted">
                                  {formatNumber(line.quantity)}{" "}
                                  {line.unitOfMeasure} ×{" "}
                                  {formatCurrency(line.unitPriceNet, currency)}
                                </td>
                                <td className="py-3 pe-4 text-end font-medium tabular-nums text-ink-strong">
                                  {formatCurrency(
                                    line.lineTotalNet ||
                                      line.quantity * line.unitPriceNet,
                                    currency
                                  )}
                                </td>
                                <td className="py-3 text-end">
                                  <DeleteSaleLineButton lineId={line.id} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-muted">
                          <span className="font-medium tabular-nums text-ink-strong">
                            {formatCurrency(
                              sale.lines.reduce(
                                (acc, l) =>
                                  acc +
                                  (l.lineTotalNet ||
                                    l.quantity * l.unitPriceNet),
                                0
                              ),
                              currency
                            )}
                          </span>{" "}
                          net itemised (of{" "}
                          {formatCurrency(sale.totalGrossAmount, currency)}{" "}
                          gross).
                        </p>
                        <AddSaleLineDialog
                          sale={sale}
                          currency={currency}
                          cropOptions={data.cropOptions}
                          cropPlantings={data.cropPlantings}
                          livestockGroups={data.livestockGroups}
                          buttonVariant="outline"
                          buttonSize="sm"
                          buttonLabel="Add another line"
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="suppliers" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle>Regular suppliers</CardTitle>
                <CardDescription>
                  Fuel stations, co-ops, hardware stores and service businesses
                  kept separate from farm workers and contractors.
                </CardDescription>
              </div>
              {canManageSuppliers && <CreateSupplierDialog />}
            </CardHeader>
            <CardContent className="pt-5">
              {data.suppliers.length === 0 ? (
                <div className="flex flex-col items-start gap-3 border border-dashed border-line-strong p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-ink-strong">
                      No regular suppliers saved yet.
                    </p>
                    <p className="text-xs leading-relaxed text-muted">
                      Add your regular fuel station, hardware store or mechanic
                      here, or add them on the fly when recording an expense.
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
                          Status
                        </th>
                        {canManageSuppliers && (
                          <th scope="col" className="py-2 text-end">
                            <span className="sr-only">Change status</span>
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {data.suppliers.map((sup) => (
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
                            {sup.accountNumber ? (
                              <span className="block font-medium text-ink-strong">
                                {sup.accountNumber}
                              </span>
                            ) : null}
                            <span>{sup.phone || (sup.accountNumber ? "" : "—")}</span>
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
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function FinancesPage({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-line pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
          Finances
        </h1>
        <p className="text-sm text-muted">
          Income, expenses and margins grouped automatically by crop and animal
          enterprise.
        </p>
      </header>

      <React.Suspense
        fallback={
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        }
      >
        <CachedFinancesContent params={params} />
      </React.Suspense>
    </div>
  );
}
