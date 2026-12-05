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
  cropPlantings?: { id: string; label: string }[];
  livestockGroups?: { id: string; label: string }[];
}

export function UploadReceiptDialog({
  currency = "ZAR",
  cropPlantings = [],
  livestockGroups = [],
}: UploadReceiptDialogProps = {}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <CloudUpload className="h-3.5 w-3.5" />
          Add a purchase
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
          cropPlantings={cropPlantings}
          livestockGroups={livestockGroups}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
