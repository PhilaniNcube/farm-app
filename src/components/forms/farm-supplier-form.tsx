"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import {
  createFarmSupplierAction,
  updateFarmSupplierAction,
} from "@/lib/actions";
import {
  FarmSupplierSchema,
  type FarmSupplierFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import {
  SUPPLIER_CATEGORIES,
  plainLabel,
  supplierCategoryLabels,
} from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";

export interface EditableFarmSupplier {
  id: string;
  name: string;
  category: string;
  phone: string | null;
  accountNumber: string | null;
  notes: string | null;
}

export function FarmSupplierForm({
  initialSupplier,
  onSuccess,
}: {
  initialSupplier?: EditableFarmSupplier;
  onSuccess?: () => void;
}) {
  const params = useParams<{ tenant_id?: string }>();
  const tenantId =
    typeof params?.tenant_id === "string" ? params.tenant_id : undefined;
  const isEditing = Boolean(initialSupplier);
  const form = useForm<FarmSupplierFormValues>({
    resolver: valibotResolver(FarmSupplierSchema),
    defaultValues: {
      name: initialSupplier?.name || "",
      category: (initialSupplier?.category ||
        "fuel_station") as FarmSupplierFormValues["category"],
      phone: initialSupplier?.phone || "",
      accountNumber: initialSupplier?.accountNumber || "",
      notes: initialSupplier?.notes || "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    FarmSupplierFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      if (tenantId) {
        formData.set("farmId", tenantId);
      }
      if (initialSupplier) {
        formData.set("supplierId", initialSupplier.id);
      }
      formData.set("name", values.name);
      formData.set("category", values.category);
      formData.set("phone", values.phone || "");
      formData.set("accountNumber", values.accountNumber || "");
      formData.set("notes", values.notes || "");

      if (initialSupplier) {
        await updateFarmSupplierAction(formData);
      } else {
        await createFarmSupplierAction(formData);
      }
      onSuccess?.();
      return {
        status: "success",
        message: isEditing ? "Supplier updated." : "Supplier saved.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not save the supplier.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: FarmSupplierFormValues) {
    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {state.status === "error" && state.message && (
        <div className="border border-ink-strong bg-surface-strong p-2.5 text-xs text-ink-strong">
          {state.message}
        </div>
      )}

      <FieldGroup>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sup-name">Supplier name</FieldLabel>
                <Input
                  {...field}
                  id="sup-name"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. Engen Bethal, Local Hardware"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="category"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sup-category">Type</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="sup-category"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPLIER_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {plainLabel(supplierCategoryLabels, category)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="phone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sup-phone">Phone (optional)</FieldLabel>
                <Input
                  {...field}
                  id="sup-phone"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. +27 17 647 2190"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="accountNumber"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sup-accountNumber">
                  Account # (optional)
                </FieldLabel>
                <Input
                  {...field}
                  id="sup-accountNumber"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. ENG-HHE-04"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <Controller
          name="notes"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="sup-notes">Notes (optional)</FieldLabel>
              <Textarea
                {...field}
                id="sup-notes"
                rows={2}
                placeholder="Location, contact person, payment terms..."
                className="min-h-[48px]"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? isEditing
              ? "Saving changes..."
              : "Saving supplier..."
            : isEditing
              ? "Save changes"
              : "Save supplier"}
        </Button>
      </DialogFooter>
    </form>
  );
}
