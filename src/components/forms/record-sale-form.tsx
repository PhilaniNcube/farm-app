"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Plus, Trash2, Calculator } from "lucide-react";
import { createSaleAction } from "@/lib/actions";
import {
  RecordSaleSchema,
  type RecordSaleFormValues,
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

interface SaleLineDraft {
  id: string;
  sourceType: "crop_sale" | "livestock_sale" | "animal_product" | "other_income";
  cropCatalogId: string;
  cropPlantingId: string;
  livestockSpecies: string;
  livestockGroupId: string;
  description: string;
  quantity: string;
  unitOfMeasure: string;
  unitPriceNet: string;
}

interface RecordSaleFormProps {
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
  onSuccess?: () => void;
}

export function RecordSaleForm({
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  onSuccess,
}: RecordSaleFormProps) {
  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [lineItems, setLineItems] = React.useState<SaleLineDraft[]>([
    {
      id: `draft_${Date.now()}`,
      sourceType: "crop_sale",
      cropCatalogId: cropOptions[0]?.id || "none",
      cropPlantingId: "none",
      livestockSpecies: "none",
      livestockGroupId: "none",
      description: "",
      quantity: "1",
      unitOfMeasure: "ton",
      unitPriceNet: "",
    },
  ]);

  const form = useForm<RecordSaleFormValues>({
    resolver: valibotResolver(RecordSaleSchema),
    defaultValues: {
      buyerName: "",
      invoiceNumber: "",
      saleDate: todayStr,
      status: "paid",
      totalGrossAmount: "",
      paymentMethod: "EFT",
      notes: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    RecordSaleFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("buyerName", values.buyerName);
      formData.set("invoiceNumber", values.invoiceNumber || "");
      formData.set("saleDate", values.saleDate);
      formData.set("status", values.status);
      formData.set("totalGrossAmount", values.totalGrossAmount);
      formData.set("paymentMethod", values.paymentMethod);
      formData.set("notes", values.notes || "");

      const validLines = lineItems.filter(
        (l) => l.description.trim() && parseFloat(l.quantity) > 0
      );
      if (validLines.length > 0) {
        formData.set("lineItemsJson", JSON.stringify(validLines));
      }

      await createSaleAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Sale saved.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not record the sale.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: RecordSaleFormValues) {
    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  function handleAddLine() {
    setLineItems((prev) => [
      ...prev,
      {
        id: `draft_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
        sourceType: "crop_sale",
        cropCatalogId: cropOptions[0]?.id || "none",
        cropPlantingId: "none",
        livestockSpecies: "none",
        livestockGroupId: "none",
        description: "",
        quantity: "1",
        unitOfMeasure: "unit",
        unitPriceNet: "",
      },
    ]);
  }

  function handleRemoveLine(id: string) {
    setLineItems((prev) => prev.filter((l) => l.id !== id));
  }

  function handleUpdateLine(id: string, updates: Partial<SaleLineDraft>) {
    setLineItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  }

  function handleCalculateTotalFromLines() {
    const netSum = lineItems.reduce((acc, item) => {
      const q = parseFloat(item.quantity) || 0;
      const p = parseFloat(item.unitPriceNet) || 0;
      return acc + q * p;
    }, 0);
    const grossSum = netSum * 1.15;
    form.setValue("totalGrossAmount", grossSum.toFixed(2), {
      shouldValidate: true,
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
            name="buyerName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sale-buyerName">Buyer</FieldLabel>
                <Input
                  {...field}
                  id="sale-buyerName"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. AFGRI Silo, Vleissentraal, Abattoir"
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
                <FieldLabel htmlFor="sale-invoiceNumber">
                  Invoice / Reference #
                </FieldLabel>
                <Input
                  {...field}
                  id="sale-invoiceNumber"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. SL-2026-104"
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
            name="saleDate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sale-date">Sale date</FieldLabel>
                <DatePicker
                  id="sale-date"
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
            name="status"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sale-status">Status</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="sale-status" aria-invalid={fieldState.invalid}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="invoiced">Invoiced</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                  </SelectContent>
                </Select>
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
                <FieldLabel htmlFor="sale-paymentMethod">Payment</FieldLabel>
                <Input
                  {...field}
                  id="sale-paymentMethod"
                  placeholder="EFT / Cash"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="totalGrossAmount"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sale-totalGrossAmount">
                  Total Gross ({currency})
                </FieldLabel>
                <Input
                  {...field}
                  id="sale-totalGrossAmount"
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
        </div>

        <div className="border-t border-line pt-3 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-ink-strong">
                What was sold
              </p>
              <p className="text-xs text-muted">
                Choose the crop or animal enterprise each line came from.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddLine}
              className="h-7 text-xs gap-1"
            >
              <Plus className="h-3 w-3" />
              Add line
            </Button>
          </div>

          {lineItems.map((item, idx) => (
            <div
              key={item.id}
              className="border border-line bg-surface p-3 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between font-medium text-ink-strong">
                <span>Line #{idx + 1}</span>
                {lineItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveLine(item.id)}
                    className="text-muted hover:text-ink-strong"
                    title="Remove line"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div>
                <label className="text-xs text-muted">Income type</label>
                <Select
                  value={item.sourceType}
                  onValueChange={(val: any) =>
                    handleUpdateLine(item.id, {
                      sourceType: val,
                      cropCatalogId:
                        val === "crop_sale"
                          ? cropOptions[0]?.id || "none"
                          : "none",
                      cropPlantingId: "none",
                      livestockSpecies: val === "livestock_sale" || val === "animal_product" ? "cattle" : "none",
                      livestockGroupId: "none",
                    })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="crop_sale">Crop sale</SelectItem>
                    <SelectItem value="livestock_sale">
                      Livestock sale
                    </SelectItem>
                    <SelectItem value="animal_product">
                      Animal product (milk, wool, eggs)
                    </SelectItem>
                    <SelectItem value="other_income">
                      Other / general farm income
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {item.sourceType === "crop_sale" && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-muted">Crop</label>
                    <Select
                      value={item.cropCatalogId || "none"}
                      onValueChange={(val) =>
                        handleUpdateLine(item.id, { cropCatalogId: val })
                      }
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Choose a crop" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Choose a crop</SelectItem>
                        {cropOptions.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {cropPlantings.length > 0 && (
                    <div>
                      <label className="text-xs text-muted">
                        Planting (optional)
                      </label>
                      <Select
                        value={item.cropPlantingId || "none"}
                        onValueChange={(val) => {
                          const matched = cropPlantings.find(
                            (p) => p.id === val
                          );
                          handleUpdateLine(item.id, {
                            cropPlantingId: val,
                            ...(matched?.cropCatalogId
                              ? { cropCatalogId: matched.cropCatalogId }
                              : {}),
                          });
                        }}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Optional planting link" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">
                            Any planting of this crop
                          </SelectItem>
                          {cropPlantings.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}

              {(item.sourceType === "livestock_sale" ||
                item.sourceType === "animal_product") && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-muted">Animal type</label>
                    <Select
                      value={item.livestockSpecies || "none"}
                      onValueChange={(val) =>
                        handleUpdateLine(item.id, { livestockSpecies: val })
                      }
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Choose animal type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Choose animal type</SelectItem>
                        <SelectItem value="cattle">Cattle</SelectItem>
                        <SelectItem value="sheep">Sheep</SelectItem>
                        <SelectItem value="goat">Goats</SelectItem>
                        <SelectItem value="pig">Pigs</SelectItem>
                        <SelectItem value="chicken">Poultry</SelectItem>
                        <SelectItem value="rabbit">Rabbits</SelectItem>
                        <SelectItem value="fish">Fish</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {livestockGroups.length > 0 && (
                    <div>
                      <label className="text-xs text-muted">
                        Animal / group (optional)
                      </label>
                      <Select
                        value={item.livestockGroupId || "none"}
                        onValueChange={(val) => {
                          const matched = livestockGroups.find(
                            (g) => g.id === val
                          );
                          handleUpdateLine(item.id, {
                            livestockGroupId: val,
                            ...(matched?.species
                              ? { livestockSpecies: matched.species }
                              : {}),
                          });
                        }}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Optional group link" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">
                            All animals of this type
                          </SelectItem>
                          {livestockGroups.map((g) => (
                            <SelectItem key={g.id} value={g.id}>
                              {g.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="text-xs text-muted">Description</label>
                <Input
                  value={item.description}
                  onChange={(e) =>
                    handleUpdateLine(item.id, { description: e.target.value })
                  }
                  placeholder="e.g. Grade B1 Wheat, Bonsmara Weaners (20 head)"
                  className="h-8 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs text-muted">Quantity</label>
                  <Input
                    type="number"
                    step="any"
                    value={item.quantity}
                    onChange={(e) =>
                      handleUpdateLine(item.id, { quantity: e.target.value })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted">Unit</label>
                  <Input
                    value={item.unitOfMeasure}
                    onChange={(e) =>
                      handleUpdateLine(item.id, {
                        unitOfMeasure: e.target.value,
                      })
                    }
                    placeholder="ton, head, kg"
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted">
                    Net Price ({currency})
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={item.unitPriceNet}
                    onChange={(e) =>
                      handleUpdateLine(item.id, {
                        unitPriceNet: e.target.value,
                      })
                    }
                    placeholder="0.00"
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>
          ))}

          <div className="flex items-center justify-between pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCalculateTotalFromLines}
              className="h-7 text-xs gap-1"
            >
              <Calculator className="h-3 w-3" />
              Work out total from lines (+15% VAT)
            </Button>
          </div>
        </div>
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving sale..." : "Save sale"}
        </Button>
      </DialogFooter>
    </form>
  );
}
