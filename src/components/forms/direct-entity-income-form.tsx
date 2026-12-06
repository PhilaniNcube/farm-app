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
import { plainLabel, saleSourceTypeLabels } from "@/lib/labels";
import type {
  ExistingSaleOption,
  MappableSaleLineOption,
} from "@/lib/queries";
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
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";

interface DirectEntityIncomeFormProps {
  entityType: "crop_planting" | "livestock_group";
  entityId: string;
  entityLabel: string;
  currency?: string;
  existingSales?: ExistingSaleOption[];
  mappableSaleLines?: MappableSaleLineOption[];
  onSuccess?: () => void;
}

export function DirectEntityIncomeForm({
  entityType,
  entityId,
  entityLabel,
  currency = "ZAR",
  existingSales = [],
  mappableSaleLines = [],
  onSuccess,
}: DirectEntityIncomeFormProps) {
  const today = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const defaultSourceType =
    entityType === "crop_planting" ? "crop_sale" : "livestock_sale";

  const form = useForm<DirectEntityIncomeFormValues>({
    resolver: valibotResolver(DirectEntityIncomeSchema),
    defaultValues: {
      entityType,
      entityId,
      entryMode: "new_sale",
      existingSaleId: existingSales[0]?.id || "",
      existingLineId: mappableSaleLines[0]?.id || "",
      sourceType: defaultSourceType,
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

  const entryMode = useWatch({ control: form.control, name: "entryMode" });
  const existingSaleId = useWatch({
    control: form.control,
    name: "existingSaleId",
  });
  const existingLineId = useWatch({
    control: form.control,
    name: "existingLineId",
  });

  const selectedSale = React.useMemo(
    () => existingSales.find((s) => s.id === existingSaleId),
    [existingSales, existingSaleId]
  );
  const selectedLine = React.useMemo(
    () => mappableSaleLines.find((l) => l.id === existingLineId),
    [mappableSaleLines, existingLineId]
  );

  const qtyWatch =
    parseFloat(useWatch({ control: form.control, name: "quantity" }) || "0") || 0;
  const priceWatch =
    parseFloat(
      useWatch({ control: form.control, name: "unitPriceNet" }) || "0"
    ) || 0;
  const taxWatch =
    parseFloat(useWatch({ control: form.control, name: "taxRate" }) || "0.15") ||
    0;

  const subtotalNet =
    entryMode === "link_existing_line"
      ? selectedLine?.amountNet ?? 0
      : qtyWatch * priceWatch;
  const estimatedTax =
    entryMode === "link_existing_line" ? 0 : subtotalNet * taxWatch;
  const estimatedGross = subtotalNet + estimatedTax;

  function resolveCompatibleSourceType(
    lineSourceType: string
  ): DirectEntityIncomeFormValues["sourceType"] {
    if (entityType === "crop_planting") {
      return lineSourceType === "other_income" ? "other_income" : "crop_sale";
    }
    if (
      lineSourceType === "livestock_sale" ||
      lineSourceType === "animal_product" ||
      lineSourceType === "other_income"
    ) {
      return lineSourceType;
    }
    return "livestock_sale";
  }

  function handleModeChange(
    nextMode: "new_sale" | "existing_sale" | "link_existing_line"
  ) {
    form.setValue("entryMode", nextMode, { shouldValidate: false });
    form.clearErrors();
    if (nextMode === "link_existing_line") {
      const targetId =
        form.getValues("existingLineId") || mappableSaleLines[0]?.id || "";
      if (targetId) {
        form.setValue("existingLineId", targetId);
        const line = mappableSaleLines.find((l) => l.id === targetId);
        if (line) {
          form.setValue(
            "sourceType",
            resolveCompatibleSourceType(line.sourceType)
          );
        }
      }
    } else if (nextMode === "existing_sale") {
      const targetSale =
        form.getValues("existingSaleId") || existingSales[0]?.id || "";
      if (targetSale) {
        form.setValue("existingSaleId", targetSale);
      }
    }
  }

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    DirectEntityIncomeFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("entityType", values.entityType);
      formData.set("entityId", values.entityId);
      formData.set("entryMode", values.entryMode);
      formData.set("existingSaleId", values.existingSaleId || "");
      formData.set("existingLineId", values.existingLineId || "");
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

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        <Button
          type="button"
          size="sm"
          variant={entryMode === "new_sale" ? "default" : "outline"}
          onClick={() => handleModeChange("new_sale")}
        >
          New sale
        </Button>
        <Button
          type="button"
          size="sm"
          variant={entryMode === "existing_sale" ? "default" : "outline"}
          disabled={existingSales.length === 0}
          onClick={() => handleModeChange("existing_sale")}
        >
          Existing sale ({existingSales.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={entryMode === "link_existing_line" ? "default" : "outline"}
          disabled={mappableSaleLines.length === 0}
          onClick={() => handleModeChange("link_existing_line")}
        >
          Map sale line ({mappableSaleLines.length})
        </Button>
      </div>

      <FieldGroup>
        {entryMode === "new_sale" && (
          <>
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
                        <SelectItem value="Auction">
                          Auction Settlement
                        </SelectItem>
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
          </>
        )}

        {entryMode === "existing_sale" && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                name="existingSaleId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="dinc-existingSaleId">
                      Existing sale invoice
                    </FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger
                        id="dinc-existingSaleId"
                        aria-invalid={fieldState.invalid}
                      >
                        <SelectValue placeholder="Choose a sale" />
                      </SelectTrigger>
                      <SelectContent>
                        {existingSales.map((sale) => (
                          <SelectItem key={sale.id} value={sale.id}>
                            {sale.buyerName} · {formatDate(sale.saleDate)}
                            {sale.invoiceNumber ? ` · ${sale.invoiceNumber}` : ""}{" "}
                            ({formatCurrency(sale.totalGrossAmount, currency)})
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

              <Controller
                name="sourceType"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="dinc-existingSourceType">
                      Income type
                    </FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger id="dinc-existingSourceType">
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
            </div>

            {selectedSale && (
              <div className="border border-line bg-surface px-3 py-2 text-xs text-muted">
                Selected:{" "}
                <span className="font-semibold text-ink-strong">
                  {selectedSale.buyerName}
                </span>{" "}
                ({formatDate(selectedSale.saleDate)}
                {selectedSale.invoiceNumber
                  ? ` · ${selectedSale.invoiceNumber}`
                  : ""}
                ) · {selectedSale.lineCount}{" "}
                {selectedSale.lineCount === 1 ? "line" : "lines"} itemised (
                {formatCurrency(selectedSale.itemisedNet, currency)} net of{" "}
                {formatCurrency(selectedSale.totalGrossAmount, currency)} gross)
              </div>
            )}
          </div>
        )}

        {entryMode === "link_existing_line" && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                name="existingLineId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="dinc-existingLineId">
                      Existing sale line item
                    </FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={(val) => {
                        field.onChange(val);
                        const matched = mappableSaleLines.find(
                          (l) => l.id === val
                        );
                        if (matched) {
                          form.setValue(
                            "sourceType",
                            resolveCompatibleSourceType(matched.sourceType)
                          );
                        }
                      }}
                      name={field.name}
                    >
                      <SelectTrigger
                        id="dinc-existingLineId"
                        aria-invalid={fieldState.invalid}
                      >
                        <SelectValue placeholder="Choose a sale line" />
                      </SelectTrigger>
                      <SelectContent>
                        {mappableSaleLines.map((line) => (
                          <SelectItem key={line.id} value={line.id}>
                            {line.description} · {line.buyerName} (
                            {formatDate(line.saleDate)}) ·{" "}
                            {formatCurrency(line.amountNet, currency)} [
                            {line.currentAllocationLabel}]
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

              <Controller
                name="sourceType"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="dinc-linkSourceType">
                      Income type
                    </FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger id="dinc-linkSourceType">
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
            </div>

            {selectedLine && (
              <div className="space-y-1 border border-line bg-surface p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink-strong">
                    {selectedLine.description}
                  </span>
                  <span className="font-semibold tabular-nums text-ink-strong">
                    {formatCurrency(selectedLine.amountNet, currency)} net
                  </span>
                </div>
                <p className="text-muted">
                  {selectedLine.buyerName} · {formatDate(selectedLine.saleDate)}
                  {selectedLine.invoiceNumber
                    ? ` · ${selectedLine.invoiceNumber}`
                    : ""}{" "}
                  · {formatNumber(selectedLine.quantity)}{" "}
                  {selectedLine.unitOfMeasure} ×{" "}
                  {formatCurrency(selectedLine.unitPriceNet, currency)}
                </p>
                <p className="text-muted">
                  Type:{" "}
                  {plainLabel(saleSourceTypeLabels, selectedLine.sourceType)} ·
                  Currently mapped to:{" "}
                  <span className="font-medium text-ink-strong">
                    {selectedLine.currentAllocationLabel}
                  </span>
                </p>
              </div>
            )}
          </div>
        )}

        {entryMode !== "link_existing_line" && (
          <>
            <Controller
              name="description"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="dinc-description">
                    What was sold
                  </FieldLabel>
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
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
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
                        <SelectItem value="0">
                          0% (Zero-rated / No VAT)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
            </div>

            {entryMode === "new_sale" && (
              <Controller
                name="notes"
                control={form.control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="dinc-notes">
                      Notes (optional)
                    </FieldLabel>
                    <Textarea
                      {...field}
                      id="dinc-notes"
                      rows={2}
                      placeholder="Grading, weighbridge ticket or settlement notes"
                    />
                  </Field>
                )}
              />
            )}
          </>
        )}
      </FieldGroup>

      <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-surface p-3 text-xs">
        <div>
          <span className="text-muted">Net income: </span>
          <span className="font-semibold tabular-nums text-ink-strong">
            {formatCurrency(subtotalNet, currency)}
          </span>
        </div>
        {entryMode !== "link_existing_line" && (
          <div>
            <span className="text-muted">Total incl. tax: </span>
            <span className="font-semibold tabular-nums text-ink-strong">
              {formatCurrency(estimatedGross, currency)}
            </span>
          </div>
        )}
      </div>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? "Saving income..."
            : entryMode === "link_existing_line"
              ? "Map sale line"
              : entryMode === "existing_sale"
                ? "Add line to sale"
                : "Save income"}
        </Button>
      </DialogFooter>
    </form>
  );
}
