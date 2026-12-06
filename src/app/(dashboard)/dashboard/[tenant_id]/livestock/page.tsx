import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { getCachedLivestockSystem } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CreateLivestockDialog,
  LivestockMovementDialog,
  LivestockHealthDialog,
  LivestockWeightDialog,
} from "@/components/livestock-dialogs";
import { formatCurrency, formatDate, formatNumber, plural } from "@/lib/utils";
import { plainLabel, sexLabels, treatmentTypeLabels } from "@/lib/labels";

function treatmentLabel(type: string) {
  return plainLabel(treatmentTypeLabels, type);
}

function sexLabel(sex: string) {
  return plainLabel(sexLabels, sex);
}

async function CachedLivestockContent({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  const resolvedParams = (await params) || ({} as { tenant_id?: string });
  const tenant_id = resolvedParams.tenant_id;
  const { farm } = await getActiveTenantContext(tenant_id);
  const data = await getCachedLivestockSystem(farm.id);

  const individuals = data.groups.filter((g) => g.trackingMode === "individual");
  const cohorts = data.groups.filter((g) => g.trackingMode === "cohort_batch");
  const totalAnimals = data.groups.reduce((s, g) => s + g.currentHeadCount, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border border-line bg-paper p-5 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm text-muted">
          <span className="font-semibold tabular-nums text-ink-strong">
            {plural(totalAnimals, "animal", "animals")}
          </span>
          :{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {individuals.length}
          </span>{" "}
          tracked one by one and{" "}
          <span className="font-semibold tabular-nums text-ink-strong">
            {cohorts.length}
          </span>{" "}
          kept as groups.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <LivestockWeightDialog groups={data.groups} />
          <LivestockMovementDialog
            groups={data.groups}
            parcels={data.parcels}
          />
          <LivestockHealthDialog
            groups={data.groups}
            workers={data.workers}
            vetBatches={data.vetBatches}
          />
          <CreateLivestockDialog
            parcels={data.parcels}
            existingGroups={data.groups}
          />
        </div>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All ({data.groups.length})</TabsTrigger>
          <TabsTrigger value="individual">
            One by one ({individuals.length})
          </TabsTrigger>
          <TabsTrigger value="cohort">Groups ({cohorts.length})</TabsTrigger>
        </TabsList>

        {(["all", "individual", "cohort"] as const).map((tabKey) => {
          const filtered =
            tabKey === "all"
              ? data.groups
              : tabKey === "individual"
              ? individuals
              : cohorts;

          return (
            <TabsContent key={tabKey} value={tabKey} className="space-y-4">
              {filtered.length === 0 ? (
                <p className="border border-line bg-paper p-5 text-sm text-muted">
                  Nothing to show here yet.
                </p>
              ) : (
                filtered.map((g) => {
                  const weightGain =
                    g.latestWeight && g.previousWeight
                      ? Number(
                          (
                            g.latestWeight.weightKg - g.previousWeight.weightKg
                          ).toFixed(1)
                        )
                      : null;

                  return (
                    <Card key={g.id}>
                      <CardHeader className="border-b border-line">
                        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                          <div className="space-y-1">
                            <p className="text-xs text-muted">
                              {g.trackingMode === "individual"
                                ? "Tracked one by one"
                                : "Kept as a group"}{" "}
                              · {g.species} · {sexLabel(g.sex)}
                              {g.rfidTag ? ` · Tag ${g.rfidTag}` : ""}
                            </p>
                            <CardTitle className="text-lg">
                              <Link
                                href={`/dashboard/${farm.id}/livestock/${g.id}`}
                                className="underline-offset-4 hover:underline"
                              >
                                {g.identifier}
                                {g.breed && (
                                  <span className="font-normal text-muted">
                                    {" "}
                                    {g.breed}
                                  </span>
                                )}
                              </Link>
                            </CardTitle>
                          </div>

                          <div className="flex flex-wrap items-center gap-6">
                            {g.latestWeight && (
                              <div className="text-start md:text-end">
                                <p className="text-xs text-muted">
                                  {g.latestWeight.isSampleAverage
                                    ? "Average weight (sample)"
                                    : "Latest weight"}
                                </p>
                                <p className="text-sm font-semibold tabular-nums text-ink-strong">
                                  {g.latestWeight.weightKg} kg
                                  {weightGain !== null && (
                                    <span className="ms-1.5 text-xs font-normal text-muted">
                                      {weightGain >= 0
                                        ? `+${weightGain}`
                                        : weightGain}{" "}
                                      kg since last time
                                    </span>
                                  )}
                                </p>
                              </div>
                            )}

                            <div className="text-start md:text-end">
                              <p className="text-xs text-muted">Animals now</p>
                              <p className="text-sm font-semibold tabular-nums text-ink-strong">
                                {formatNumber(g.currentHeadCount, 0)}
                                <span className="ms-1.5 text-xs font-normal text-muted">
                                  started with{" "}
                                  {formatNumber(g.initialHeadCount, 0)}
                                </span>
                              </p>
                            </div>

                            <Button asChild variant="outline" size="sm">
                              <Link
                                href={`/dashboard/${farm.id}/livestock/${g.id}`}
                              >
                                Open details
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-5 pt-5 text-xs">
                        <dl className="flex flex-wrap gap-x-8 gap-y-2">
                          <div>
                            <dt className="text-muted">Camp</dt>
                            <dd className="font-medium text-ink-strong">
                              {g.parcel?.name || "Not assigned"}
                            </dd>
                          </div>
                          {g.birthDate && (
                            <div>
                              <dt className="text-muted">Born or arrived</dt>
                              <dd className="font-medium text-ink-strong">
                                {formatDate(g.birthDate)}
                              </dd>
                            </div>
                          )}
                          {g.sire && (
                            <div>
                              <dt className="text-muted">Father</dt>
                              <dd className="font-medium text-ink-strong">
                                {g.sire.identifier}
                              </dd>
                            </div>
                          )}
                          {g.dam && (
                            <div>
                              <dt className="text-muted">Mother</dt>
                              <dd className="font-medium text-ink-strong">
                                {g.dam.identifier}
                              </dd>
                            </div>
                          )}
                          <div>
                            <dt className="text-muted">Direct income</dt>
                            <dd className="font-medium tabular-nums text-ink-strong">
                              {formatCurrency(
                                g.financials.incomeNet,
                                farm.currency || "ZAR"
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted">Costs (net)</dt>
                            <dd className="font-medium tabular-nums text-ink-strong">
                              {formatCurrency(
                                g.financials.expensesNet,
                                farm.currency || "ZAR"
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted">Net margin</dt>
                            <dd className="font-medium tabular-nums text-ink-strong">
                              {formatCurrency(
                                g.financials.netMarginNet,
                                farm.currency || "ZAR"
                              )}
                            </dd>
                          </div>
                        </dl>

                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                          <div className="space-y-2">
                            <h3 className="font-semibold text-ink-strong">
                              Health treatments ({g.treatments.length})
                            </h3>
                            {g.treatments.length === 0 ? (
                              <p className="text-muted">
                                No health treatments recorded.
                              </p>
                            ) : (
                              <ul className="space-y-2">
                                {g.treatments.map((t) => (
                                  <li
                                    key={t.id}
                                    className="space-y-1 border border-line p-3"
                                  >
                                    <p className="font-medium text-ink-strong">
                                      {treatmentLabel(t.treatmentType)} ·{" "}
                                      {t.dosage}
                                      {t.dosageUnit}
                                      {t.administrationRoute
                                        ? ` (${t.administrationRoute})`
                                        : ""}
                                    </p>
                                    {t.meatWithdrawalDays > 0 && (
                                      <p className="font-medium text-ink-strong">
                                        No slaughter for{" "}
                                        {t.meatWithdrawalDays} days
                                      </p>
                                    )}
                                    {t.notes && (
                                      <p className="leading-relaxed text-ink">
                                        {t.notes}
                                      </p>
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
                          </div>

                          <div className="space-y-2">
                            <h3 className="font-semibold text-ink-strong">
                              Camp moves ({g.movements.length})
                            </h3>
                            {g.movements.length === 0 ? (
                              <p className="text-muted">
                                No camp moves recorded yet.
                              </p>
                            ) : (
                              <ul className="space-y-2">
                                {g.movements.map((m) => (
                                  <li
                                    key={m.id}
                                    className="space-y-1 border border-line p-3"
                                  >
                                    <p className="flex flex-wrap items-center gap-1.5 font-medium text-ink-strong">
                                      <span>
                                        {m.fromParcel?.name || "Arrival"}
                                      </span>
                                      <ArrowRight className="h-3 w-3 shrink-0 text-muted" />
                                      <span>{m.toParcel?.name}</span>
                                    </p>
                                    {m.movementReason && (
                                      <p className="leading-relaxed text-ink">
                                        {m.movementReason}
                                      </p>
                                    )}
                                    <p className="text-muted">
                                      {formatDate(m.movementAt)} ·{" "}
                                      {m.headCount} animals moved
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}

export default function LivestockPage({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-line pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
          Livestock
        </h1>
        <p className="text-sm text-muted">
          Animals on the farm: where they are, what they weigh, and the health
          treatments they have had.
        </p>
      </header>

      <React.Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-10 w-80" />
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        }
      >
        <CachedLivestockContent params={params} />
      </React.Suspense>
    </div>
  );
}
