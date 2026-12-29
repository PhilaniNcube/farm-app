import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { getCachedLivestockGroupDetail } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LivestockHealthDialog,
  LivestockMovementDialog,
  LivestockWeightDialog,
} from "@/components/livestock-dialogs";
import {
  RecordDirectExpenseDialog,
  RecordDirectIncomeDialog,
} from "@/components/entity-finance-dialogs";
import { DeletePurchaseLineButton } from "@/components/delete-purchase-line-button";
import {
  DeleteExpenseButton,
  DeleteSaleLineButton,
  RecordExpenseDialog,
} from "@/components/finance-dialogs";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import {
  expenseCategoryLabels,
  expenseStatusLabels,
  itemCategoryLabels,
  lineDestinationLabels,
  plainLabel,
  purchaseStatusLabels,
  saleSourceTypeLabels,
  saleStatusLabels,
  sexLabels,
  speciesLabels,
  treatmentTypeLabels,
} from "@/lib/labels";

async function CachedLivestockGroupDetailContent({
  params,
}: {
  params: Promise<{ tenant_id: string; group_id: string }>;
}) {
  const { tenant_id, group_id } = await params;
  const { farm } = await getActiveTenantContext(tenant_id);
  const data = await getCachedLivestockGroupDetail(farm.id, group_id);

  if (!data) {
    notFound();
  }

  const currency = farm.currency || "ZAR";
  const { group, parcel, sire, dam, offspring, summary } = data;
  const speciesLabel = speciesLabels[group.species] || group.species;
  const groupLabel = `${group.identifier} (${speciesLabel}${group.breed ? ` · ${group.breed}` : ""})`;

  const singleGroupList = [
    {
      id: group.id,
      identifier: group.identifier,
      trackingMode: group.trackingMode,
      currentHeadCount: group.currentHeadCount,
    },
  ];

  const hasAnyExpenses =
    data.directExpenses.length > 0 ||
    data.generalExpenses.length > 0 ||
    data.appliedStockExpenses.length > 0 ||
    data.laborAndMachineryExpenses.length > 0;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/dashboard/${farm.id}/livestock`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted underline-offset-4 hover:text-ink-strong hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All livestock
        </Link>
      </div>

      {/* Header Banner + Quick Actions */}
      <section className="flex flex-col gap-4 border border-line bg-paper p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs text-muted">
            {group.trackingMode === "individual"
              ? "Tracked one by one"
              : "Kept as a group"}{" "}
            · {speciesLabel} · {plainLabel(sexLabels, group.sex)}
            {group.rfidTag ? ` · Tag ${group.rfidTag}` : ""} ·{" "}
            <span className="capitalize">{group.status}</span>
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
            {group.identifier}
            {group.breed && (
              <span className="font-normal text-muted"> {group.breed}</span>
            )}
          </h1>
          <p className="text-xs text-muted">
            Current camp: {parcel?.name || "Not assigned"}
            {parcel?.code ? ` (${parcel.code})` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LivestockWeightDialog
            groups={singleGroupList}
            defaultLivestockGroupId={group.id}
          />
          <LivestockMovementDialog
            groups={singleGroupList}
            parcels={data.parcels}
            defaultLivestockGroupId={group.id}
          />
          <LivestockHealthDialog
            groups={singleGroupList}
            workers={data.workers}
            vetBatches={data.vetBatches}
            defaultLivestockGroupId={group.id}
          />
          <RecordDirectExpenseDialog
            entityType="livestock_group"
            entityId={group.id}
            entityLabel={groupLabel}
            currency={currency}
            existingPurchases={data.existingPurchases}
            mappablePurchaseLines={data.mappablePurchaseLines}
            suppliers={data.supplierOptions}
          />
          <RecordDirectIncomeDialog
            entityType="livestock_group"
            entityId={group.id}
            entityLabel={groupLabel}
            currency={currency}
            existingSales={data.existingSales}
            mappableSaleLines={data.mappableSaleLines}
          />
        </div>
      </section>

      {/* Financial & Herd KPI Strip */}
      <section
        aria-label="Animal summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="space-y-1 border border-line bg-paper p-5">
          <p className="text-xs font-medium text-muted">Direct income (net)</p>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-ink-strong">
            {formatCurrency(summary.incomeNet, currency)}
          </p>
          <p className="text-xs text-muted">
            {data.directIncome.filter((l) => !l.isCancelled).length} sale{" "}
            {data.directIncome.filter((l) => !l.isCancelled).length === 1
              ? "entry"
              : "entries"}
          </p>
        </div>

        <div className="space-y-1 border border-line bg-paper p-5">
          <p className="text-xs font-medium text-muted">Total costs (net)</p>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-ink-strong">
            {formatCurrency(summary.totalExpensesNet, currency)}
          </p>
          <p className="text-xs text-muted tabular-nums">
            Direct {formatCurrency(summary.directExpensesNet, currency)} · Feed{" "}
            {formatCurrency(summary.appliedInventoryNet, currency)}
          </p>
        </div>

        <div className="space-y-1 border border-line bg-paper p-5">
          <p className="text-xs font-medium text-muted">Net margin</p>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-ink-strong">
            {formatCurrency(summary.netMarginNet, currency)}
          </p>
          <p className="text-xs text-muted tabular-nums">
            {summary.marginPercent !== null
              ? `${summary.marginPercent}% margin`
              : "No income recorded yet"}
            {summary.costPerHead !== null
              ? ` · ${formatCurrency(summary.costPerHead, currency)}/head cost`
              : ""}
          </p>
        </div>

        <div className="space-y-1 border border-line bg-paper p-5">
          <p className="text-xs font-medium text-muted">Head count &amp; weight</p>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-ink-strong">
            {formatNumber(group.currentHeadCount, 0)} head
          </p>
          <p className="text-xs text-muted tabular-nums">
            Started {formatNumber(group.initialHeadCount, 0)}
            {data.latestWeight
              ? ` · Latest ${formatNumber(data.latestWeight.weightKg)} kg`
              : ""}
            {data.weightGain !== null
              ? ` (${data.weightGain >= 0 ? `+${data.weightGain}` : data.weightGain} kg)`
              : ""}
          </p>
        </div>
      </section>

      {/* Profile & Pedigree Card */}
      <Card>
        <CardHeader>
          <CardTitle>Animal profile &amp; pedigree</CardTitle>
          <CardDescription>
            Identification, current camp, lineage and linked offspring.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <dt className="text-muted">Species &amp; breed</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {speciesLabel}
                {group.breed ? ` · ${group.breed}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Sex</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {plainLabel(sexLabels, group.sex)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Current camp</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {parcel?.name || "Not assigned"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Born or arrived</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {formatDate(group.birthDate)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Father</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {sire ? (
                  <Link
                    href={`/dashboard/${farm.id}/livestock/${sire.id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {sire.identifier}
                  </Link>
                ) : (
                  "Not recorded"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Mother</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {dam ? (
                  <Link
                    href={`/dashboard/${farm.id}/livestock/${dam.id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {dam.identifier}
                  </Link>
                ) : (
                  "Not recorded"
                )}
              </dd>
            </div>
          </dl>

          {offspring.length > 0 && (
            <div className="border-t border-line pt-3 text-xs">
              <span className="font-semibold text-ink-strong">
                Offspring ({offspring.length}):{" "}
              </span>
              <span className="inline-flex flex-wrap gap-2">
                {offspring.map((child) => (
                  <Link
                    key={child.id}
                    href={`/dashboard/${farm.id}/livestock/${child.id}`}
                    className="border border-line px-2 py-0.5 font-medium text-ink-strong hover:bg-surface-strong"
                  >
                    {child.identifier}
                  </Link>
                ))}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Direct Income Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Direct income &amp; sales</CardTitle>
            <CardDescription>
              Livestock sales or animal products (milk, wool, eggs) credited
              directly to this animal or group.
            </CardDescription>
          </div>
          <RecordDirectIncomeDialog
            entityType="livestock_group"
            entityId={group.id}
            entityLabel={groupLabel}
            currency={currency}
            existingSales={data.existingSales}
            mappableSaleLines={data.mappableSaleLines}
          />
        </CardHeader>
        <CardContent className="pt-5">
          {data.directIncome.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 border border-dashed border-line-strong p-4 sm:flex-row sm:items-center">
              <p className="text-xs text-muted">
                No sales or animal product income recorded directly for{" "}
                {group.identifier} yet.
              </p>
              <RecordDirectIncomeDialog
                entityType="livestock_group"
                entityId={group.id}
                entityLabel={groupLabel}
                currency={currency}
                existingSales={data.existingSales}
                mappableSaleLines={data.mappableSaleLines}
                buttonVariant="outline"
                buttonLabel="Record first income"
              />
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
                      Buyer &amp; invoice
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Type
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
                  {data.directIncome.map((line) => (
                    <tr
                      key={line.id}
                      className={`border-b border-line last:border-b-0 ${line.isCancelled ? "opacity-50" : ""}`}
                    >
                      <td className="whitespace-nowrap py-3 pe-4 text-xs text-muted">
                        {formatDate(line.saleDate)}
                      </td>
                      <td className="py-3 pe-4 text-xs">
                        <span className="font-medium text-ink-strong">
                          {line.buyerName}
                        </span>
                        <span className="block text-muted">
                          {plainLabel(saleStatusLabels, line.status)}
                          {line.invoiceNumber ? ` · ${line.invoiceNumber}` : ""}
                        </span>
                      </td>
                      <td className="py-3 pe-4 text-xs text-muted">
                        {plainLabel(saleSourceTypeLabels, line.sourceType)}
                      </td>
                      <td className="py-3 pe-4 font-medium text-ink-strong">
                        {line.description}
                      </td>
                      <td className="py-3 pe-4 text-end text-xs tabular-nums text-muted">
                        {formatNumber(line.quantity)} {line.unitOfMeasure} ×{" "}
                        {formatCurrency(line.unitPriceNet, currency)}
                      </td>
                      <td className="whitespace-nowrap py-3 pe-4 text-end font-medium tabular-nums text-ink-strong">
                        {formatCurrency(line.amountNet, currency)}
                      </td>
                      <td className="py-3 text-end">
                        <DeleteSaleLineButton lineId={line.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Direct Costs, Applied Feed & Labor/Machinery Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Direct costs &amp; feed</CardTitle>
            <CardDescription>
              Direct supplier bills, vet costs, feed issued from farm stock, and
              labor or machinery charges for this animal or group.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RecordExpenseDialog
              currency={currency}
              cropOptions={data.cropOptions}
              cropPlantings={data.cropPlantings}
              livestockGroups={data.livestockGroups}
              workers={data.workerOptions}
              suppliers={data.supplierOptions}
              parcels={data.parcelOptions}
              defaultEnterpriseType="livestock"
              defaultLivestockSpecies={group.species}
              defaultLivestockGroupId={group.id}
              defaultLandParcelId={group.currentParcelId || undefined}
            />
            <RecordDirectExpenseDialog
              entityType="livestock_group"
              entityId={group.id}
              entityLabel={groupLabel}
              currency={currency}
              existingPurchases={data.existingPurchases}
              mappablePurchaseLines={data.mappablePurchaseLines}
              suppliers={data.supplierOptions}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-5">
          {!hasAnyExpenses ? (
            <div className="flex flex-col items-start justify-between gap-3 border border-dashed border-line-strong p-4 sm:flex-row sm:items-center">
              <p className="text-xs text-muted">
                No direct costs or feed charges recorded for {group.identifier}{" "}
                yet.
              </p>
              <RecordDirectExpenseDialog
                entityType="livestock_group"
                entityId={group.id}
                entityLabel={groupLabel}
                currency={currency}
                existingPurchases={data.existingPurchases}
                mappablePurchaseLines={data.mappablePurchaseLines}
                suppliers={data.supplierOptions}
                buttonLabel="Add first cost"
              />
            </div>
          ) : (
            <>
              {data.directExpenses.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-ink-strong">
                    Direct purchase costs ({data.directExpenses.length})
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-line-strong text-xs font-medium text-muted">
                          <th scope="col" className="py-2 pe-4 text-start">
                            Date
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Supplier &amp; invoice
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Cost item
                          </th>
                          <th scope="col" className="py-2 pe-4 text-end">
                            Quantity &amp; price
                          </th>
                          <th scope="col" className="py-2 pe-4 text-end">
                            Net total
                          </th>
                          <th scope="col" className="py-2 text-end">
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.directExpenses.map((line) => (
                          <tr
                            key={line.id}
                            className={`border-b border-line last:border-b-0 ${line.isCancelled ? "opacity-50" : ""}`}
                          >
                            <td className="whitespace-nowrap py-3 pe-4 text-xs text-muted">
                              {formatDate(line.purchaseDate)}
                            </td>
                            <td className="py-3 pe-4 text-xs">
                              <span className="font-medium text-ink-strong">
                                {line.vendorName}
                              </span>
                              <span className="block text-muted">
                                {plainLabel(purchaseStatusLabels, line.status)}
                                {line.invoiceNumber
                                  ? ` · ${line.invoiceNumber}`
                                  : ""}
                              </span>
                            </td>
                            <td className="py-3 pe-4">
                              <span className="font-medium text-ink-strong">
                                {line.description}
                              </span>
                              <span className="block text-xs text-muted">
                                {plainLabel(
                                  lineDestinationLabels,
                                  line.lineDestination
                                )}
                                {line.stockCategory
                                  ? ` · ${plainLabel(itemCategoryLabels, line.stockCategory)}`
                                  : ""}
                              </span>
                            </td>
                            <td className="py-3 pe-4 text-end text-xs tabular-nums text-muted">
                              {formatNumber(line.quantity)} {line.unitOfMeasure}{" "}
                              × {formatCurrency(line.unitPriceNet, currency)}
                            </td>
                            <td className="whitespace-nowrap py-3 pe-4 text-end font-medium tabular-nums text-ink-strong">
                              {formatCurrency(line.amountNet, currency)}
                            </td>
                            <td className="py-3 text-end">
                              <div className="inline-flex items-center gap-1">
                                {line.receiptImageUrl && (
                                  <a
                                    href={line.receiptImageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex h-7 w-7 items-center justify-center text-muted hover:bg-surface-strong hover:text-ink-strong"
                                    title="View receipt"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span className="sr-only">
                                      View receipt
                                    </span>
                                  </a>
                                )}
                                <DeletePurchaseLineButton lineId={line.id} />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {data.generalExpenses.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-ink-strong">
                    General &amp; labor expenses ({data.generalExpenses.length})
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-line-strong text-xs font-medium text-muted">
                          <th scope="col" className="py-2 pe-4 text-start">
                            Date
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Category
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Description
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Paid to
                          </th>
                          <th scope="col" className="py-2 pe-4 text-end">
                            Net cost
                          </th>
                          <th scope="col" className="py-2 text-end">
                            <span className="sr-only">Remove</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.generalExpenses.map((exp) => (
                          <tr
                            key={exp.id}
                            className={`border-b border-line last:border-b-0 ${exp.isCancelled ? "opacity-50" : ""}`}
                          >
                            <td className="whitespace-nowrap py-2.5 pe-4 text-xs text-muted">
                              {formatDate(exp.expenseDate)}
                            </td>
                            <td className="py-2.5 pe-4 text-xs text-muted">
                              <span>
                                {plainLabel(expenseCategoryLabels, exp.category)}
                              </span>
                              <span className="block">
                                {plainLabel(expenseStatusLabels, exp.status)}
                              </span>
                            </td>
                            <td className="py-2.5 pe-4">
                              <span className="font-medium text-ink-strong">
                                {exp.description}
                              </span>
                              {exp.notes && (
                                <span className="block text-xs text-muted">
                                  {exp.notes}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pe-4 text-xs text-muted">
                              {exp.payeeName}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pe-4 text-end font-medium tabular-nums text-ink-strong">
                              {formatCurrency(exp.amountNet, currency)}
                            </td>
                            <td className="py-2.5 text-end">
                              <DeleteExpenseButton expenseId={exp.id} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {data.appliedStockExpenses.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-ink-strong">
                    Feed issued from stock ({data.appliedStockExpenses.length})
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-line-strong text-xs font-medium text-muted">
                          <th scope="col" className="py-2 pe-4 text-start">
                            Date
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Feed &amp; batch
                          </th>
                          <th scope="col" className="py-2 pe-4 text-end">
                            Used
                          </th>
                          <th scope="col" className="py-2 text-end">
                            Net value
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.appliedStockExpenses.map((tx) => (
                          <tr
                            key={tx.id}
                            className="border-b border-line last:border-b-0"
                          >
                            <td className="whitespace-nowrap py-2.5 pe-4 text-xs text-muted">
                              {formatDate(tx.date)}
                            </td>
                            <td className="py-2.5 pe-4 text-xs">
                              <span className="font-medium text-ink-strong">
                                {tx.itemName}
                              </span>
                              {tx.batchNumber && (
                                <span className="block text-muted">
                                  Batch {tx.batchNumber}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pe-4 text-end text-xs tabular-nums text-muted">
                              {formatNumber(tx.qtyUsed)} {tx.unitOfMeasure} ×{" "}
                              {formatCurrency(tx.unitCost, currency)}
                            </td>
                            <td className="whitespace-nowrap py-2.5 text-end font-medium tabular-nums text-ink-strong">
                              {formatCurrency(tx.amountNet, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {data.laborAndMachineryExpenses.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-ink-strong">
                    Labor &amp; machinery ({data.laborAndMachineryExpenses.length})
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-line-strong text-xs font-medium text-muted">
                          <th scope="col" className="py-2 pe-4 text-start">
                            Date
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Category
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Details
                          </th>
                          <th scope="col" className="py-2 text-end">
                            Cost
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.laborAndMachineryExpenses.map((row) => (
                          <tr
                            key={row.id}
                            className="border-b border-line last:border-b-0"
                          >
                            <td className="whitespace-nowrap py-2.5 pe-4 text-xs text-muted">
                              {formatDate(row.date)}
                            </td>
                            <td className="py-2.5 pe-4 text-xs text-muted">
                              {row.type}
                            </td>
                            <td className="py-2.5 pe-4 font-medium text-ink-strong">
                              {row.description}
                            </td>
                            <td className="whitespace-nowrap py-2.5 text-end font-medium tabular-nums text-ink-strong">
                              {formatCurrency(row.amountNet, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Weight History */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Weight history ({data.weights.length})</CardTitle>
            <CardDescription>
              Recorded weigh-ins and weight change over time.
            </CardDescription>
          </div>
          <LivestockWeightDialog
            groups={singleGroupList}
            defaultLivestockGroupId={group.id}
          />
        </CardHeader>
        <CardContent className="pt-5">
          {data.weights.length === 0 ? (
            <p className="text-xs text-muted">No weights recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line-strong text-xs font-medium text-muted">
                    <th scope="col" className="py-2 pe-4 text-start">
                      Date
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Method
                    </th>
                    <th scope="col" className="py-2 pe-4 text-end">
                      Weight
                    </th>
                    <th scope="col" className="py-2 text-end">
                      Change vs prior
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.weights.map((w, idx) => {
                    const prev = data.weights[idx + 1];
                    const delta = prev
                      ? Number((w.weightKg - prev.weightKg).toFixed(1))
                      : null;
                    return (
                      <tr
                        key={w.id}
                        className="border-b border-line last:border-b-0"
                      >
                        <td className="whitespace-nowrap py-2.5 pe-4 text-xs text-muted">
                          {formatDate(w.weighedAt)}
                        </td>
                        <td className="py-2.5 pe-4 text-xs text-muted">
                          {w.isSampleAverage
                            ? "Sample average"
                            : "Individual animal weight"}
                        </td>
                        <td className="py-2.5 pe-4 text-end font-semibold tabular-nums text-ink-strong">
                          {formatNumber(w.weightKg)} kg
                        </td>
                        <td className="py-2.5 text-end text-xs tabular-nums text-muted">
                          {delta === null
                            ? "First weigh-in"
                            : `${delta >= 0 ? `+${delta}` : delta} kg`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Health Treatments & Camp Movements */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle>
                Health treatments ({data.treatments.length})
              </CardTitle>
              <CardDescription>
                Vaccinations, medicine and withdrawal periods.
              </CardDescription>
            </div>
            <LivestockHealthDialog
              groups={singleGroupList}
              workers={data.workers}
              vetBatches={data.vetBatches}
              defaultLivestockGroupId={group.id}
            />
          </CardHeader>
          <CardContent className="pt-5 text-xs">
            {data.treatments.length === 0 ? (
              <p className="text-muted">No health treatments recorded.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.treatments.map((t) => (
                  <li key={t.id} className="space-y-1 border border-line p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-ink-strong">
                        {plainLabel(treatmentTypeLabels, t.treatmentType)} ·{" "}
                        {t.dosage}
                        {t.dosageUnit}
                        {t.administrationRoute
                          ? ` (${t.administrationRoute})`
                          : ""}
                      </p>
                      <span className="text-muted">
                        {formatDate(t.treatedAt)}
                      </span>
                    </div>
                    {t.medicineName && (
                      <p className="text-ink">
                        Medicine: {t.medicineName}
                        {t.batchNumber ? ` (Batch ${t.batchNumber})` : ""}
                      </p>
                    )}
                    {(t.meatWithdrawalDays > 0 || t.milkWithdrawalDays > 0) && (
                      <p className="font-medium text-ink-strong">
                        {t.meatWithdrawalDays > 0
                          ? `No slaughter for ${t.meatWithdrawalDays} days`
                          : ""}
                        {t.meatWithdrawalDays > 0 && t.milkWithdrawalDays > 0
                          ? " · "
                          : ""}
                        {t.milkWithdrawalDays > 0
                          ? `No milk use for ${t.milkWithdrawalDays} days`
                          : ""}
                      </p>
                    )}
                    {t.notes && (
                      <p className="leading-relaxed text-ink">{t.notes}</p>
                    )}
                    <p className="text-muted">
                      {t.vetPrescriptionNumber
                        ? `Prescription ${t.vetPrescriptionNumber} · `
                        : ""}
                      {t.supervisingVetName || "Farm vet"}
                      {t.worker
                        ? ` · Given by ${t.worker.firstName} ${t.worker.lastName}`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle>Camp moves ({data.movements.length})</CardTitle>
              <CardDescription>
                Rotational grazing and camp transfer log.
              </CardDescription>
            </div>
            <LivestockMovementDialog
              groups={singleGroupList}
              parcels={data.parcels}
              defaultLivestockGroupId={group.id}
            />
          </CardHeader>
          <CardContent className="pt-5 text-xs">
            {data.movements.length === 0 ? (
              <p className="text-muted">No camp moves recorded yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.movements.map((m) => (
                  <li key={m.id} className="space-y-1 border border-line p-3">
                    <p className="flex flex-wrap items-center gap-1.5 font-semibold text-ink-strong">
                      <span>{m.fromParcel?.name || "Arrival"}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-muted" />
                      <span>{m.toParcel?.name}</span>
                    </p>
                    {m.movementReason && (
                      <p className="leading-relaxed text-ink">
                        {m.movementReason}
                      </p>
                    )}
                    <p className="text-muted">
                      {formatDate(m.movementAt)} · {m.headCount} animals moved
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Production Yields (if any) */}
      {data.yields.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Production yields ({data.yields.length})</CardTitle>
            <CardDescription>
              Wool, milk, eggs or other animal output recorded for this group.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-line">
              {data.yields.map((y) => (
                <li key={y.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm font-medium text-ink-strong">
                      {y.commodityName}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-ink-strong">
                      {formatNumber(y.quantity)} {y.unitOfMeasure}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {y.qualityGrade || "Standard"} ·{" "}
                    {formatDate(y.harvestedAt)}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function LivestockGroupDetailPage({
  params,
}: {
  params: Promise<{ tenant_id: string; group_id: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-28 w-full" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <CachedLivestockGroupDetailContent params={params} />
    </React.Suspense>
  );
}
