"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AddPurchaseLineForm } from "@/components/forms/add-purchase-line-form";

interface AddPurchaseLineDialogProps {
  purchase: {
    id: string;
    vendorName: string;
    invoiceNumber: string | null;
  };
  currency?: string;
  cropOptions?: { id: string; label: string }[];
  cropPlantings?: {
    id: string;
    label: string;
    cropCatalogId?: string;
  }[];
  livestockGroups?: {
    id: string;
    label: string;
    species?: string;
  }[];
  inventoryItems?: { id: string; name: string; category: string }[];
  buttonVariant?: "default" | "outline" | "secondary" | "ghost";
  buttonSize?: "default" | "sm" | "lg" | "icon";
  buttonLabel?: string;
}

export function AddPurchaseLineDialog({
  purchase,
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  inventoryItems = [],
  buttonVariant = "outline",
  buttonSize = "sm",
  buttonLabel = "Add line",
}: AddPurchaseLineDialogProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} size={buttonSize} className="h-8 text-xs">
          <Plus className="h-3 w-3" />
          {buttonLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a line to this purchase</DialogTitle>
          <DialogDescription>
            {purchase.vendorName} ({purchase.invoiceNumber || "no invoice number"}).
            Choose whether this line is stock for the farm, a crop input,
            livestock feed or a general cost.
          </DialogDescription>
        </DialogHeader>
        <AddPurchaseLineForm
          purchaseId={purchase.id}
          vendorName={purchase.vendorName}
          currency={currency}
          cropOptions={cropOptions}
          cropPlantings={cropPlantings}
          livestockGroups={livestockGroups}
          inventoryItems={inventoryItems}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
