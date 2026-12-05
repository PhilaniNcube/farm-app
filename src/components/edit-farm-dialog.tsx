"use client";

import * as React from "react";
import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EditFarmForm, type FarmPropertyData } from "@/components/forms/edit-farm-form";

export function EditFarmDialog({
  farm,
  trigger,
}: {
  farm: FarmPropertyData;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ? (
          trigger
        ) : (
          <Button size="sm" variant="outline">
            <Settings2 className="h-3.5 w-3.5" />
            Edit farm
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-ink-strong" />
            Edit farm details
          </DialogTitle>
          <DialogDescription>
            Change the name, currency, time zone and registered name of this
            farm.
          </DialogDescription>
        </DialogHeader>
        <EditFarmForm farm={farm} onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
