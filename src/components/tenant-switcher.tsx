"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Settings2, LogOut } from "lucide-react";
import { switchActiveFarmAction } from "@/lib/actions";
import { authClient } from "@/lib/auth-client";
import { NewFarmForm } from "@/components/forms/new-farm-form";
import { EditFarmDialog } from "@/components/edit-farm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FarmOrg {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
  legalEntityName: string | null;
  metadata?: string | null;
}

interface SystemUser {
  id: string;
  name: string;
  email: string;
}

export function TenantSwitcher({
  currentFarm,
  allFarms = [],
  currentUser,
  memberRole = "owner",
}: {
  currentFarm?: FarmOrg;
  allFarms?: FarmOrg[];
  currentUser?: SystemUser;
  memberRole?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [openNewFarm, setOpenNewFarm] = React.useState(false);

  async function handleSignOut() {
    try {
      await authClient.signOut().catch(() => {});
    } catch {
      // Ignored
    }
    router.push("/login");
  }

  return (
    <div className="space-y-3">
      <div className="border border-line-strong bg-surface p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-strong">Farm</span>
          <div className="flex items-center gap-3">
            {currentFarm && (memberRole === "owner" || memberRole === "admin") && (
              <EditFarmDialog
                farm={currentFarm}
                trigger={
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs text-ink transition-colors hover:text-ink-strong cursor-pointer"
                    title="Edit farm details and currency"
                  >
                    <Settings2 className="h-3 w-3" /> Edit
                  </button>
                }
              />
            )}
            <Dialog open={openNewFarm} onOpenChange={setOpenNewFarm}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs text-ink transition-colors hover:text-ink-strong cursor-pointer"
                  title="Add another farm"
                >
                  <Plus className="h-3 w-3" /> New farm
                </button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add a farm</DialogTitle>
                  <DialogDescription>
                    Add another farm, estate or farming business to your
                    account.
                  </DialogDescription>
                </DialogHeader>
                <NewFarmForm onSuccess={() => setOpenNewFarm(false)} />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {allFarms && allFarms.length > 0 && currentFarm ? (
          <Select
            disabled={isPending}
            value={currentFarm.id}
            onValueChange={(nextId) => {
              startTransition(async () => {
                await switchActiveFarmAction(nextId);
                router.push(`/dashboard/${nextId}`);
              });
            }}
          >
            <SelectTrigger aria-label="Farm" className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {allFarms.map((f) => (
                <SelectItem key={f.id} value={f.id} className="text-xs">
                  {f.name} ({f.currency})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="py-1 text-xs text-muted">No farms added yet</p>
        )}

        {currentFarm && (
          <p className="mt-2 text-xs text-muted">
            {currentFarm.currency} · {currentFarm.timezone.replace("Africa/", "")}
          </p>
        )}
      </div>

      <div className="border border-line-strong bg-surface p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-night text-xs font-semibold text-white">
            {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : "U"}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink-strong">
              {currentUser?.name || "Signed in"}
            </p>
            <p className="truncate text-xs text-muted">
              {currentUser?.email || ""}
            </p>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
          <span className="text-xs capitalize text-muted">{memberRole}</span>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-strong transition-colors hover:text-muted cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
