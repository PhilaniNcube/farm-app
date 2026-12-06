"use client";

import * as React from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { recordDirectEntityIncomeAction } from "@/lib/actions";
import {
  DirectEntityIncomeSchema,
  type DirectEntityIncomeFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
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
import { formatCurrency } from "@/lib/utils";

interface DirectEntityIncomeFormProps {
  entityType: "crop_planting" | "livestock_group";
  entityId: string;
  entityLabel: string;
  currency?: string;
  onSuccess?: () => void;
}

export function DirectEntityIncomeForm({
  entityType,
  entityId,
  entityLabel,
  currency = "ZAR",
  onSuccess,
}: DirectEntityIncomeFormProps) {
  const today = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  const form = useForm<DirectEntityIncomeFormValues>({
    resolver: valibotResolver(DirectEntityIncomeSchema),
    defaultValues: {
      entityType,
      entityId,
      sourceType:
        entityType === "crop_planting" ? "crop_sale" : "livestock_sale",
      buyerName: "",
      invoiceNumber: "",
      saleDate: today,
      paymentMethod: "EFT",
      status: "paid",
      description: "",
      quantity: "1",
      unitOfMeasure: entityType === "crop_planting" ? "ton" : "head",
      unitPriceNet: "",
      taxRate: "0.15",
      notes: "",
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
    DirectEntityIncomeFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("entityType", values.entityType);
      formData.set("entityId", values.entityId);
      formData.set("sourceType", values.sourceType);
      formData.set("buyerName", values.buyerName);
      formData.set("invoiceNumber", values.invoiceNumber || "");
      formData.set("saleDate", values.saleDate);
      formData.set("paymentMethod", values.paymentMethod);
      formData.set("status", values.status);
      formData.set("description", values.description);
      formData.set("quantity", values.quantity);
      formData.set("unitOfMeasure", values.unitOfMeasure);
      formData.set("unitPriceNet", values.unitPriceNet);
      formData.set("taxRate", values.taxRate || "0.15");
      formData.set("notes", values.notes || "");

      await recordDirectEntityIncomeAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Income recorded.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not record income.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: DirectEntityIncomeFormValues) {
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
        <span className="text-muted">Income credited directly to: </span>
        <span className="font-semibold text-ink-strong">{entityLabel}</span>
      </div>

      <FieldGroup>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="buyerName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dinc-buyerName">Buyer</FieldLabel>
                <Input
                  {...field}
                  id="dinc-buyerName"
                  placeholder={
                    entityType === "crop_planting"
                      ? "e.g. Senwes Grain Silo, Local Mill"
                      : "e.g. Karoo Abattoir, BKB Auction"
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
            name="saleDate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dinc-saleDate">Sale date</FieldLabel>
                <DatePicker
                  id="dinc-saleDate"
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Controller
            name="sourceType"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="dinc-sourceType">Income type</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="dinc-sourceType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {entityType === "crop_planting" ? (
                      <>
                        <SelectItem value="crop_sale">Crop sale</SelectItem>
                        <SelectItem value="other_income">
                          Other income
                        </SelectItem>
                      </>
                    ) : (
                      <>
                        <SelectItem value="livestock_sale">
                          Livestock sale
                        </SelectItem>
                        <SelectItem value="animal_product">
                          Animal product
                        </SelectItem>
                        <SelectItem value="other_income">
                          Other income
                        </SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="invoiceNumber"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="dinc-invoiceNumber">
                  Invoice / ref #
                </FieldLabel>
                <Input
                  {...field}
                  id="dinc-invoiceNumber"
                  placeholder="Optional"
                />
              </Field>
            )}
          />

          <Controller
            name="paymentMethod"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="dinc-paymentMethod">Payment</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="dinc-paymentMethod">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EFT">EFT / Bank</SelectItem>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="Card">Card</SelectItem>
                    <SelectItem value="Account">Co-op Account</SelectItem>
                    <SelectItem value="Auction">Auction Settlement</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
          />

          <Controller
            name="status"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="dinc-status">Status</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="dinc-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="invoiced">Invoiced</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
        </div>

        <Controller
          name="description"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="dinc-description">What was sold</FieldLabel>
              <Input
                {...field}
                id="dinc-description"
                placeholder={
                  entityType === "crop_planting"
                    ? "e.g. Yellow Maize Grade 1 harvest delivery"
                    : "e.g. Weaner calves sold, Merino wool clip, Fresh milk"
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
                <FieldLabel htmlFor="dinc-quantity">Quantity</FieldLabel>
                <Input
                  {...field}
                  id="dinc-quantity"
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
                <FieldLabel htmlFor="dinc-unit">Unit</FieldLabel>
                <Input
                  {...field}
                  id="dinc-unit"
                  placeholder="ton, kg, head, L"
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
                <FieldLabel htmlFor="dinc-unitPriceNet">
                  Price / unit (net)
                </FieldLabel>
                <Input
                  {...field}
                  id="dinc-unitPriceNet"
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
                <FieldLabel htmlFor="dinc-taxRate">Tax</FieldLabel>
                <Select
                  value={field.value || "0.15"}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="dinc-taxRate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.15">15% VAT</SelectItem>
                    <SelectItem value="0">0% (Zero-rated / No VAT)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
        </div>

        <Controller
          name="notes"
          control={form.control}
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="dinc-notes">Notes (optional)</FieldLabel>
              <Textarea
                {...field}
                id="dinc-notes"
                rows={2}
                placeholder="Grading, weighbridge ticket or settlement notes"
              />
            </Field>
          )}
        />
      </FieldGroup>

      <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-surface p-3 text-xs">
        <div>
          <span className="text-muted">Net income: </span>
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
          {isPending ? "Saving income..." : "Save income"}
        </Button>
      </DialogFooter>
    </form>
  );
}
