import * as React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { getCachedCropsAndPlantings } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CropCatalogDialog,
  CropPlantingDialog,
  LogCropActivityDialog,
  PlantingStatusSelector,
} from "@/components/crop-dialogs";
import { formatCurrency, formatDate, formatNumber, plural } from "@/lib/utils";
import {
  activityTypeLabels,
  plainLabel,
  plantingStatusLabels,
} from "@/lib/labels";

function statusLabel(status: string) {
  return plainLabel(plantingStatusLabels, status);
}

function activityLabel(type: string) {
  return plainLabel(activityTypeLabels, type);
}

async function CachedCropsContent({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  const resolvedParams = (await params) || ({} as { tenant_id?: string });
  const tenant_id = resolvedParams.tenant_id;
  const { farm } = await getActiveTenantContext(tenant_id);
  const data = await getCachedCropsAndPlantings(farm.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border border-line bg-paper p-5 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm text-muted">
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(data.plantings.length, "planting", "plantings")}
          </span>{" "}
          and{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(data.catalog.length, "crop variety", "crop varieties")}
          </span>
          .
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <CropCatalogDialog />
          <LogCropActivityDialog
            plantings={data.plantings.map((p) => ({
              id: p.id,
              label: `${p.crop?.commonName || "Crop"} (${p.parcel?.name || p.parcel?.code || "Field"} - ${p.seasonIdentifier})`,
              cropName: p.crop?.commonName,
              cropVariety: p.crop?.variety,
              cropDaysToMaturity: p.crop?.typicalDaysToMaturity,
              parcelName: p.parcel?.name,
              parcelCode: p.parcel?.code,
              areaHectares: p.parcel?.areaHectares,
              plantingStatus: p.status,
              seasonIdentifier: p.seasonIdentifier,
              targetYieldTons: p.targetYieldTons,
            }))}
            workers={data.workers}
            inventoryBatches={data.inventoryBatches}
            chemicalBatches={data.chemicalBatches}
          />
          <CropPlantingDialog
            parcels={data.parcels}
            catalog={data.catalog}
            plantings={data.plantings}
          />
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-ink-strong">
          Plantings
        </h2>
        {data.plantings.length === 0 ? (
          <p className="border border-line bg-paper p-5 text-sm text-muted">
            No plantings recorded for this farm yet.
          </p>
        ) : (
          data.plantings.map((plt) => (
            <Card key={plt.id}>
              <CardHeader className="border-b border-line">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-1">
                    <p className="text-xs text-muted">
                      {statusLabel(plt.status)} · {plt.seasonIdentifier} ·{" "}
                      {plt.parcel?.name || "No field"}
                    </p>
                    <CardTitle className="text-lg">
                      <Link
                        href={`/dashboard/${farm.id}/crops/${plt.id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {plt.crop?.commonName}
                        {plt.crop?.variety && (
                          <span className="font-normal text-muted">
                            {" "}
                            {plt.crop.variety}
                          </span>
                        )}
                      </Link>
                    </CardTitle>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-start md:text-end">
                      <p className="text-sm font-semibold tabular-nums text-ink-strong">
                        {formatNumber(plt.allocatedHectares)} ha
                      </p>
                      <p className="text-xs text-muted">
                        Target {plt.targetYieldTons ?? "not set"} tons
                      </p>
                    </div>
                    <PlantingStatusSelector
                      plantingId={plt.id}
                      currentStatus={plt.status}
                    />
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/dashboard/${farm.id}/crops/${plt.id}`}>
                        Open details
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-5 pt-5">
                <dl className="flex flex-wrap gap-x-8 gap-y-2 text-xs">
                  <div>
                    <dt className="text-muted">Planted</dt>
                    <dd className="font-medium text-ink-strong">
                      {formatDate(plt.plantingDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Expected harvest</dt>
                    <dd className="font-medium text-ink-strong">
                      {formatDate(plt.expectedHarvestDate)}
                    </dd>
                  </div>
                  {plt.actualTerminationDate && (
                    <div>
                      <dt className="text-muted">Ended</dt>
                      <dd className="font-medium text-ink-strong">
                        {formatDate(plt.actualTerminationDate)}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-muted">Direct income</dt>
                    <dd className="font-medium tabular-nums text-ink-strong">
                      {formatCurrency(plt.financials.incomeNet, farm.currency || "ZAR")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Costs (net)</dt>
                    <dd className="font-medium tabular-nums text-ink-strong">
                      {formatCurrency(plt.financials.expensesNet, farm.currency || "ZAR")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Net margin</dt>
                    <dd className="font-medium tabular-nums text-ink-strong">
                      {formatCurrency(plt.financials.netMarginNet, farm.currency || "ZAR")}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-ink-strong">
                    Field work ({plt.activities.length})
                  </h3>

                  {plt.activities.length === 0 ? (
                    <p className="text-xs text-muted">
                      No field work recorded for this planting yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {plt.activities.map((act) => (
                        <li
                          key={act.id}
                          className="space-y-2 border border-line p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="text-sm font-medium text-ink-strong">
                                {activityLabel(act.activityType)}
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
                                {act.chemicalApplication.applicationRatePerHa} L
                                per ha,{" "}
                                {act.chemicalApplication.waterVolumePerHa} L of
                                water per ha · No harvest for{" "}
                                {act.chemicalApplication.phiDays} days
                              </p>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Crop varieties</CardTitle>
          <CardDescription>
            The crops you can choose from when you add a planting
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.catalog.length === 0 ? (
            <p className="text-sm text-muted">No crop varieties added yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line-strong text-xs font-medium text-muted">
                    <th scope="col" className="py-2 pe-4 text-start">
                      Crop
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Variety
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start">
                      Botanical name
                    </th>
                    <th scope="col" className="py-2 text-end">
                      Days to mature
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.catalog.map((cat) => (
                    <tr
                      key={cat.id}
                      className="border-b border-line last:border-b-0"
                    >
                      <td className="py-3 pe-4 font-medium text-ink-strong">
                        {cat.commonName}
                      </td>
                      <td className="py-3 pe-4 text-ink">{cat.variety}</td>
                      <td className="py-3 pe-4 italic text-muted">
                        {cat.botanicalName}
                      </td>
                      <td className="py-3 text-end tabular-nums text-ink-strong">
                        {cat.typicalDaysToMaturity}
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

export default function CropsPage({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-line pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
          Crops
        </h1>
        <p className="text-sm text-muted">
          What is planted where, the work done in the fields, and when each crop
          is ready to harvest.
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
        <CachedCropsContent params={params} />
      </React.Suspense>
    </div>
  );
}
