import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getActiveTenantContext } from "@/lib/tenant-context";

async function DashboardRedirector() {
  const ctx = await getActiveTenantContext();
  if (ctx?.farm?.id) {
    redirect(`/dashboard/${ctx.farm.id}`);
  } else {
    redirect("/login");
  }
  return null;
}

export default function DashboardRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh w-full items-center justify-center bg-surface">
          <div className="space-y-3 text-center">
            <div className="mx-auto h-1 w-32 animate-pulse bg-ink-strong" />
            <p className="text-sm text-muted">Opening your farm</p>
          </div>
        </div>
      }
    >
      <DashboardRedirector />
    </Suspense>
  );
}
