"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { LandParcelForm } from "@/components/forms/land-parcel-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ParcelCreateDialog({
  existingParcels,
}: {
  existingParcels: { id: string; name: string; code: string | null }[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" />
          Add a field or camp
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a field or camp</DialogTitle>
          <DialogDescription>
            Add a field, grazing camp, orchard, greenhouse or pen to the farm.
          </DialogDescription>
        </DialogHeader>
        <LandParcelForm
          existingParcels={existingParcels}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
