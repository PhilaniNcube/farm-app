import * as React from "react";
import { Pencil } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { getCachedLandParcels } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ParcelCreateDialog } from "@/components/parcel-create-dialog";
import { EditParcelDialog } from "@/components/edit-parcel-dialog";
import {
  DeleteExpenseButton,
  RecordExpenseDialog,
} from "@/components/finance-dialogs";
import { formatCurrency, formatDate, formatNumber, plural } from "@/lib/utils";
import {
  expenseCategoryLabels,
  parcelTypeLabels,
  plainLabel,
  plantingStatusLabels,
} from "@/lib/labels";

function typeLabel(type: string) {
  return plainLabel(parcelTypeLabels, type);
}

function statusLabel(status: string) {
  return plainLabel(plantingStatusLabels, status);
}

function detailLabel(key: string) {
  const words = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}

async function CachedParcelsContent({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  const resolvedParams = (await params) || ({} as { tenant_id?: string });
  const tenant_id = resolvedParams.tenant_id;
  const { farm } = await getActiveTenantContext(tenant_id);
  const {
    parcels,
    cropOptions,
    cropPlantings,
    livestockGroups,
    workers,
    suppliers,
    parcelOptions,
  } = await getCachedLandParcels(farm.id);

  const currency = farm.currency || "ZAR";
  const totalArea = parcels.reduce((sum, p) => sum + (p.areaHectares || 0), 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          <span className="font-semibold text-ink-strong">{farm.name}</span> has{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(parcels.length, "field or camp", "fields and camps")}
          </span>
          , covering{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {formatNumber(totalArea)} ha
          </span>{" "}
          in total.
        </p>
        <ParcelCreateDialog
          existingParcels={parcels.map((p) => ({
            id: p.id,
            name: p.name,
            code: p.code,
          }))}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink-strong">
          Field plan
        </h2>
        <ul className="grid grid-cols-1 gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {parcels.map((p) => {
            const activePlanting = p.plantings.find(
              (plt) => plt.status === "in_ground" || plt.status === "planned"
            );
            const headCount = p.activeLivestock.reduce(
              (acc, l) => acc + l.currentHeadCount,
              0
            );

            return (
              <li
                key={p.id}
                className="flex flex-col justify-between gap-4 bg-paper p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-muted">{p.code || "No code"}</p>
                    <p className="text-sm font-semibold text-ink-strong">
                      {p.name}
                    </p>
                    {p.parentParcelName && (
                      <p className="text-xs text-muted">
                        Part of {p.parentParcelName}
                      </p>
                    )}
                  </div>
                  <EditParcelDialog
                    parcel={p}
                    existingParcels={parcels
                      .filter((item) => item.id !== p.id)
                      .map((item) => ({
                        id: item.id,
                        name: item.name,
                        code: item.code,
                      }))}
                    trigger={
                      <button
                        type="button"
                        className="flex h-7 w-7 shrink-0 items-center justify-center text-muted transition-colors hover:bg-surface-strong hover:text-ink-strong cursor-pointer"
                        title={`Edit ${p.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span className="sr-only">Edit {p.name}</span>
                      </button>
                    }
                  />
                </div>

                <div className="flex items-baseline justify-between gap-2 border-t border-line pt-2 text-xs">
                  <span className="min-w-0 truncate text-muted">
                    {activePlanting
                      ? `${activePlanting.crop?.commonName} (${statusLabel(
                          activePlanting.status
                        ).toLowerCase()})`
                      : headCount > 0
                      ? `${formatNumber(headCount, 0)} animals grazing`
                      : "Empty"}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-ink-strong">
                    {formatNumber(p.areaHectares)} ha
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink-strong">
          Field details
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {parcels.map((parcel) => {
            const parsedMeta = (() => {
              try {
                return JSON.parse(parcel.metadata || "{}");
              } catch {
                return {};
              }
            })();
            const details = Object.entries(parsedMeta);

            return (
              <Card key={parcel.id} className="flex flex-col justify-between">
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <CardTitle>{parcel.name}</CardTitle>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{typeLabel(parcel.type)}</Badge>
                      <span className="text-xs tabular-nums text-muted">
                        {formatNumber(parcel.areaHectares)} ha
                      </span>
                    </div>
                    {parcel.parentParcelName && (
                      <p className="text-xs text-muted">
                        Part of {parcel.parentParcelName}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <RecordExpenseDialog
                      currency={currency}
                      cropOptions={cropOptions}
                      cropPlantings={cropPlantings}
                      livestockGroups={livestockGroups}
                      workers={workers}
                      suppliers={suppliers}
                      parcels={parcelOptions}
                      defaultLandParcelId={parcel.id}
                    />
                    <EditParcelDialog
                      parcel={parcel}
                      existingParcels={parcels
                        .filter((p) => p.id !== parcel.id)
                        .map((p) => ({
                          id: p.id,
                          name: p.name,
                          code: p.code,
                        }))}
                    />
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-xs">
                  {details.length > 0 && (
                    <dl className="grid grid-cols-1 gap-2 border border-line bg-surface p-3 sm:grid-cols-2">
                      {details.map(([key, value]) => (
                        <div key={key}>
                          <dt className="text-muted">{detailLabel(key)}</dt>
                          <dd className="font-medium text-ink-strong">
                            {String(value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {parcel.plantings.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-semibold text-ink-strong">
                        Plantings ({parcel.plantings.length})
                      </h3>
                      <ul className="divide-y divide-line border-t border-line">
                        {parcel.plantings.map((plt) => (
                          <li
                            key={plt.id}
                            className="flex items-center justify-between gap-4 py-2"
                          >
                            <span className="text-ink-strong">
                              {plt.crop?.commonName}{" "}
                              <span className="text-muted">
                                ({plt.seasonIdentifier})
                              </span>
                            </span>
                            <span className="shrink-0 text-muted">
                              {statusLabel(plt.status)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {parcel.activeLivestock.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-semibold text-ink-strong">
                        Animals here now ({parcel.activeLivestock.length})
                      </h3>
                      <ul className="divide-y divide-line border-t border-line">
                        {parcel.activeLivestock.map((lvs) => (
                          <li
                            key={lvs.id}
                            className="flex items-center justify-between gap-4 py-2"
                          >
                            <span className="text-ink-strong">
                              {lvs.identifier}{" "}
                              <span className="text-muted">
                                ({lvs.breed || lvs.species})
                              </span>
                            </span>
                            <span className="shrink-0 font-medium tabular-nums text-ink-strong">
                              {formatNumber(lvs.currentHeadCount, 0)} animals
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {parcel.expenses.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="font-semibold text-ink-strong">
                          Expenses ({parcel.expenses.length})
                        </h3>
                        <span className="tabular-nums font-medium text-ink-strong">
                          {formatCurrency(parcel.expensesTotalNet, currency)} net
                        </span>
                      </div>
                      <ul className="divide-y divide-line border-t border-line">
                        {parcel.expenses.map((exp) => (
                          <li
                            key={exp.id}
                            className={`flex items-center justify-between gap-3 py-2 ${exp.isCancelled ? "opacity-50" : ""}`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <span className="block font-medium text-ink-strong">
                                {exp.description}
                              </span>
                              <span className="block text-muted">
                                {formatDate(exp.expenseDate)} ·{" "}
                                {plainLabel(expenseCategoryLabels, exp.category)}{" "}
                                · {exp.payeeName}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <span className="font-medium tabular-nums text-ink-strong">
                                {formatCurrency(exp.amountNet, currency)}
                              </span>
                              <DeleteExpenseButton expenseId={exp.id} />
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {parcel.boundaryGeojson && (
                    <p className="text-muted">Boundary recorded on the map</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function ParcelsPage({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-line pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
          Land
        </h1>
        <p className="text-sm text-muted">
          Fields, camps and other parts of the farm, with their size and what is
          on them.
        </p>
      </header>

      <React.Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-56 w-full" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          </div>
        }
      >
        <CachedParcelsContent params={params} />
      </React.Suspense>
    </div>
  );
}
