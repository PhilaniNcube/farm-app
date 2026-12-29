import * as React from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { getCachedStorageAndPurchases } from "@/lib/queries";
import { isR2Configured } from "@/lib/r2";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { UploadReceiptDialog } from "@/components/storage-upload-dialog";
import { AddPurchaseLineDialog } from "@/components/add-purchase-line-dialog";
import { DeletePurchaseButton } from "@/components/delete-purchase-button";
import { DeletePurchaseLineButton } from "@/components/delete-purchase-line-button";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import {
  itemCategoryLabels,
  lineDestinationLabels,
  plainLabel,
  purchaseStatusLabels,
} from "@/lib/labels";

function statusLabel(status: string) {
  return plainLabel(purchaseStatusLabels, status);
}

function destinationLabel(destination: string) {
  return plainLabel(lineDestinationLabels, destination);
}

function categoryLabel(category: string) {
  return plainLabel(itemCategoryLabels, category);
}

async function CachedStorageContent({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  const resolvedParams = (await params) || ({} as { tenant_id?: string });
  const tenant_id = resolvedParams.tenant_id;
  const { farm, memberRole } = await getActiveTenantContext(tenant_id);
  const canDeletePurchase = memberRole === "owner" || memberRole === "admin";
  const data = await getCachedStorageAndPurchases(farm.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ink-strong">
            {isR2Configured
              ? "Receipts are saved online"
              : "Receipts are saved on this computer"}
          </p>
          <p className="text-xs leading-relaxed text-muted">
            Invoices, delivery notes and supplier receipts are kept with the
            purchase they belong to.
          </p>
        </div>
        <UploadReceiptDialog
          currency={farm.currency}
          cropOptions={data.cropOptions}
          cropPlantings={data.cropPlantings}
          livestockGroups={data.livestockGroups}
          suppliers={data.suppliers}
        />
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-ink-strong">
          Purchases
        </h2>
        {data.purchases.length === 0 ? (
          <p className="border border-line bg-paper p-5 text-sm text-muted">
            No purchases recorded for this farm yet.
          </p>
        ) : (
          data.purchases.map((pur) => (
            <Card key={pur.id}>
              <CardHeader className="border-b border-line">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1">
                    <p className="text-xs text-muted">
                      {statusLabel(pur.status)}
                      {pur.invoiceNumber ? ` · Invoice ${pur.invoiceNumber}` : ""}
                    </p>
                    <CardTitle className="text-lg">{pur.vendorName}</CardTitle>
                    <p className="text-xs text-muted">
                      {formatDate(pur.purchaseDate)}
                      {pur.paymentMethod ? ` · Paid by ${pur.paymentMethod}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    {pur.receiptImageUrl ? (
                      <a
                        href={pur.receiptImageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 border border-control px-2.5 py-1.5 text-xs font-medium text-ink-strong transition-colors hover:bg-surface-strong"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        View receipt
                      </a>
                    ) : (
                      <span className="text-xs text-muted">
                        No receipt attached
                      </span>
                    )}
                    <div className="text-start lg:text-end">
                      <p className="text-sm font-semibold tabular-nums text-ink-strong">
                        {formatCurrency(pur.totalGrossAmount, farm.currency)}
                      </p>
                      <p className="text-xs tabular-nums text-muted">
                        Tax {formatCurrency(pur.totalTaxAmount || 0, farm.currency)}
                      </p>
                    </div>
                    {canDeletePurchase && (
                      <DeletePurchaseButton
                        purchaseId={pur.id}
                        vendorName={pur.vendorName}
                        invoiceNumber={pur.invoiceNumber}
                        totalGrossLabel={formatCurrency(
                          pur.totalGrossAmount,
                          farm.currency
                        )}
                        lineCount={pur.lines.length}
                      />
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-5">
                {pur.lines.length === 0 ? (
                  <div className="flex flex-col items-start gap-3 border border-dashed border-line-strong p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-ink-strong">
                        Nothing has been itemised on this invoice yet.
                      </p>
                      <p className="text-xs leading-relaxed text-muted">
                        Split it into stock for the farm, crop inputs, livestock
                        feed or general costs.
                      </p>
                    </div>
                    <AddPurchaseLineDialog
                      purchase={pur}
                      currency={farm.currency}
                      cropOptions={data.cropOptions}
                      cropPlantings={data.cropPlantings}
                      livestockGroups={data.livestockGroups}
                      inventoryItems={data.items}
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
                              Goes to
                            </th>
                            <th scope="col" className="py-2 pe-4 text-start">
                              Allocated to
                            </th>
                            <th scope="col" className="py-2 pe-4 text-start">
                              Item
                            </th>
                            <th scope="col" className="py-2 pe-4 text-end">
                              Quantity and price
                            </th>
                            <th scope="col" className="py-2 pe-4 text-end">
                              Total
                            </th>
                            <th scope="col" className="py-2 text-end">
                              <span className="sr-only">Remove</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pur.lines.map((line) => (
                            <tr
                              key={line.id}
                              className="border-b border-line last:border-b-0"
                            >
                              <td className="py-3 pe-4 text-muted">
                                <span>{destinationLabel(line.lineDestination)}</span>
                                {line.stockCategory && (
                                  <span className="block text-xs text-muted">
                                    {categoryLabel(line.stockCategory)}
                                  </span>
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
                                {line.quantity} {line.unitOfMeasure} ×{" "}
                                {formatCurrency(line.unitPriceNet, farm.currency)}
                              </td>
                              <td className="py-3 pe-4 text-end font-medium tabular-nums text-ink-strong">
                                {formatCurrency(
                                  line.lineTotalNet ||
                                    line.quantity * line.unitPriceNet,
                                  farm.currency
                                )}
                              </td>
                              <td className="py-3 text-end">
                                <DeletePurchaseLineButton lineId={line.id} />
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
                            pur.lines.reduce(
                              (acc, l) =>
                                acc +
                                (l.lineTotalNet || l.quantity * l.unitPriceNet),
                              0
                            ),
                            farm.currency
                          )}
                        </span>{" "}
                        of {formatCurrency(pur.totalGrossAmount, farm.currency)}{" "}
                        is itemised.
                      </p>
                      <AddPurchaseLineDialog
                        purchase={pur}
                        currency={farm.currency}
                        cropOptions={data.cropOptions}
                        cropPlantings={data.cropPlantings}
                        livestockGroups={data.livestockGroups}
                        inventoryItems={data.items}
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
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Stock on hand</CardTitle>
          <CardDescription>
            Seed, fertilizer, chemicals, medicine and feed, with the batch
            number and where it is kept
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.batches.length === 0 ? (
            <p className="text-sm text-muted">No stock recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line-strong text-xs font-medium text-muted">
                    <th scope="col" className="py-2 pe-4 text-start">
                      Item
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Type
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Batch
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Kept at
                    </th>
                    <th scope="col" className="py-2 pe-4 text-end">
                      On hand
                    </th>
                    <th scope="col" className="py-2 text-end">
                      Cost each
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.batches.map((b) => (
                    <tr
                      key={b.id}
                      className="border-b border-line last:border-b-0"
                    >
                      <td className="py-3 pe-4 font-medium text-ink-strong">
                        {b.item?.name}
                      </td>
                      <td className="py-3 pe-4 text-muted">
                        {b.item?.category ? categoryLabel(b.item.category) : ""}
                      </td>
                      <td className="py-3 pe-4 text-muted">
                        {b.batchNumber || "None"}
                      </td>
                      <td className="py-3 pe-4 text-muted">
                        {b.storageLocation || "Main store"}
                      </td>
                      <td className="py-3 pe-4 text-end font-medium tabular-nums text-ink-strong">
                        {formatNumber(b.quantityOnHand)} {b.item?.unitOfMeasure}
                      </td>
                      <td className="py-3 text-end tabular-nums text-muted">
                        {formatCurrency(b.unitCost, farm.currency)}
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

export default function StoragePage({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-line pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
          Purchases
        </h1>
        <p className="text-sm text-muted">
          Supplier invoices and receipts, and the stock you have on hand.
        </p>
      </header>

      <React.Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        }
      >
        <CachedStorageContent params={params} />
      </React.Suspense>
    </div>
  );
}
