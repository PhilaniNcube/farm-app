import * as React from "react";
import { AppShell } from "@/components/app-shell";

async function DynamicAppShell({
  params,
  children,
}: {
  params: Promise<any>;
  children: React.ReactNode;
}) {
  const resolvedParams = await params;
  const tenant_id = resolvedParams?.tenant_id as string;
  return <AppShell tenantId={tenant_id}>{children}</AppShell>;
}

export default function DashboardTenantLayout(props: {
  children: React.ReactNode;
  params: Promise<any>;
}) {
  return (
    <React.Suspense fallback={<AppShell>{props.children}</AppShell>}>
      <DynamicAppShell params={props.params}>
        {props.children}
      </DynamicAppShell>
    </React.Suspense>
  );
}
