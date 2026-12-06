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
  buttonVariant = "outline",
  buttonSize = "sm",
  buttonLabel = "Add direct cost",
}: EntityFinanceDialogProps) {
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
            Record a supplier invoice, contractor charge, feed, vet bill or input
            paid directly for {entityLabel}. This automatically updates Purchases
            and Finances.
          </DialogDescription>
        </DialogHeader>
        <DirectEntityExpenseForm
          entityType={entityType}
          entityId={entityId}
          entityLabel={entityLabel}
          currency={currency}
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
  buttonVariant = "default",
  buttonSize = "sm",
  buttonLabel = "Record income",
}: EntityFinanceDialogProps) {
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
            Record a sale or revenue earned directly from {entityLabel}. This
            automatically updates Finances.
          </DialogDescription>
        </DialogHeader>
        <DirectEntityIncomeForm
          entityType={entityType}
          entityId={entityId}
          entityLabel={entityLabel}
          currency={currency}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
