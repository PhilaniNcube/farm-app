import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { getCachedCropPlantingDetail } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LogCropActivityDialog,
  PlantingStatusSelector,
} from "@/components/crop-dialogs";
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
  activityTypeLabels,
  expenseCategoryLabels,
  expenseStatusLabels,
  itemCategoryLabels,
  lineDestinationLabels,
  plainLabel,
  plantingStatusLabels,
  purchaseStatusLabels,
  saleSourceTypeLabels,
  saleStatusLabels,
} from "@/lib/labels";

async function CachedCropPlantingDetailContent({
  params,
}: {
  params: Promise<{ tenant_id: string; planting_id: string }>;
}) {
  const { tenant_id, planting_id } = await params;
  const { farm } = await getActiveTenantContext(tenant_id);
  const data = await getCachedCropPlantingDetail(farm.id, planting_id);

  if (!data) {
    notFound();
  }

  const currency = farm.currency || "ZAR";
  const { planting, crop, parcel, summary } = data;
  const plantingLabel = `${crop?.commonName || "Crop"}${crop?.variety ? ` ${crop.variety}` : ""} (${parcel?.name || "Field"} · ${planting.seasonIdentifier})`;

  const activityPlantingsProp = [
    {
      id: planting.id,
      label: plantingLabel,
      cropName: crop?.commonName,
      cropVariety: crop?.variety,
      cropDaysToMaturity: crop?.typicalDaysToMaturity,
      parcelName: parcel?.name,
      parcelCode: parcel?.code || undefined,
      areaHectares: planting.allocatedHectares || parcel?.areaHectares,
      plantingStatus: planting.status,
      seasonIdentifier: planting.seasonIdentifier,
      targetYieldTons: planting.targetYieldTons,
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
          href={`/dashboard/${farm.id}/crops`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted underline-offset-4 hover:text-ink-strong hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All crops &amp; plantings
        </Link>
      </div>

      {/* Header Banner + Quick Actions */}
      <section className="flex flex-col gap-4 border border-line bg-paper p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs text-muted">
            {plainLabel(plantingStatusLabels, planting.status)} ·{" "}
            {planting.seasonIdentifier} · {parcel?.name || "No field"}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
            {crop?.commonName || "Crop planting"}
            {crop?.variety && (
              <span className="font-normal text-muted"> {crop.variety}</span>
            )}
          </h1>
          {crop?.botanicalName && (
            <p className="text-xs italic text-muted">{crop.botanicalName}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PlantingStatusSelector
            plantingId={planting.id}
            currentStatus={planting.status}
          />
          <LogCropActivityDialog
            plantings={activityPlantingsProp}
            workers={data.workers}
            inventoryBatches={data.inventoryBatches}
            chemicalBatches={data.chemicalBatches}
            defaultPlantingId={planting.id}
          />
          <RecordDirectExpenseDialog
            entityType="crop_planting"
            entityId={planting.id}
            entityLabel={plantingLabel}
            currency={currency}
            existingPurchases={data.existingPurchases}
            mappablePurchaseLines={data.mappablePurchaseLines}
            suppliers={data.supplierOptions}
          />
          <RecordDirectIncomeDialog
            entityType="crop_planting"
            entityId={planting.id}
            entityLabel={plantingLabel}
            currency={currency}
            existingSales={data.existingSales}
            mappableSaleLines={data.mappableSaleLines}
          />
        </div>
      </section>

      {/* Financial & Production KPI Strip */}
      <section
        aria-label="Planting summary"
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
            Direct {formatCurrency(summary.directExpensesNet, currency)} · Stock{" "}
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
            {summary.costPerHectare !== null
              ? ` · ${formatCurrency(summary.costPerHectare, currency)}/ha cost`
              : ""}
          </p>
        </div>

        <div className="space-y-1 border border-line bg-paper p-5">
          <p className="text-xs font-medium text-muted">Area &amp; yield</p>
          <p className="text-2xl font-bold tracking-tight tabular-nums text-ink-strong">
            {formatNumber(planting.allocatedHectares)} ha
          </p>
          <p className="text-xs text-muted tabular-nums">
            Harvested {formatNumber(data.totalHarvestedTons)} t
            {planting.targetYieldTons
              ? ` / ${formatNumber(planting.targetYieldTons)} t target`
              : ""}
          </p>
        </div>
      </section>

      {/* Operational Metadata Card */}
      <Card>
        <CardHeader>
          <CardTitle>Planting details</CardTitle>
          <CardDescription>
            Field allocation, dates, and maturity schedule for this crop cycle.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <dt className="text-muted">Field</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {parcel?.name || "Not set"}
                {parcel?.code ? ` (${parcel.code})` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Season</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {planting.seasonIdentifier}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Planted</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {formatDate(planting.plantingDate)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Expected harvest</dt>
              <dd className="mt-0.5 font-medium text-ink-strong">
                {formatDate(planting.expectedHarvestDate)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Days to mature</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-ink-strong">
                {crop?.typicalDaysToMaturity
                  ? `${crop.typicalDaysToMaturity} days`
                  : "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">
                {planting.actualTerminationDate ? "Ended" : "Target yield"}
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums text-ink-strong">
                {planting.actualTerminationDate
                  ? formatDate(planting.actualTerminationDate)
                  : planting.targetYieldTons
                    ? `${formatNumber(planting.targetYieldTons)} tons`
                    : "Not set"}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Direct Income Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Direct income &amp; sales</CardTitle>
            <CardDescription>
              Crop sales and revenue credited directly to this planting.
            </CardDescription>
          </div>
          <RecordDirectIncomeDialog
            entityType="crop_planting"
            entityId={planting.id}
            entityLabel={plantingLabel}
            currency={currency}
            existingSales={data.existingSales}
            mappableSaleLines={data.mappableSaleLines}
          />
        </CardHeader>
        <CardContent className="pt-5">
          {data.directIncome.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 border border-dashed border-line-strong p-4 sm:flex-row sm:items-center">
              <p className="text-xs text-muted">
                No sales recorded directly against this planting yet.
              </p>
              <RecordDirectIncomeDialog
                entityType="crop_planting"
                entityId={planting.id}
                entityLabel={plantingLabel}
                currency={currency}
                existingSales={data.existingSales}
                mappableSaleLines={data.mappableSaleLines}
                buttonVariant="outline"
                buttonLabel="Record first sale"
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

      {/* Direct Costs, Applied Stock & Labor/Machinery Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Direct costs &amp; applied inputs</CardTitle>
            <CardDescription>
              Direct supplier charges, stock applied during field work, and
              logged labor or machinery costs for this planting.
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
              defaultEnterpriseType="crop"
              defaultCropCatalogId={planting.cropCatalogId}
              defaultCropPlantingId={planting.id}
              defaultLandParcelId={planting.landParcelId}
            />
            <RecordDirectExpenseDialog
              entityType="crop_planting"
              entityId={planting.id}
              entityLabel={plantingLabel}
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
                No direct costs or applied inputs recorded for this planting yet.
              </p>
              <RecordDirectExpenseDialog
                entityType="crop_planting"
                entityId={planting.id}
                entityLabel={plantingLabel}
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
                    Applied farm stock ({data.appliedStockExpenses.length})
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-line-strong text-xs font-medium text-muted">
                          <th scope="col" className="py-2 pe-4 text-start">
                            Date
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Input &amp; batch
                          </th>
                          <th scope="col" className="py-2 pe-4 text-start">
                            Field work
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
                            <td className="py-2.5 pe-4 text-xs text-muted">
                              {plainLabel(activityTypeLabels, tx.activityType)}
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

      {/* Field Work & Harvest Yields */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle>Field work ({data.activities.length})</CardTitle>
              <CardDescription>
                Seeding, sprays, fertilization, irrigation, checks and harvests.
              </CardDescription>
            </div>
            <LogCropActivityDialog
              plantings={activityPlantingsProp}
              workers={data.workers}
              inventoryBatches={data.inventoryBatches}
              chemicalBatches={data.chemicalBatches}
              defaultPlantingId={planting.id}
            />
          </CardHeader>
          <CardContent className="pt-5">
            {data.activities.length === 0 ? (
              <p className="text-xs text-muted">
                No field work recorded for this planting yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.activities.map((act) => (
                  <li key={act.id} className="space-y-2 border border-line p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-sm font-semibold text-ink-strong">
                          {plainLabel(activityTypeLabels, act.activityType)}
                        </span>
                        <span className="text-xs text-muted">
                          {formatDate(act.startedAt)}
                        </span>
                        {act.weatherConditions && (
                          <span className="text-xs text-muted">
                            {act.weatherConditions}
                          </span>
                        )}
                      </div>
                      {act.supervisorWorker && (
                        <span className="text-xs text-muted">
                          Supervised by {act.supervisorWorker.firstName}{" "}
                          {act.supervisorWorker.lastName}
                        </span>
                      )}
                    </div>

                    {act.notes && (
                      <p className="text-xs leading-relaxed text-ink">
                        {act.notes}
                      </p>
                    )}

                    {act.chemicalApplication && (
                      <div className="space-y-1 border border-line-strong bg-surface p-3 text-xs">
                        <p className="text-ink-strong">
                          <span className="font-medium">Chemical:</span>{" "}
                          {act.chemicalApplication.activeIngredient} ·{" "}
                          <span className="font-medium">Target:</span>{" "}
                          {act.chemicalApplication.targetPestDisease}
                        </p>
                        <p className="text-muted">
                          {act.chemicalApplication.applicationRatePerHa} L/ha ·{" "}
                          {act.chemicalApplication.waterVolumePerHa} L water/ha
                          · No harvest for {act.chemicalApplication.phiDays}{" "}
                          days
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Harvest yields ({data.yields.length})</CardTitle>
            <CardDescription>
              Recorded harvest weights and grades from this planting.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.yields.length === 0 ? (
              <p className="text-xs text-muted">
                No harvests logged yet. Record a &ldquo;Harvest&rdquo; under
                field work to log yields here.
              </p>
            ) : (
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
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function CropPlantingDetailPage({
  params,
}: {
  params: Promise<{ tenant_id: string; planting_id: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-5 w-40" />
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
      <CachedCropPlantingDetailContent params={params} />
    </React.Suspense>
  );
}
