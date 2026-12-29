import * as React from "react";
import Link from "next/link";
import { Sprout, Globe } from "lucide-react";
import { getActiveTenantContext } from "@/lib/tenant-context";
import { TenantSwitcher } from "./tenant-switcher";
import { NavLinks, type NavItem } from "./nav-links";
import { Skeleton } from "@/components/ui/skeleton";

async function DynamicTenantHeader({ tenantId }: { tenantId?: string }) {
  const ctx = await getActiveTenantContext(tenantId);
  return (
    <TenantSwitcher
      currentFarm={ctx.farm}
      allFarms={ctx.allFarms}
      currentUser={ctx.user}
      memberRole={ctx.memberRole}
    />
  );
}

export function AppShell({
  children,
  tenantId,
}: {
  children: React.ReactNode;
  tenantId?: string;
}) {
  const activeTenant = tenantId || "";
  const homeHref = activeTenant ? `/dashboard/${activeTenant}` : "/dashboard";
  const sectionHref = (section: string) =>
    activeTenant ? `/dashboard/${activeTenant}/${section}` : `/${section}`;

  const navItems: NavItem[] = [
    { href: homeHref, label: "Overview", icon: "overview", exact: true },
    { href: sectionHref("parcels"), label: "Land", icon: "land" },
    { href: sectionHref("crops"), label: "Crops", icon: "crops" },
    { href: sectionHref("livestock"), label: "Livestock", icon: "livestock" },
    { href: sectionHref("identity"), label: "People", icon: "people" },
    { href: sectionHref("suppliers"), label: "Suppliers", icon: "suppliers" },
    { href: sectionHref("storage"), label: "Purchases", icon: "purchases" },
    { href: sectionHref("finances"), label: "Finances", icon: "finances" },
  ];

  return (
    <div className="relative min-h-dvh w-full flex flex-col lg:flex-row bg-surface">
      <aside className="w-full shrink-0 bg-paper border-b border-line lg:sticky lg:inset-bs-0 lg:h-dvh lg:w-72 lg:border-b-0 lg:border-e flex flex-col">
        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">
          <Link href={homeHref} className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-night text-white">
              <Sprout className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-ink-strong">
              AgriPulse
            </span>
          </Link>

          <React.Suspense
            fallback={
              <div className="space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            }
          >
            <DynamicTenantHeader tenantId={tenantId} />
          </React.Suspense>

          <NavLinks items={navItems} />
        </div>

        <div className="border-t border-line p-5">
          <Link
            href="/"
            className="flex items-center gap-2.5 px-3 py-2 text-sm text-ink transition-colors hover:bg-surface-strong hover:text-ink-strong"
          >
            <Globe className="h-4 w-4 shrink-0" />
            Public site
          </Link>
        </div>
      </aside>

      <main className="relative min-w-0 flex-1">
        <div className="mx-auto w-full max-w-7xl p-5 sm:p-8 lg:p-10">
          {children}
        </div>
      </main>
    </div>
  );
}
