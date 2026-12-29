"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Pencil, Plus, Store, Trash2, Receipt, Wallet } from "lucide-react";
import {
  deleteFarmExpenseAction,
  deleteSaleLineItemAction,
  toggleFarmSupplierStatusAction,
  updateFarmExpenseStatusAction,
  updateSaleStatusAction,
} from "@/lib/actions";
import { RecordSaleForm } from "@/components/forms/record-sale-form";
import {
  FarmSupplierForm,
  type EditableFarmSupplier,
} from "@/components/forms/farm-supplier-form";
import {
  RecordExpenseForm,
  type EditableFarmExpense,
} from "@/components/forms/record-expense-form";
import { AddSaleLineForm } from "@/components/forms/add-sale-line-form";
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

export function RecordSaleDialog({
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
}: {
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
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Receipt className="h-3.5 w-3.5" />
          Record a sale
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record a sale or income</DialogTitle>
          <DialogDescription>
            Enter the buyer and tag each line to the crop or animal group it
            came from.
          </DialogDescription>
        </DialogHeader>
        <RecordSaleForm
          currency={currency}
          cropOptions={cropOptions}
          cropPlantings={cropPlantings}
          livestockGroups={livestockGroups}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function AddSaleLineDialog({
  sale,
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  buttonVariant = "outline",
  buttonSize = "sm",
  buttonLabel = "Add line",
}: {
  sale: { id: string; buyerName: string; invoiceNumber: string | null };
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
  buttonVariant?: "default" | "outline" | "secondary" | "ghost";
  buttonSize?: "default" | "sm" | "lg" | "icon";
  buttonLabel?: string;
}) {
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
          <DialogTitle>Add a line to this sale</DialogTitle>
          <DialogDescription>
            {sale.buyerName} ({sale.invoiceNumber || "no invoice number"}).
            Choose the crop or animal type this income belongs to.
          </DialogDescription>
        </DialogHeader>
        <AddSaleLineForm
          saleId={sale.id}
          currency={currency}
          cropOptions={cropOptions}
          cropPlantings={cropPlantings}
          livestockGroups={livestockGroups}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function DeleteSaleLineButton({ lineId }: { lineId: string }) {
  const [isPending, startTransition] = React.useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        if (confirm("Remove this line from the sale?")) {
          startTransition(async () => {
            const fd = new FormData();
            fd.set("lineId", lineId);
            await deleteSaleLineItemAction(fd);
          });
        }
      }}
      className="relative inline-flex h-7 w-7 items-center justify-center text-muted transition-colors hover:bg-surface-strong hover:text-ink-strong disabled:opacity-50 cursor-pointer"
      title="Remove line"
    >
      <Trash2 className="h-3.5 w-3.5" />
      <span className="sr-only">Remove line</span>
    </button>
  );
}

export function SaleStatusSelector({
  saleId,
  currentStatus,
}: {
  saleId: string;
  currentStatus: "draft" | "invoiced" | "paid" | "cancelled";
}) {
  const [isPending, startTransition] = React.useTransition();

  return (
    <Select
      disabled={isPending}
      value={currentStatus}
      onValueChange={(next) => {
        startTransition(() => {
          updateSaleStatusAction(
            saleId,
            next as "draft" | "invoiced" | "paid" | "cancelled"
          );
        });
      }}
    >
      <SelectTrigger
        aria-label="Change sale status"
        className="h-8 w-28 px-2.5 text-xs"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="paid">Paid</SelectItem>
        <SelectItem value="invoiced">Invoiced</SelectItem>
        <SelectItem value="draft">Draft</SelectItem>
        <SelectItem value="cancelled">Cancelled</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function CreateSupplierDialog({
  buttonVariant = "outline",
  buttonSize = "sm",
  buttonLabel = "Add supplier",
}: {
  buttonVariant?: "default" | "outline" | "secondary" | "ghost";
  buttonSize?: "default" | "sm" | "lg" | "icon";
  buttonLabel?: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} size={buttonSize}>
          <Store className="h-3.5 w-3.5" />
          {buttonLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a regular supplier</DialogTitle>
          <DialogDescription>
            Save fuel stations, hardware stores, co-ops or service businesses so
            you can reuse them when recording expenses.
          </DialogDescription>
        </DialogHeader>
        <FarmSupplierForm onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function EditSupplierDialog({
  supplier,
  variant = "icon",
}: {
  supplier: EditableFarmSupplier;
  variant?: "icon" | "button";
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {variant === "button" ? (
          <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
            <Pencil className="h-3.5 w-3.5" />
            Edit details
          </Button>
        ) : (
          <button
            type="button"
            className="relative inline-flex h-7 w-7 items-center justify-center text-muted transition-colors hover:bg-surface-strong hover:text-ink-strong cursor-pointer"
            title="Edit supplier"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span className="sr-only">Edit supplier</span>
          </button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit supplier</DialogTitle>
          <DialogDescription>
            Update contact details, account number or notes for {supplier.name}.
          </DialogDescription>
        </DialogHeader>
        <FarmSupplierForm
          initialSupplier={supplier}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function SupplierStatusToggleButton({
  supplierId,
  isActive,
}: {
  supplierId: string;
  isActive: boolean;
}) {
  const params = useParams<{ tenant_id?: string }>();
  const tenantId =
    typeof params?.tenant_id === "string" ? params.tenant_id : undefined;
  const [isPending, startTransition] = React.useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isPending}
      className="h-7 text-xs"
      onClick={() => {
        startTransition(() => {
          toggleFarmSupplierStatusAction(supplierId, !isActive, tenantId);
        });
      }}
    >
      {isActive ? "Deactivate" : "Reactivate"}
    </Button>
  );
}

export function RecordExpenseDialog({
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  workers = [],
  suppliers = [],
  parcels = [],
  defaultLandParcelId,
  defaultEnterpriseType,
  defaultCropCatalogId,
  defaultCropPlantingId,
  defaultLivestockSpecies,
  defaultLivestockGroupId,
  defaultPayeeType,
  defaultSupplierId,
  buttonVariant = "outline",
  buttonSize = "sm",
  buttonLabel = "Record expense",
}: {
  currency?: string;
  cropOptions?: { id: string; label: string }[];
  cropPlantings?: {
    id: string;
    label: string;
    cropCatalogId?: string;
    landParcelId?: string;
  }[];
  livestockGroups?: {
    id: string;
    label: string;
    species?: string;
    currentParcelId?: string | null;
  }[];
  workers?: {
    id: string;
    name: string;
    workerType: string;
    label: string;
  }[];
  suppliers?: {
    id: string;
    name: string;
    category: string;
    label: string;
  }[];
  parcels?: { id: string; label: string }[];
  defaultLandParcelId?: string;
  defaultEnterpriseType?: "none" | "crop" | "livestock";
  defaultCropCatalogId?: string;
  defaultCropPlantingId?: string;
  defaultLivestockSpecies?: string;
  defaultLivestockGroupId?: string;
  defaultPayeeType?: "supplier" | "worker" | "other";
  defaultSupplierId?: string;
  buttonVariant?: "default" | "outline" | "secondary" | "ghost";
  buttonSize?: "default" | "sm" | "lg" | "icon";
  buttonLabel?: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} size={buttonSize}>
          <Wallet className="h-3.5 w-3.5" />
          {buttonLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record a general expense</DialogTitle>
          <DialogDescription>
            Log seasonal labor, land clearing, ad-hoc contractor jobs, repairs
            or overhead, and optionally link it to a field/camp, crop or
            livestock.
          </DialogDescription>
        </DialogHeader>
        <RecordExpenseForm
          currency={currency}
          cropOptions={cropOptions}
          cropPlantings={cropPlantings}
          livestockGroups={livestockGroups}
          workers={workers}
          suppliers={suppliers}
          parcels={parcels}
          defaultLandParcelId={defaultLandParcelId}
          defaultEnterpriseType={defaultEnterpriseType}
          defaultCropCatalogId={defaultCropCatalogId}
          defaultCropPlantingId={defaultCropPlantingId}
          defaultLivestockSpecies={defaultLivestockSpecies}
          defaultLivestockGroupId={defaultLivestockGroupId}
          defaultPayeeType={defaultPayeeType}
          defaultSupplierId={defaultSupplierId}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function EditExpenseDialog({
  expense,
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  workers = [],
  suppliers = [],
  parcels = [],
}: {
  expense: EditableFarmExpense;
  currency?: string;
  cropOptions?: { id: string; label: string }[];
  cropPlantings?: {
    id: string;
    label: string;
    cropCatalogId?: string;
    landParcelId?: string;
  }[];
  livestockGroups?: {
    id: string;
    label: string;
    species?: string;
    currentParcelId?: string | null;
  }[];
  workers?: {
    id: string;
    name: string;
    workerType: string;
    label: string;
  }[];
  suppliers?: {
    id: string;
    name: string;
    category: string;
    label: string;
  }[];
  parcels?: { id: string; label: string }[];
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="relative inline-flex h-7 w-7 items-center justify-center text-muted transition-colors hover:bg-surface-strong hover:text-ink-strong cursor-pointer"
          title="Edit expense"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span className="sr-only">Edit expense</span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit expense</DialogTitle>
          <DialogDescription>
            Update details or link this expense to a field/camp, crop or
            livestock.
          </DialogDescription>
        </DialogHeader>
        <RecordExpenseForm
          currency={currency}
          cropOptions={cropOptions}
          cropPlantings={cropPlantings}
          livestockGroups={livestockGroups}
          workers={workers}
          suppliers={suppliers}
          parcels={parcels}
          initialExpense={expense}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function DeleteExpenseButton({ expenseId }: { expenseId: string }) {
  const params = useParams<{ tenant_id?: string }>();
  const tenantId =
    typeof params?.tenant_id === "string" ? params.tenant_id : undefined;
  const [isPending, startTransition] = React.useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        if (confirm("Remove this expense?")) {
          startTransition(async () => {
            const fd = new FormData();
            if (tenantId) fd.set("farmId", tenantId);
            fd.set("expenseId", expenseId);
            await deleteFarmExpenseAction(fd);
          });
        }
      }}
      className="relative inline-flex h-7 w-7 items-center justify-center text-muted transition-colors hover:bg-surface-strong hover:text-ink-strong disabled:opacity-50 cursor-pointer"
      title="Remove expense"
    >
      <Trash2 className="h-3.5 w-3.5" />
      <span className="sr-only">Remove expense</span>
    </button>
  );
}

export function ExpenseStatusSelector({
  expenseId,
  currentStatus,
}: {
  expenseId: string;
  currentStatus: "draft" | "unpaid" | "paid" | "cancelled";
}) {
  const params = useParams<{ tenant_id?: string }>();
  const tenantId =
    typeof params?.tenant_id === "string" ? params.tenant_id : undefined;
  const [isPending, startTransition] = React.useTransition();

  return (
    <Select
      disabled={isPending}
      value={currentStatus}
      onValueChange={(next) => {
        startTransition(() => {
          updateFarmExpenseStatusAction(
            expenseId,
            next as "draft" | "unpaid" | "paid" | "cancelled",
            tenantId
          );
        });
      }}
    >
      <SelectTrigger
        aria-label="Change expense status"
        className="h-8 w-28 px-2.5 text-xs"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="paid">Paid</SelectItem>
        <SelectItem value="unpaid">Unpaid</SelectItem>
        <SelectItem value="draft">Draft</SelectItem>
        <SelectItem value="cancelled">Cancelled</SelectItem>
      </SelectContent>
    </Select>
  );
}
