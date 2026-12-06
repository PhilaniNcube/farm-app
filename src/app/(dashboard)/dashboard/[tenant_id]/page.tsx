import * as React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { getCachedFarmOverview } from "@/lib/queries";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EditFarmDialog } from "@/components/edit-farm-dialog";
import { formatCurrency, formatNumber, formatDate, plural } from "@/lib/utils";
import { plainLabel, plantingStatusLabels } from "@/lib/labels";

function statusLabel(status: string) {
  return plainLabel(plantingStatusLabels, status);
}

function StatTile({
  label,
  value,
  detail,
  href,
  linkLabel,
}: {
  label: string;
  value: string;
  detail: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 border border-line bg-paper p-5">
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className="text-2xl font-bold tracking-tight tabular-nums text-ink-strong">
          {value}
        </p>
        <p className="text-xs leading-relaxed text-muted">{detail}</p>
      </div>
      <Link
        href={href}
        className="inline-flex items-center gap-1 text-xs font-medium text-ink-strong underline-offset-4 hover:underline"
      >
        {linkLabel}
        <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

async function CachedFarmDashboardContent({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  const resolvedParams = (await params) || ({} as { tenant_id?: string });
  const tenant_id = resolvedParams.tenant_id;
  const { farm, user, memberRole } = await getActiveTenantContext(tenant_id);
  const data = await getCachedFarmOverview(farm.id);

  const farmId = farm.id;

  const meta = (() => {
    try {
      return JSON.parse(data.farm?.metadata || "{}");
    } catch {
      return {};
    }
  })();

  const farmDetails = [
    data.farm?.slug ? `Farm code ${data.farm.slug.toUpperCase()}` : null,
    data.farm?.legalEntityName || null,
    meta.province
      ? [meta.province, meta.nearestTown].filter(Boolean).join(", ")
      : null,
  ].filter(Boolean);

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 border border-line bg-paper p-5 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-ink-strong">
            {data.farm?.name}
          </h2>
          {farmDetails.length > 0 && (
            <p className="text-xs leading-relaxed text-muted">
              {farmDetails.join(" · ")}
            </p>
          )}
          <p className="text-xs leading-relaxed text-muted">
            Signed in as {user.name} ({memberRole})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(memberRole === "owner" || memberRole === "admin") && data.farm && (
            <EditFarmDialog farm={data.farm} />
          )}
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/${farmId}/parcels`}>Manage land</Link>
          </Button>
          <Button asChild size="sm">
            <Link href={`/dashboard/${farmId}/crops`}>Manage crops</Link>
          </Button>
        </div>
      </section>

      <section
        aria-label="Farm at a glance"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatTile
          label="Land"
          value={`${formatNumber(data.metrics.totalHectares)} ha`}
          detail={plural(
            data.metrics.totalParcels,
            "field or camp",
            "fields and camps"
          )}
          href={`/dashboard/${farmId}/parcels`}
          linkLabel="Open land"
        />
        <StatTile
          label="Crops planted"
          value={`${formatNumber(data.metrics.plantedHectares)} ha`}
          detail={plural(
            data.metrics.activePlantingsCount,
            "planting this season",
            "plantings this season"
          )}
          href={`/dashboard/${farmId}/crops`}
          linkLabel="Open crops"
        />
        <StatTile
          label="Animals"
          value={formatNumber(data.metrics.totalHeadCount, 0)}
          detail={`${data.metrics.individualStockCount} tracked one by one, ${data.metrics.cohortBatchCount} kept as groups`}
          href={`/dashboard/${farmId}/livestock`}
          linkLabel="Open livestock"
        />
        <StatTile
          label="Net margin (net)"
          value={formatCurrency(
            data.metrics.netProfitNet,
            data.farm?.currency || "ZAR"
          )}
          detail={`${plural(
            data.metrics.enterpriseCount,
            "crop & animal enterprise",
            "crop & animal enterprises"
          )} · Stock ${formatCurrency(
            data.metrics.inventoryValue,
            data.farm?.currency || "ZAR"
          )}`}
          href={`/dashboard/${farmId}/finances`}
          linkLabel="Open finances"
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="space-y-1.5">
              <CardTitle>Plantings</CardTitle>
              <CardDescription>
                What is growing where, and how much land it covers
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/${farmId}/crops`}>All plantings</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentPlantings.length === 0 ? (
              <p className="py-4 text-sm text-muted">
                No plantings recorded for this farm yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line-strong text-xs font-medium text-muted">
                      <th scope="col" className="py-2 pe-4 text-start">
                        Crop
                      </th>
                      <th scope="col" className="py-2 pe-4 text-start">
                        Field
                      </th>
                      <th scope="col" className="py-2 pe-4 text-start">
                        Status
                      </th>
                      <th scope="col" className="py-2 text-end">
                        Area
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentPlantings.map((plt) => (
                      <tr key={plt.id} className="border-b border-line last:border-b-0">
                        <td className="py-3 pe-4">
                          <Link
                            href={`/dashboard/${farmId}/crops/${plt.id}`}
                            className="font-medium text-ink-strong underline-offset-4 hover:underline"
                          >
                            {plt.crop?.commonName || "Crop"}
                          </Link>
                          {plt.crop?.variety && (
                            <span className="block text-xs text-muted">
                              {plt.crop.variety}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pe-4 text-muted">
                          {plt.parcel?.name || "Not set"}
                        </td>
                        <td className="py-3 pe-4 text-muted">
                          {statusLabel(plt.status)}
                        </td>
                        <td className="py-3 text-end tabular-nums text-ink-strong">
                          {formatNumber(plt.allocatedHectares)} ha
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
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="space-y-1.5">
              <CardTitle>Livestock</CardTitle>
              <CardDescription>
                Animals on the farm and the camp they are in
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/${farmId}/livestock`}>All livestock</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentLivestock.length === 0 ? (
              <p className="py-4 text-sm text-muted">
                No animals recorded for this farm yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line-strong text-xs font-medium text-muted">
                      <th scope="col" className="py-2 pe-4 text-start">
                        Name
                      </th>
                      <th scope="col" className="py-2 pe-4 text-start">
                        Camp
                      </th>
                      <th scope="col" className="py-2 pe-4 text-start">
                        Kept as
                      </th>
                      <th scope="col" className="py-2 text-end">
                        Animals
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentLivestock.map((lvs) => (
                      <tr key={lvs.id} className="border-b border-line last:border-b-0">
                        <td className="py-3 pe-4">
                          <Link
                            href={`/dashboard/${farmId}/livestock/${lvs.id}`}
                            className="font-medium text-ink-strong underline-offset-4 hover:underline"
                          >
                            {lvs.identifier}
                          </Link>
                          <span className="block text-xs text-muted">
                            {lvs.breed || lvs.species}
                          </span>
                        </td>
                        <td className="py-3 pe-4 text-muted">
                          {lvs.parcel?.name || "Not assigned"}
                        </td>
                        <td className="py-3 pe-4 text-muted">
                          {lvs.trackingMode === "individual"
                            ? "One by one"
                            : "Group"}
                        </td>
                        <td className="py-3 text-end tabular-nums text-ink-strong">
                          {formatNumber(lvs.currentHeadCount, 0)}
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Recent harvests</CardTitle>
            <CardDescription>
              The latest harvests recorded, with quantity and grade
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.yields.length === 0 ? (
              <p className="text-sm text-muted">
                No harvests recorded for this farm yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {data.yields.map((y) => (
                  <li key={y.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="text-sm font-medium text-ink-strong">
                        {y.commodityName}
                      </span>
                      <span className="text-sm tabular-nums text-ink-strong">
                        {formatNumber(y.quantity)} {y.unitOfMeasure}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      {y.qualityGrade} · {formatDate(y.harvestedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Where to go next</CardTitle>
            <CardDescription>
              The main parts of the farm, and what you can do in each
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2">
              {[
                {
                  href: `/dashboard/${farmId}/parcels`,
                  title: "Land",
                  text: "Fields, camps and their size, soil and boundaries.",
                },
                {
                  href: `/dashboard/${farmId}/crops`,
                  title: "Crops",
                  text: "Plantings, field work and sprays, with harvest dates.",
                },
                {
                  href: `/dashboard/${farmId}/livestock`,
                  title: "Livestock",
                  text: "Animals, weights, health treatments and camp moves.",
                },
                {
                  href: `/dashboard/${farmId}/storage`,
                  title: "Purchases",
                  text: "Supplier invoices, receipts and stock on hand.",
                },
                {
                  href: `/dashboard/${farmId}/finances`,
                  title: "Finances",
                  text: "Separate P&L, sales and expenses per crop and animal.",
                },
              ].map((item) => (
                <li key={item.href} className="bg-paper">
                  <Link
                    href={item.href}
                    className="flex h-full items-start justify-between gap-4 p-4 transition-colors hover:bg-surface-strong"
                  >
                    <span className="space-y-1">
                      <span className="block text-sm font-semibold text-ink-strong">
                        {item.title}
                      </span>
                      <span className="block text-xs leading-relaxed text-muted">
                        {item.text}
                      </span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage({
  params,
}: {
  params: Promise<{ tenant_id: string }>;
}) {
  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-line pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-strong sm:text-3xl">
          Overview
        </h1>
        <p className="text-sm text-muted">
          A summary of your land, crops, animals, people and stock.
        </p>
      </header>

      <React.Suspense
        fallback={
          <div className="space-y-8">
            <Skeleton className="h-28 w-full" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-36 w-full" />
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Skeleton className="h-72 w-full" />
              <Skeleton className="h-72 w-full" />
            </div>
          </div>
        }
      >
        <CachedFarmDashboardContent params={params} />
      </React.Suspense>
    </div>
  );
}
