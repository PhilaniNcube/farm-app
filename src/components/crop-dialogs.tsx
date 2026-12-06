"use client";

import * as React from "react";
import { Plus, FlaskConical, CalendarCheck } from "lucide-react";
import { updatePlantingStatusAction } from "@/lib/actions";
import { CropCatalogForm } from "@/components/forms/crop-catalog-form";
import { CropPlantingForm } from "@/components/forms/crop-planting-form";
import { CropActivityForm } from "@/components/forms/crop-activity-form";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function CropCatalogDialog() {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Plus className="h-3.5 w-3.5" />
          Add crop variety
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a crop variety</DialogTitle>
          <DialogDescription>
            Add a crop and the variety you plant, so you can use it again for
            future plantings.
          </DialogDescription>
        </DialogHeader>
        <CropCatalogForm onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function CropPlantingDialog({
  parcels,
  catalog,
  plantings,
}: {
  parcels: {
    id: string;
    name: string;
    code: string | null;
    type?: string | null;
    areaHectares: number;
  }[];
  catalog: {
    id: string;
    commonName: string;
    variety: string;
    botanicalName?: string | null;
    typicalDaysToMaturity?: number | null;
  }[];
  plantings?: {
    id?: string;
    landParcelId: string;
    seasonIdentifier?: string;
    status: string;
    allocatedHectares: number;
    targetYieldTons?: number | null;
    cropCatalogId?: string;
  }[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-3.5 w-3.5" />
          New planting
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New planting</DialogTitle>
          <DialogDescription>
            Choose a crop, a field and a season. The area cannot be more than
            the field holds.
          </DialogDescription>
        </DialogHeader>
        <CropPlantingForm
          parcels={parcels}
          catalog={catalog}
          plantings={plantings}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function LogCropActivityDialog({
  plantings,
  workers,
  inventoryBatches,
  chemicalBatches = [],
  defaultPlantingId,
}: {
  plantings: any[];
  workers: {
    id: string;
    firstName: string;
    lastName: string | null;
    workerType: string;
  }[];
  inventoryBatches?: any[];
  chemicalBatches?: any[];
  defaultPlantingId?: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <FlaskConical className="h-3.5 w-3.5" />
          Record field work
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record field work</DialogTitle>
          <DialogDescription>
            Record work done in a field: land prep, planting, weeding,
            fertilizer, sprays, pruning, checks or harvest. Stock used is taken
            off your inventory.
          </DialogDescription>
        </DialogHeader>
        <CropActivityForm
          plantings={plantings}
          workers={workers}
          inventoryBatches={inventoryBatches}
          chemicalBatches={chemicalBatches}
          defaultPlantingId={defaultPlantingId}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function PlantingStatusSelector({
  plantingId,
  currentStatus,
}: {
  plantingId: string;
  currentStatus:
    | "planned"
    | "in_ground"
    | "harvesting"
    | "terminated"
    | "destroyed";
}) {
  const [isPending, startTransition] = React.useTransition();

  return (
    <div className="inline-flex items-center gap-1.5">
      <CalendarCheck className="h-3.5 w-3.5 text-muted" />
      <Select
        disabled={isPending}
        value={currentStatus}
        onValueChange={(next) => {
          startTransition(() => {
            updatePlantingStatusAction(
              plantingId,
              next as
                | "planned"
                | "in_ground"
                | "harvesting"
                | "terminated"
                | "destroyed"
            );
          });
        }}
      >
        <SelectTrigger
          aria-label="Change the status of this planting"
          className="h-8 px-2.5 text-xs"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="planned">Planned</SelectItem>
          <SelectItem value="in_ground">Growing</SelectItem>
          <SelectItem value="harvesting">Harvesting</SelectItem>
          <SelectItem value="terminated">Finished</SelectItem>
          <SelectItem value="destroyed">Lost</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
