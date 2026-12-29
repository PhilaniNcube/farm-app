"use client";

import * as React from "react";
import { CloudUpload } from "lucide-react";
import { UploadReceiptForm } from "@/components/forms/upload-receipt-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface UploadReceiptDialogProps {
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
  suppliers?: {
    id: string;
    name: string;
    category: string;
    label: string;
  }[];
  defaultSupplierId?: string;
  buttonVariant?: "default" | "outline" | "secondary" | "ghost";
  buttonLabel?: string;
}

export function UploadReceiptDialog({
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  suppliers = [],
  defaultSupplierId,
  buttonVariant = "default",
  buttonLabel = "Add a purchase",
}: UploadReceiptDialogProps = {}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} size="sm">
          <CloudUpload className="h-3.5 w-3.5" />
          {buttonLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a purchase</DialogTitle>
          <DialogDescription>
            Enter the supplier and the amount, and attach the invoice or
            receipt. You can add the individual lines now or later.
          </DialogDescription>
        </DialogHeader>
        <UploadReceiptForm
          currency={currency}
          cropOptions={cropOptions}
          cropPlantings={cropPlantings}
          livestockGroups={livestockGroups}
          suppliers={suppliers}
          defaultSupplierId={defaultSupplierId}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
