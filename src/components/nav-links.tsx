"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Map,
  Sprout,
  Beef,
  Users,
  Store,
  ReceiptText,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";

const icons = {
  overview: LayoutGrid,
  land: Map,
  crops: Sprout,
  livestock: Beef,
  people: Users,
  suppliers: Store,
  purchases: ReceiptText,
  finances: BarChart3,
} as const;

export type NavIcon = keyof typeof icons;

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  exact?: boolean;
}

function NavList({ items, pathname }: { items: NavItem[]; pathname?: string }) {
  return (
    <nav aria-label="Farm sections">
      <ul className="flex flex-wrap gap-1 pb-1 lg:flex-col lg:gap-0.5 lg:pb-0">
        {items.map((item) => {
          const Icon = icons[item.icon];
          const isActive = pathname
            ? item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href)
            : false;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors lg:border-b-0 lg:border-s-2",
                  isActive
                    ? "border-night bg-surface-strong font-semibold text-ink-strong"
                    : "border-transparent text-ink hover:bg-surface-strong hover:text-ink-strong"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ActiveNavList({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return <NavList items={items} pathname={pathname} />;
}

export function NavLinks({ items }: { items: NavItem[] }) {
  return (
    <React.Suspense fallback={<NavList items={items} />}>
      <ActiveNavList items={items} />
    </React.Suspense>
  );
}
