"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { addPurchaseLineItemAction } from "@/lib/actions";
import {
  AddPurchaseLineItemSchema,
  type AddPurchaseLineItemFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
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

interface AddPurchaseLineFormProps {
  purchaseId: string;
  vendorName: string;
  currency?: string;
  cropPlantings?: { id: string; label: string }[];
  livestockGroups?: { id: string; label: string }[];
  inventoryItems?: { id: string; name: string; category: string }[];
  onSuccess?: () => void;
}

export function AddPurchaseLineForm({
  purchaseId,
  vendorName,
  currency = "ZAR",
  cropPlantings = [],
  livestockGroups = [],
  inventoryItems = [],
  onSuccess,
}: AddPurchaseLineFormProps) {
  const form = useForm<AddPurchaseLineItemFormValues>({
    resolver: valibotResolver(AddPurchaseLineItemSchema),
    defaultValues: {
      purchaseId,
      lineDestination: "inventory_stock",
      description: "",
      quantity: "1",
      unitOfMeasure: "bag",
      unitPriceNet: "",
      taxRate: "0.15",
      itemCategory: "seed",
      storageLocation: "Main Store",
      cropPlantingId: "",
      livestockGroupId: "",
    },
  });

  const lineDestination = form.watch("lineDestination");
  const quantityWatch = parseFloat(form.watch("quantity") || "0") || 0;
  const unitPriceWatch = parseFloat(form.watch("unitPriceNet") || "0") || 0;
  const taxRateWatch = parseFloat(form.watch("taxRate") || "0.15") || 0;
  const subtotalNet = quantityWatch * unitPriceWatch;
  const estimatedTax = subtotalNet * taxRateWatch;
  const estimatedGross = subtotalNet + estimatedTax;

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    AddPurchaseLineItemFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("purchaseId", values.purchaseId);
      formData.set("lineDestination", values.lineDestination);
      formData.set("description", values.description);
      formData.set("quantity", values.quantity);
      formData.set("unitOfMeasure", values.unitOfMeasure);
      formData.set("unitPriceNet", values.unitPriceNet);
      formData.set("taxRate", values.taxRate || "0.15");
      formData.set("itemCategory", values.itemCategory || "seed");
      formData.set("storageLocation", values.storageLocation || "Main Store");
      if (values.cropPlantingId) {
        formData.set("cropPlantingId", values.cropPlantingId);
      }
      if (values.livestockGroupId) {
        formData.set("livestockGroupId", values.livestockGroupId);
      }

      await addPurchaseLineItemAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Line added.",
      };
    } catch (err) {
      return {
        status: "error",
        message: err instanceof Error ? err.message : "Could not add the line.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: AddPurchaseLineItemFormValues) {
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
        {/* Destination Type */}
        <Controller
          name="lineDestination"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="line-destination">
                Where does this go?
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={(val) => {
                  field.onChange(val);
                  if (val === "inventory_stock" && !form.getValues("itemCategory")) {
                    form.setValue("itemCategory", "seed");
                  }
                }}
                name={field.name}
              >
                <SelectTrigger id="line-destination" aria-invalid={fieldState.invalid}>
                  <SelectValue placeholder="Choose" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inventory_stock">
                    Stock on hand (seed, fertilizer, chemicals, feed)
                  </SelectItem>
                  <SelectItem value="direct_crop">
                    Crop input (used on a planting)
                  </SelectItem>
                  <SelectItem value="direct_livestock">
                    Livestock feed or medicine
                  </SelectItem>
                  <SelectItem value="farm_overhead">
                    General farm cost
                  </SelectItem>
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {/* Item Description */}
        <Controller
          name="description"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="line-description">
                What was bought
              </FieldLabel>
              <Input
                {...field}
                id="line-description"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. DEKALB DKC 78-45BR Seed 50kg, Diesel 500L, Cattle Dip 5L"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {/* Conditional Fields based on destination */}
        {lineDestination === "inventory_stock" && (
          <div className="grid grid-cols-2 gap-3 p-3 bg-neutral-50 border border-neutral-200/80">
            <Controller
              name="itemCategory"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="line-itemCategory">
                    Type of stock
                  </FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger id="line-itemCategory" aria-invalid={fieldState.invalid}>
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="seed">Seed</SelectItem>
                      <SelectItem value="fertilizer">Fertilizer</SelectItem>
                      <SelectItem value="chemical_crop">Crop chemical</SelectItem>
                      <SelectItem value="veterinary_drug">Veterinary medicine</SelectItem>
                      <SelectItem value="feed_ingredient">Feed or lick</SelectItem>
                      <SelectItem value="fuel">Fuel</SelectItem>
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <Controller
              name="storageLocation"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="line-storageLocation">
                    Where it is kept
                  </FieldLabel>
                  <Input
                    {...field}
                    id="line-storageLocation"
                    placeholder="e.g. Main Chemical Store, Shed 2"
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </div>
        )}

        {lineDestination === "direct_crop" && (
          <div className="p-3 bg-neutral-50/50 border border-neutral-200/80">
            <Controller
              name="cropPlantingId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="line-cropPlantingId">
                    Used on a planting
                  </FieldLabel>
                  {cropPlantings.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-1">
                      No active crop plantings found. Create a planting in Crop Rotation first.
                    </p>
                  ) : (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger id="line-cropPlantingId" aria-invalid={fieldState.invalid}>
                        <SelectValue placeholder="Choose a planting" />
                      </SelectTrigger>
                      <SelectContent>
                        {cropPlantings.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </div>
        )}

        {lineDestination === "direct_livestock" && (
          <div className="p-3 bg-neutral-50/50 border border-neutral-200/80">
            <Controller
              name="livestockGroupId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="line-livestockGroupId">
                    Used on animals
                  </FieldLabel>
                  {livestockGroups.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-1">
                      No animal groups yet. Add animals first.
                    </p>
                  ) : (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger id="line-livestockGroupId" aria-invalid={fieldState.invalid}>
                        <SelectValue placeholder="Choose an animal group" />
                      </SelectTrigger>
                      <SelectContent>
                        {livestockGroups.map((g) => (
                          <SelectItem key={g.id} value={g.id}>
                            {g.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </div>
        )}

        {/* Pricing & Quantity Grid */}
        <div className="grid grid-cols-3 gap-3">
          <Controller
            name="quantity"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="line-quantity">Quantity</FieldLabel>
                <Input
                  {...field}
                  id="line-quantity"
                  type="number"
                  step="any"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <Controller
            name="unitOfMeasure"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="line-uom">Unit</FieldLabel>
                <Input
                  {...field}
                  id="line-uom"
                  placeholder="e.g. bag, kg, liter, dose"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <Controller
            name="unitPriceNet"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="line-price">
                  Unit Price Net ({currency})
                </FieldLabel>
                <Input
                  {...field}
                  id="line-price"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        </div>

        {/* Calculation summary banner */}
        <div className=" bg-neutral-100 p-3 text-xs flex items-center justify-between">
          <span className="text-neutral-600">Line total:</span>
          <div className="font-mono text-neutral-900 font-semibold">
            {formatCurrency(subtotalNet, currency)}{" "}
            <span className="text-xs text-neutral-500 font-normal">
              (+ VAT {formatCurrency(estimatedTax, currency)} = {formatCurrency(estimatedGross, currency)})
            </span>
          </div>
        </div>
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Allocating..." : "Save Line Item"}
        </Button>
      </DialogFooter>
    </form>
  );
}

