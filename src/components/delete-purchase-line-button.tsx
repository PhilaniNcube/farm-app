"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { deletePurchaseLineItemAction } from "@/lib/actions";

export function DeletePurchaseLineButton({ lineId }: { lineId: string }) {
  const [isPending, startTransition] = React.useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        if (confirm("Remove this line from the purchase?")) {
          startTransition(async () => {
            const fd = new FormData();
            fd.set("lineId", lineId);
            await deletePurchaseLineItemAction(fd);
          });
        }
      }}
      className="relative inline-flex h-7 w-7 items-center justify-center text-muted transition-colors hover:bg-surface-strong hover:text-ink-strong disabled:opacity-50 cursor-pointer"
      title="Remove line"
    >
      <Trash2 className="h-3.5 w-3.5" />
      <span className="sr-only">Remove line</span>
    </button>
  );
}
