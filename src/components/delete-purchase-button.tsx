"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deletePurchaseAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function DeletePurchaseButton({
  purchaseId,
  vendorName,
  invoiceNumber,
  totalGrossLabel,
  lineCount,
}: {
  purchaseId: string;
  vendorName: string;
  invoiceNumber?: string | null;
  totalGrossLabel: string;
  lineCount: number;
}) {
  const params = useParams<{ tenant_id?: string }>();
  const tenantId =
    typeof params?.tenant_id === "string" ? params.tenant_id : undefined;
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
    }
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      try {
        const fd = new FormData();
        if (tenantId) fd.set("farmId", tenantId);
        fd.set("purchaseId", purchaseId);
        const result = await deletePurchaseAction(fd);
        if (result.status === "error") {
          setError(result.message);
          return;
        }
        setOpen(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not delete purchase."
        );
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          title="Delete purchase"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="sr-only sm:not-sr-only">Delete</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete purchase</DialogTitle>
          <DialogDescription>
            This removes the purchase, its line items, and any unused stock
            batches created from it. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1 border border-line bg-surface p-3 text-xs">
          <p className="font-semibold text-ink-strong">{vendorName}</p>
          <p className="text-muted">
            {invoiceNumber ? `Invoice ${invoiceNumber} · ` : ""}
            {totalGrossLabel} · {lineCount} {lineCount === 1 ? "line" : "lines"}
          </p>
        </div>

        {error && (
          <div className="border border-ink-strong bg-surface-strong p-2.5 text-xs text-ink-strong">
            {error}
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={isPending}>
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" disabled={isPending} onClick={handleDelete}>
            {isPending ? "Deleting..." : "Delete purchase"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
