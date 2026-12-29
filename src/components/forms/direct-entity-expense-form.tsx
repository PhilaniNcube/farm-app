"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useForm, Controller, useWatch } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { recordDirectEntityExpenseAction } from "@/lib/actions";
import {
  DirectEntityExpenseSchema,
  type DirectEntityExpenseFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import {
  PURCHASE_STOCK_CATEGORIES,
  SUPPLIER_CATEGORIES,
  itemCategoryLabels,
  plainLabel,
  supplierCategoryLabels,
} from "@/lib/labels";
import type {
  ExistingPurchaseOption,
  MappablePurchaseLineOption,
} from "@/lib/queries";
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
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import {
  computePurchaseLineAmounts,
  doesLineExceedRemainingPurchaseValue,
} from "@/lib/purchase-allocation";

interface DirectEntityExpenseFormProps {
  entityType: "crop_planting" | "livestock_group";
  entityId: string;
  entityLabel: string;
  currency?: string;
  existingPurchases?: ExistingPurchaseOption[];
  mappablePurchaseLines?: MappablePurchaseLineOption[];
  suppliers?: {
    id: string;
    name: string;
    category: string;
    label: string;
  }[];
  onSuccess?: () => void;
}

export function DirectEntityExpenseForm({
  entityType,
  entityId,
  entityLabel,
  currency = "ZAR",
  existingPurchases = [],
  mappablePurchaseLines = [],
  suppliers = [],
  onSuccess,
}: DirectEntityExpenseFormProps) {
  const params = useParams<{ tenant_id?: string }>();
  const tenantId =
    typeof params?.tenant_id === "string" ? params.tenant_id : undefined;
  const today = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const defaultStockCategory =
    entityType === "crop_planting" ? "fertilizer" : "feed_ingredient";

  const form = useForm<DirectEntityExpenseFormValues>({
    resolver: valibotResolver(DirectEntityExpenseSchema),
    defaultValues: {
      entityType,
      entityId,
      entryMode: "new_purchase",
      existingPurchaseId: existingPurchases[0]?.id || "",
      existingLineId: mappablePurchaseLines[0]?.id || "",
      isStockItem: false,
      itemCategory: defaultStockCategory,
      supplierId: "none",
      newSupplierCategory: "coop_agri_store",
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

  const entryMode = useWatch({ control: form.control, name: "entryMode" });
  const supplierId = useWatch({ control: form.control, name: "supplierId" });
  const existingPurchaseId = useWatch({
    control: form.control,
    name: "existingPurchaseId",
  });
  const existingLineId = useWatch({
    control: form.control,
    name: "existingLineId",
  });
  const isStockItem = useWatch({ control: form.control, name: "isStockItem" });

  const selectedPurchase = React.useMemo(
    () => existingPurchases.find((p) => p.id === existingPurchaseId),
    [existingPurchases, existingPurchaseId]
  );
  const selectedLine = React.useMemo(
    () => mappablePurchaseLines.find((l) => l.id === existingLineId),
    [mappablePurchaseLines, existingLineId]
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

  const lineAmounts = React.useMemo(
    () =>
      computePurchaseLineAmounts({
        quantity: qtyWatch,
        unitPriceNet: priceWatch,
        taxRate: taxWatch,
      }),
    [qtyWatch, priceWatch, taxWatch]
  );

  const subtotalNet =
    entryMode === "link_existing_line"
      ? selectedLine?.amountNet ?? 0
      : lineAmounts.net;
  const estimatedTax =
    entryMode === "link_existing_line" ? 0 : lineAmounts.tax;
  const estimatedGross =
    entryMode === "link_existing_line" ? subtotalNet : lineAmounts.gross;

  const exceedsRemainingPurchase =
    entryMode === "existing_purchase" &&
    selectedPurchase != null &&
    doesLineExceedRemainingPurchaseValue(
      estimatedGross,
      selectedPurchase.remainingGross
    );

  React.useEffect(() => {
    if (entryMode !== "existing_purchase") return;
    if (existingPurchases.length === 0) {
      form.setValue("entryMode", "new_purchase", { shouldValidate: false });
      form.setValue("existingPurchaseId", "");
      return;
    }
    if (!existingPurchases.some((p) => p.id === existingPurchaseId)) {
      form.setValue("existingPurchaseId", existingPurchases[0].id);
    }
  }, [entryMode, existingPurchaseId, existingPurchases, form]);

  function handleModeChange(
    nextMode: "new_purchase" | "existing_purchase" | "link_existing_line"
  ) {
    form.setValue("entryMode", nextMode, { shouldValidate: false });
    form.clearErrors();
    if (nextMode === "link_existing_line") {
      const targetId =
        form.getValues("existingLineId") || mappablePurchaseLines[0]?.id || "";
      if (targetId) {
        form.setValue("existingLineId", targetId);
        const line = mappablePurchaseLines.find((l) => l.id === targetId);
        if (line) {
          form.setValue("isStockItem", line.isStockItem);
          if (line.stockCategory) {
            form.setValue("itemCategory", line.stockCategory);
          }
        }
      }
    } else if (nextMode === "existing_purchase") {
      const currentPurchaseId = form.getValues("existingPurchaseId");
      const hasValidCurrent = existingPurchases.some(
        (p) => p.id === currentPurchaseId
      );
      const targetPurchase = hasValidCurrent
        ? currentPurchaseId
        : existingPurchases[0]?.id || "";
      form.setValue("existingPurchaseId", targetPurchase);
    }
  }

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    DirectEntityExpenseFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      if (tenantId) {
        formData.set("farmId", tenantId);
      }
      formData.set("entityType", values.entityType);
      formData.set("entityId", values.entityId);
      formData.set("entryMode", values.entryMode);
      formData.set("existingPurchaseId", values.existingPurchaseId || "");
      formData.set("existingLineId", values.existingLineId || "");
      formData.set("isStockItem", values.isStockItem ? "true" : "false");
      formData.set("itemCategory", values.itemCategory || "");
      formData.set("supplierId", values.supplierId || "none");
      formData.set(
        "newSupplierCategory",
        values.newSupplierCategory || "coop_agri_store"
      );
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
    if (exceedsRemainingPurchase) {
      return;
    }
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

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        <Button
          type="button"
          size="sm"
          variant={entryMode === "new_purchase" ? "default" : "outline"}
          onClick={() => handleModeChange("new_purchase")}
        >
          New purchase
        </Button>
        <Button
          type="button"
          size="sm"
          variant={entryMode === "existing_purchase" ? "default" : "outline"}
          disabled={existingPurchases.length === 0}
          onClick={() => handleModeChange("existing_purchase")}
        >
          Existing purchase ({existingPurchases.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={entryMode === "link_existing_line" ? "default" : "outline"}
          disabled={mappablePurchaseLines.length === 0}
          onClick={() => handleModeChange("link_existing_line")}
        >
          Map purchase line ({mappablePurchaseLines.length})
        </Button>
      </div>

      <FieldGroup>
        {entryMode === "new_purchase" && (
          <>
            <div className="space-y-3 border border-line bg-surface p-3">
              <Controller
                name="supplierId"
                control={form.control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="dexp-supplierId">Supplier</FieldLabel>
                    <Select
                      value={field.value || "none"}
                      onValueChange={(val) => {
                        field.onChange(val);
                        form.clearErrors(["vendorName"]);
                        if (val === "none" || val === "__new__") {
                          form.setValue("vendorName", "");
                        } else {
                          const matched = suppliers.find((s) => s.id === val);
                          if (matched) {
                            form.setValue("vendorName", matched.name, {
                              shouldValidate: true,
                            });
                          }
                        }
                      }}
                      name={field.name}
                    >
                      <SelectTrigger id="dexp-supplierId">
                        <SelectValue placeholder="Choose or enter a supplier" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          One-off / enter supplier or payee name
                        </SelectItem>
                        {suppliers.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.label}
                          </SelectItem>
                        ))}
                        <SelectItem value="__new__">
                          + Add &amp; save new regular supplier...
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />

              {supplierId === "none" && (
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
              )}

              {supplierId === "__new__" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Controller
                    name="vendorName"
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="dexp-vendorName">
                          New supplier name
                        </FieldLabel>
                        <Input
                          {...field}
                          id="dexp-vendorName"
                          placeholder={
                            entityType === "crop_planting"
                              ? "e.g. Engen Bethal, Agrico"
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
                    name="newSupplierCategory"
                    control={form.control}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel htmlFor="dexp-newSupplierCategory">
                          Supplier type
                        </FieldLabel>
                        <Select
                          value={field.value || "coop_agri_store"}
                          onValueChange={field.onChange}
                          name={field.name}
                        >
                          <SelectTrigger id="dexp-newSupplierCategory">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SUPPLIER_CATEGORIES.map((cat) => (
                              <SelectItem key={cat} value={cat}>
                                {plainLabel(supplierCategoryLabels, cat)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          </>
        )}

        {entryMode === "existing_purchase" && (
          <div className="space-y-3">
            <Controller
              name="existingPurchaseId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="dexp-existingPurchaseId">
                    Purchase invoice / receipt
                  </FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger
                      id="dexp-existingPurchaseId"
                      aria-invalid={fieldState.invalid}
                    >
                      <SelectValue placeholder="Choose a purchase" />
                    </SelectTrigger>
                    <SelectContent>
                      {existingPurchases.map((pur) => (
                        <SelectItem key={pur.id} value={pur.id}>
                          {pur.vendorName} · {formatDate(pur.purchaseDate)}
                          {pur.invoiceNumber ? ` · ${pur.invoiceNumber}` : ""} (
                          {formatCurrency(pur.remainingGross, currency)} left of{" "}
                          {formatCurrency(pur.totalGrossAmount, currency)})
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

            {selectedPurchase && (
              <div className="border border-line bg-surface px-3 py-2 text-xs text-muted">
                Selected:{" "}
                <span className="font-semibold text-ink-strong">
                  {selectedPurchase.vendorName}
                </span>{" "}
                ({formatDate(selectedPurchase.purchaseDate)}
                {selectedPurchase.invoiceNumber
                  ? ` · ${selectedPurchase.invoiceNumber}`
                  : ""}
                ) · {selectedPurchase.lineCount}{" "}
                {selectedPurchase.lineCount === 1 ? "line" : "lines"} itemised (
                {formatCurrency(selectedPurchase.itemisedGross, currency)} of{" "}
                {formatCurrency(selectedPurchase.totalGrossAmount, currency)}{" "}
                gross allocated ·{" "}
                {formatCurrency(selectedPurchase.remainingGross, currency)}{" "}
                remaining)
              </div>
            )}
          </div>
        )}

        {entryMode === "link_existing_line" && (
          <div className="space-y-3">
            <Controller
              name="existingLineId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="dexp-existingLineId">
                    Existing purchase line item
                  </FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) => {
                      field.onChange(val);
                      const matched = mappablePurchaseLines.find(
                        (l) => l.id === val
                      );
                      if (matched) {
                        form.setValue("isStockItem", matched.isStockItem);
                        if (matched.stockCategory) {
                          form.setValue("itemCategory", matched.stockCategory);
                        }
                      }
                    }}
                    name={field.name}
                  >
                    <SelectTrigger
                      id="dexp-existingLineId"
                      aria-invalid={fieldState.invalid}
                    >
                      <SelectValue placeholder="Choose a purchase line" />
                    </SelectTrigger>
                    <SelectContent>
                      {mappablePurchaseLines.map((line) => (
                        <SelectItem key={line.id} value={line.id}>
                          {line.description} · {line.vendorName} (
                          {formatDate(line.purchaseDate)}) ·{" "}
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
                  {selectedLine.vendorName} ·{" "}
                  {formatDate(selectedLine.purchaseDate)}
                  {selectedLine.invoiceNumber
                    ? ` · ${selectedLine.invoiceNumber}`
                    : ""}{" "}
                  · {formatNumber(selectedLine.quantity)}{" "}
                  {selectedLine.unitOfMeasure} ×{" "}
                  {formatCurrency(selectedLine.unitPriceNet, currency)}
                </p>
                <p className="text-muted">
                  Currently mapped to:{" "}
                  <span className="font-medium text-ink-strong">
                    {selectedLine.currentAllocationLabel}
                  </span>
                  {selectedLine.stockCategory
                    ? ` · Stock type: ${plainLabel(itemCategoryLabels, selectedLine.stockCategory)}`
                    : ""}
                </p>
                {selectedLine.lineDestination === "inventory_stock" && (
                  <p className="pt-1 font-medium text-ink-strong">
                    Mapping this unused store line moves it out of Stock on hand
                    and charges it as a direct cost to {entityLabel}.
                  </p>
                )}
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
                  <FieldLabel htmlFor="dexp-description">
                    What was bought
                  </FieldLabel>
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
          </>
        )}

        <div className="grid grid-cols-1 gap-3 border border-line bg-surface p-3 sm:grid-cols-2 sm:items-end">
          <Controller
            name="isStockItem"
            control={form.control}
            render={({ field }) => (
              <label className="flex cursor-pointer items-center gap-2.5 py-2 text-xs font-medium text-ink-strong">
                <input
                  type="checkbox"
                  checked={field.value}
                  onChange={(e) => {
                    field.onChange(e.target.checked);
                    if (e.target.checked && !form.getValues("itemCategory")) {
                      form.setValue("itemCategory", defaultStockCategory);
                    }
                  }}
                  className="h-4 w-4 cursor-pointer accent-night"
                />
                This is a stock item (tag stock type)
              </label>
            )}
          />

          {isStockItem && (
            <Controller
              name="itemCategory"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="dexp-itemCategory">
                    Type of stock
                  </FieldLabel>
                  <Select
                    value={field.value || defaultStockCategory}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger
                      id="dexp-itemCategory"
                      aria-invalid={fieldState.invalid}
                    >
                      <SelectValue placeholder="Choose stock type" />
                    </SelectTrigger>
                    <SelectContent>
                      {PURCHASE_STOCK_CATEGORIES.map((category) => (
                        <SelectItem key={category} value={category}>
                          {plainLabel(itemCategoryLabels, category)}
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
          )}
        </div>
      </FieldGroup>

      <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-surface p-3 text-xs">
        <div>
          <span className="text-muted">Net cost: </span>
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

      {exceedsRemainingPurchase && selectedPurchase && (
        <div className="border border-ink-strong bg-surface-strong p-2.5 text-xs text-ink-strong">
          Total incl. tax ({formatCurrency(estimatedGross, currency)}) exceeds
          the remaining unallocated value (
          {formatCurrency(selectedPurchase.remainingGross, currency)}) on this
          purchase.
        </div>
      )}

      <DialogFooter>
        <Button
          type="submit"
          disabled={isPending || exceedsRemainingPurchase}
        >
          {isPending
            ? "Saving cost..."
            : entryMode === "link_existing_line"
              ? "Map purchase line"
              : entryMode === "existing_purchase"
                ? "Add line to purchase"
                : "Save direct cost"}
        </Button>
      </DialogFooter>
    </form>
  );
}
