"use client";

import * as React from "react";
import { Plus, KeyRound, Power } from "lucide-react";
import { toggleFarmWorkerStatusAction } from "@/lib/actions";
import { FarmWorkerForm } from "@/components/forms/farm-worker-form";
import { AuthModalForm } from "@/components/forms/auth-modal-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CreateFarmWorkerDialog() {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-3.5 w-3.5" />
          Add worker
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a field worker</DialogTitle>
          <DialogDescription>
            Add a farm worker, seasonal worker, contractor or vet. They do not
            need a login.
          </DialogDescription>
        </DialogHeader>
        <FarmWorkerForm onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function WorkerStatusToggleButton({
  workerId,
  isActive,
}: {
  workerId: string;
  isActive: boolean;
}) {
  const [isPending, startTransition] = React.useTransition();

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={() => {
        startTransition(() => {
          toggleFarmWorkerStatusAction(workerId, !isActive);
        });
      }}
      className="h-7 text-xs"
    >
      <Power className="h-3 w-3" />
      {isActive ? "Deactivate" : "Reactivate"}
    </Button>
  );
}

export { InviteUserDialog } from "@/components/invite-user-dialog";

export function BetterAuthLiveModal() {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <KeyRound className="h-3.5 w-3.5" />
          Sign in or create an account
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign in</DialogTitle>
          <DialogDescription>
            Sign in to your farm account, or create a new one.
          </DialogDescription>
        </DialogHeader>
        <AuthModalForm onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
