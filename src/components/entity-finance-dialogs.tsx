"use client";

import * as React from "react";
import { Receipt, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DirectEntityExpenseForm } from "@/components/forms/direct-entity-expense-form";
import { DirectEntityIncomeForm } from "@/components/forms/direct-entity-income-form";
import type {
  ExistingPurchaseOption,
  ExistingSaleOption,
  MappablePurchaseLineOption,
  MappableSaleLineOption,
} from "@/lib/queries";

interface EntityFinanceDialogProps {
  entityType: "crop_planting" | "livestock_group";
  entityId: string;
  entityLabel: string;
  currency?: string;
  buttonVariant?: "default" | "outline" | "secondary" | "ghost";
  buttonSize?: "default" | "sm" | "lg" | "icon";
  buttonLabel?: string;
}

export function RecordDirectExpenseDialog({
  entityType,
  entityId,
  entityLabel,
  currency = "ZAR",
  existingPurchases = [],
  mappablePurchaseLines = [],
  suppliers = [],
  buttonVariant = "outline",
  buttonSize = "sm",
  buttonLabel = "Add direct cost",
}: EntityFinanceDialogProps & {
  existingPurchases?: ExistingPurchaseOption[];
  mappablePurchaseLines?: MappablePurchaseLineOption[];
  suppliers?: {
    id: string;
    name: string;
    category: string;
    label: string;
  }[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} size={buttonSize}>
          <Receipt className="h-3.5 w-3.5" />
          {buttonLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add direct cost</DialogTitle>
          <DialogDescription>
            Record a new cost, add a line to an existing purchase, or map an
            existing purchase line item to {entityLabel}.
          </DialogDescription>
        </DialogHeader>
        <DirectEntityExpenseForm
          entityType={entityType}
          entityId={entityId}
          entityLabel={entityLabel}
          currency={currency}
          existingPurchases={existingPurchases}
          mappablePurchaseLines={mappablePurchaseLines}
          suppliers={suppliers}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function RecordDirectIncomeDialog({
  entityType,
  entityId,
  entityLabel,
  currency = "ZAR",
  existingSales = [],
  mappableSaleLines = [],
  buttonVariant = "default",
  buttonSize = "sm",
  buttonLabel = "Record income",
}: EntityFinanceDialogProps & {
  existingSales?: ExistingSaleOption[];
  mappableSaleLines?: MappableSaleLineOption[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} size={buttonSize}>
          <TrendingUp className="h-3.5 w-3.5" />
          {buttonLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record direct income</DialogTitle>
          <DialogDescription>
            Record a new sale, add a line to an existing sale, or map an
            existing sale line item to {entityLabel}.
          </DialogDescription>
        </DialogHeader>
        <DirectEntityIncomeForm
          entityType={entityType}
          entityId={entityId}
          entityLabel={entityLabel}
          currency={currency}
          existingSales={existingSales}
          mappableSaleLines={mappableSaleLines}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
