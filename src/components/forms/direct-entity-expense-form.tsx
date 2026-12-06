"use client";

import * as React from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { recordDirectEntityExpenseAction } from "@/lib/actions";
import {
  DirectEntityExpenseSchema,
  type DirectEntityExpenseFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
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
import { formatCurrency } from "@/lib/utils";

interface DirectEntityExpenseFormProps {
  entityType: "crop_planting" | "livestock_group";
  entityId: string;
  entityLabel: string;
  currency?: string;
  onSuccess?: () => void;
}

export function DirectEntityExpenseForm({
  entityType,
  entityId,
  entityLabel,
  currency = "ZAR",
  onSuccess,
}: DirectEntityExpenseFormProps) {
  const today = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  const form = useForm<DirectEntityExpenseFormValues>({
    resolver: valibotResolver(DirectEntityExpenseSchema),
    defaultValues: {
      entityType,
      entityId,
      vendorName: "",
      invoiceNumber: "",
      purchaseDate: today,
      paymentMethod: "EFT",
      status: "paid",
      description: "",
      quantity: "1",
      unitOfMeasure: entityType === "crop_planting" ? "ha" : "unit",
      unitPriceNet: "",
      taxRate: "0.15",
    },
  });

  const qtyWatch =
    parseFloat(useWatch({ control: form.control, name: "quantity" }) || "0") || 0;
  const priceWatch =
    parseFloat(
      useWatch({ control: form.control, name: "unitPriceNet" }) || "0"
    ) || 0;
  const taxWatch =
    parseFloat(useWatch({ control: form.control, name: "taxRate" }) || "0.15") ||
    0;

  const subtotalNet = qtyWatch * priceWatch;
  const estimatedTax = subtotalNet * taxWatch;
  const estimatedGross = subtotalNet + estimatedTax;

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    DirectEntityExpenseFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("entityType", values.entityType);
      formData.set("entityId", values.entityId);
      formData.set("vendorName", values.vendorName);
      formData.set("invoiceNumber", values.invoiceNumber || "");
      formData.set("purchaseDate", values.purchaseDate);
      formData.set("paymentMethod", values.paymentMethod);
      formData.set("status", values.status);
      formData.set("description", values.description);
      formData.set("quantity", values.quantity);
      formData.set("unitOfMeasure", values.unitOfMeasure);
      formData.set("unitPriceNet", values.unitPriceNet);
      formData.set("taxRate", values.taxRate || "0.15");

      await recordDirectEntityExpenseAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Direct cost recorded.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not record direct cost.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: DirectEntityExpenseFormValues) {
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

      <div className="border border-line bg-surface px-3 py-2 text-xs">
        <span className="text-muted">Charged directly to: </span>
        <span className="font-semibold text-ink-strong">{entityLabel}</span>
      </div>

      <FieldGroup>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="vendorName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dexp-vendorName">
                  Supplier or payee
                </FieldLabel>
                <Input
                  {...field}
                  id="dexp-vendorName"
                  placeholder={
                    entityType === "crop_planting"
                      ? "e.g. AFGRI, Agrico, Contractor"
                      : "e.g. Co-op Vet, Feed Mill"
                  }
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="purchaseDate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dexp-purchaseDate">Date</FieldLabel>
                <DatePicker
                  id="dexp-purchaseDate"
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={fieldState.invalid}
                  required
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Controller
            name="invoiceNumber"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dexp-invoiceNumber">
                  Invoice / receipt #
                </FieldLabel>
                <Input
                  {...field}
                  id="dexp-invoiceNumber"
                  placeholder="Optional"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="paymentMethod"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dexp-paymentMethod">Paid by</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="dexp-paymentMethod">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EFT">EFT / Bank</SelectItem>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="Card">Card</SelectItem>
                    <SelectItem value="Account">Co-op Account</SelectItem>
                    <SelectItem value="Cheque">Cheque</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="status"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dexp-status">Status</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="dexp-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="received">Received</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <Controller
          name="description"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="dexp-description">What was bought</FieldLabel>
              <Input
                {...field}
                id="dexp-description"
                placeholder={
                  entityType === "crop_planting"
                    ? "e.g. Contract harvesting, Top-dress fertilizer, Seed bag"
                    : "e.g. Winter lick blocks, Vet callout & vaccines, Hay bales"
                }
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Controller
            name="quantity"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dexp-quantity">Quantity</FieldLabel>
                <Input
                  {...field}
                  id="dexp-quantity"
                  type="number"
                  step="any"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="unitOfMeasure"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dexp-unit">Unit</FieldLabel>
                <Input
                  {...field}
                  id="dexp-unit"
                  placeholder="bag, kg, L, hr"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="unitPriceNet"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dexp-unitPriceNet">
                  Price / unit (net)
                </FieldLabel>
                <Input
                  {...field}
                  id="dexp-unitPriceNet"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="taxRate"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="dexp-taxRate">Tax</FieldLabel>
                <Select
                  value={field.value || "0.15"}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="dexp-taxRate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.15">15% VAT</SelectItem>
                    <SelectItem value="0">0% (No VAT)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
        </div>
      </FieldGroup>

      <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-surface p-3 text-xs">
        <div>
          <span className="text-muted">Net cost: </span>
          <span className="font-semibold tabular-nums text-ink-strong">
            {formatCurrency(subtotalNet, currency)}
          </span>
        </div>
        <div>
          <span className="text-muted">Total incl. tax: </span>
          <span className="font-semibold tabular-nums text-ink-strong">
            {formatCurrency(estimatedGross, currency)}
          </span>
        </div>
      </div>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving cost..." : "Save direct cost"}
        </Button>
      </DialogFooter>
    </form>
  );
}
