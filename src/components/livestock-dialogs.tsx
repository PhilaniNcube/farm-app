"use client";

import * as React from "react";
import { Plus, ArrowRightLeft, Syringe, Scale } from "lucide-react";
import { LivestockGroupForm } from "@/components/forms/livestock-group-form";
import { LivestockMovementForm } from "@/components/forms/livestock-movement-form";
import { LivestockHealthForm } from "@/components/forms/livestock-health-form";
import { LivestockWeightForm } from "@/components/forms/livestock-weight-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CreateLivestockDialog({
  parcels,
  existingGroups,
}: {
  parcels: { id: string; name: string; code: string | null }[];
  existingGroups: { id: string; identifier: string; sex: string }[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-3.5 w-3.5" />
          Add animals
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add animals</DialogTitle>
          <DialogDescription>
            Add a single animal or a group, and choose the camp they are in.
          </DialogDescription>
        </DialogHeader>
        <LivestockGroupForm
          parcels={parcels}
          existingGroups={existingGroups}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function LivestockMovementDialog({
  groups,
  parcels,
  defaultLivestockGroupId,
}: {
  groups: { id: string; identifier: string; currentHeadCount: number }[];
  parcels: { id: string; name: string; code: string | null }[];
  defaultLivestockGroupId?: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <ArrowRightLeft className="h-3.5 w-3.5" />
          Move animals
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move animals to another camp</DialogTitle>
          <DialogDescription>
            Choose where the animals are moving to and why. The move is kept in
            their history.
          </DialogDescription>
        </DialogHeader>
        <LivestockMovementForm
          groups={groups}
          parcels={parcels}
          defaultLivestockGroupId={defaultLivestockGroupId}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function LivestockHealthDialog({
  groups,
  workers,
  vetBatches,
  defaultLivestockGroupId,
}: {
  groups: { id: string; identifier: string }[];
  workers: {
    id: string;
    firstName: string;
    lastName: string | null;
    workerType: string;
  }[];
  vetBatches: {
    id: string;
    batchNumber: string | null;
    item?: { name: string } | undefined;
  }[];
  defaultLivestockGroupId?: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <Syringe className="h-3.5 w-3.5" />
          Record treatment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a health treatment</DialogTitle>
          <DialogDescription>
            Record a vaccination, medicine or other treatment, including how
            long the animals must wait before they are sold.
          </DialogDescription>
        </DialogHeader>
        <LivestockHealthForm
          groups={groups}
          workers={workers}
          vetBatches={vetBatches}
          defaultLivestockGroupId={defaultLivestockGroupId}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function LivestockWeightDialog({
  groups,
  defaultLivestockGroupId,
}: {
  groups: { id: string; identifier: string; trackingMode: string }[];
  defaultLivestockGroupId?: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Scale className="h-3.5 w-3.5" />
          Record weight
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record weight</DialogTitle>
          <DialogDescription>
            Record the weight of one animal, or the average of a sample from a
            group.
          </DialogDescription>
        </DialogHeader>
        <LivestockWeightForm
          groups={groups}
          defaultLivestockGroupId={defaultLivestockGroupId}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
