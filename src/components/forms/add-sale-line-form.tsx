"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { addSaleLineItemAction } from "@/lib/actions";
import {
  AddSaleLineItemSchema,
  type AddSaleLineItemFormValues,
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

interface AddSaleLineFormProps {
  saleId: string;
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

export function AddSaleLineForm({
  saleId,
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  onSuccess,
}: AddSaleLineFormProps) {
  const form = useForm<AddSaleLineItemFormValues>({
    resolver: valibotResolver(AddSaleLineItemSchema),
    defaultValues: {
      saleId,
      sourceType: "crop_sale",
      cropPlantingId: "none",
      cropCatalogId: cropOptions[0]?.id || "none",
      livestockGroupId: "none",
      livestockSpecies: "none",
      description: "",
      quantity: "1",
      unitOfMeasure: "ton",
      unitPriceNet: "",
      taxRate: "0.15",
    },
  });

  const sourceTypeWatch = form.watch("sourceType");
  const qtyWatch = parseFloat(form.watch("quantity") || "0") || 0;
  const priceWatch = parseFloat(form.watch("unitPriceNet") || "0") || 0;
  const taxWatch = parseFloat(form.watch("taxRate") || "0.15") || 0;
  const subtotalNet = qtyWatch * priceWatch;
  const estimatedTax = subtotalNet * taxWatch;
  const estimatedGross = subtotalNet + estimatedTax;

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    AddSaleLineItemFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("saleId", values.saleId);
      formData.set("sourceType", values.sourceType);
      formData.set("cropPlantingId", values.cropPlantingId || "none");
      formData.set("cropCatalogId", values.cropCatalogId || "none");
      formData.set("livestockGroupId", values.livestockGroupId || "none");
      formData.set("livestockSpecies", values.livestockSpecies || "none");
      formData.set("description", values.description);
      formData.set("quantity", values.quantity);
      formData.set("unitOfMeasure", values.unitOfMeasure);
      formData.set("unitPriceNet", values.unitPriceNet);
      formData.set("taxRate", values.taxRate || "0.15");

      await addSaleLineItemAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Sale line added.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not add the sale line.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: AddSaleLineItemFormValues) {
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
        <Controller
          name="sourceType"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="sline-sourceType">Income type</FieldLabel>
              <Select
                value={field.value}
                onValueChange={(val) => {
                  field.onChange(val);
                  form.setValue("cropPlantingId", "none");
                  form.setValue(
                    "cropCatalogId",
                    val === "crop_sale" ? cropOptions[0]?.id || "none" : "none"
                  );
                  form.setValue("livestockGroupId", "none");
                  form.setValue(
                    "livestockSpecies",
                    val === "livestock_sale" || val === "animal_product"
                      ? "cattle"
                      : "none"
                  );
                }}
                name={field.name}
              >
                <SelectTrigger
                  id="sline-sourceType"
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="crop_sale">Crop sale</SelectItem>
                  <SelectItem value="livestock_sale">Livestock sale</SelectItem>
                  <SelectItem value="animal_product">Animal product</SelectItem>
                  <SelectItem value="other_income">
                    Other / general farm income
                  </SelectItem>
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {sourceTypeWatch === "crop_sale" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Controller
              name="cropCatalogId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sline-crop">Crop</FieldLabel>
                  <Select
                    value={field.value || "none"}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger id="sline-crop">
                      <SelectValue placeholder="Choose crop" />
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
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            {cropPlantings.length > 0 && (
              <Controller
                name="cropPlantingId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="sline-planting">
                      Planting (optional)
                    </FieldLabel>
                    <Select
                      value={field.value || "none"}
                      onValueChange={(val) => {
                        field.onChange(val);
                        const matched = cropPlantings.find((p) => p.id === val);
                        if (matched?.cropCatalogId) {
                          form.setValue("cropCatalogId", matched.cropCatalogId);
                        }
                      }}
                      name={field.name}
                    >
                      <SelectTrigger id="sline-planting">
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
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            )}
          </div>
        )}

        {(sourceTypeWatch === "livestock_sale" ||
          sourceTypeWatch === "animal_product") && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Controller
              name="livestockSpecies"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sline-species">Animal type</FieldLabel>
                  <Select
                    value={field.value || "none"}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger id="sline-species">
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
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            {livestockGroups.length > 0 && (
              <Controller
                name="livestockGroupId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="sline-livestock">
                      Animal / group (optional)
                    </FieldLabel>
                    <Select
                      value={field.value || "none"}
                      onValueChange={(val) => {
                        field.onChange(val);
                        const matched = livestockGroups.find(
                          (g) => g.id === val
                        );
                        if (matched?.species) {
                          form.setValue("livestockSpecies", matched.species);
                        }
                      }}
                      name={field.name}
                    >
                      <SelectTrigger id="sline-livestock">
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
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            )}
          </div>
        )}

        <Controller
          name="description"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="sline-description">What was sold</FieldLabel>
              <Input
                {...field}
                id="sline-description"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Dorper Slaughter Lambs (40 head)"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <div className="grid grid-cols-3 gap-3">
          <Controller
            name="quantity"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sline-quantity">Quantity</FieldLabel>
                <Input
                  {...field}
                  id="sline-quantity"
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
                <FieldLabel htmlFor="sline-uom">Unit</FieldLabel>
                <Input
                  {...field}
                  id="sline-uom"
                  placeholder="ton, head, kg"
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
                <FieldLabel htmlFor="sline-price">
                  Net Price ({currency})
                </FieldLabel>
                <Input
                  {...field}
                  id="sline-price"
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

        <div className="flex items-center justify-between bg-surface-strong p-3 text-xs">
          <span className="text-muted">Line total:</span>
          <div className="font-mono font-semibold text-ink-strong">
            {formatCurrency(subtotalNet, currency)}{" "}
            <span className="font-normal text-muted">
              (+ VAT {formatCurrency(estimatedTax, currency)} ={" "}
              {formatCurrency(estimatedGross, currency)})
            </span>
          </div>
        </div>
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Save sale line"}
        </Button>
      </DialogFooter>
    </form>
  );
}
