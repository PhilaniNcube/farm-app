"use client";

import * as React from "react";
import { Pencil, MapPinned } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  EditLandParcelForm,
  type LandParcelEditData,
} from "@/components/forms/edit-land-parcel-form";

export function EditParcelDialog({
  parcel,
  existingParcels,
  trigger,
}: {
  parcel: LandParcelEditData;
  existingParcels: { id: string; name: string; code: string | null }[];
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ? (
          trigger
        ) : (
          <Button size="sm" variant="outline" className="h-7 text-xs">
            <Pencil className="h-3 w-3" />
            Edit
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPinned className="h-4 w-4 text-ink-strong" />
            Edit {parcel.name}
          </DialogTitle>
          <DialogDescription>
            Change the size, type, boundaries or the part of the farm this
            belongs to.
          </DialogDescription>
        </DialogHeader>
        <EditLandParcelForm
          parcel={parcel}
          existingParcels={existingParcels}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
