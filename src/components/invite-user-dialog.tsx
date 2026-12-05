"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { InviteUserForm } from "@/components/forms/invite-user-form";

export function InviteUserDialog() {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <UserPlus className="h-3.5 w-3.5" />
          Invite someone
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Invite someone to this farm</DialogTitle>
          <DialogDescription>
            They will get a link to set up their own login and join this farm.
          </DialogDescription>
        </DialogHeader>
        <InviteUserForm onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
