import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getActiveTenantContext } from "@/lib/tenant-context";

async function LivestockRedirect() {
  const { farm } = await getActiveTenantContext();
  if (!farm?.id) redirect("/login");
  redirect(`/dashboard/${farm.id}/livestock`);
  return null;
}

export default function LivestockRedirectPage() {
  return (
    <Suspense fallback={<OpeningFarm />}>
      <LivestockRedirect />
    </Suspense>
  );
}

function OpeningFarm() {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-surface">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-1 w-32 animate-pulse bg-ink-strong" />
        <p className="text-sm text-muted">Opening your farm</p>
      </div>
    </div>
  );
}
