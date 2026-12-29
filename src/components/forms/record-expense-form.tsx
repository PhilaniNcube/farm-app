"use client";

import * as React from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { createFarmExpenseAction } from "@/lib/actions";
import {
  RecordExpenseSchema,
  type RecordExpenseFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import {
  EXPENSE_CATEGORIES,
  LIVESTOCK_SPECIES,
  expenseCategoryLabels,
  plainLabel,
  speciesLabels,
} from "@/lib/labels";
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

interface RecordExpenseFormProps {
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
  workers?: {
    id: string;
    name: string;
    workerType: string;
    label: string;
  }[];
  parcels?: { id: string; label: string }[];
  onSuccess?: () => void;
}

export function RecordExpenseForm({
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  workers = [],
  parcels = [],
  onSuccess,
}: RecordExpenseFormProps) {
  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  const form = useForm<RecordExpenseFormValues>({
    resolver: valibotResolver(RecordExpenseSchema),
    defaultValues: {
      category: "seasonal_labor",
      description: "",
      workerId: "none",
      payeeName: "",
      expenseDate: todayStr,
      amountNet: "",
      taxRate: "0",
      paymentMethod: "Cash",
      status: "paid",
      referenceNumber: "",
      notes: "",
      allocationScope: "farm_overhead",
      landParcelId: "none",
      cropCatalogId: "none",
      cropPlantingId: "none",
      livestockSpecies: "none",
      livestockGroupId: "none",
    },
  });

  const allocationScope = useWatch({
    control: form.control,
    name: "allocationScope",
  });
  const amountNetWatch =
    parseFloat(useWatch({ control: form.control, name: "amountNet" }) || "0") ||
    0;
  const taxRateWatch =
    parseFloat(useWatch({ control: form.control, name: "taxRate" }) || "0") || 0;

  const roundedNet = Math.max(0, Number(amountNetWatch.toFixed(2)));
  const estimatedTax = Number((roundedNet * taxRateWatch).toFixed(2));
  const estimatedGross = Number((roundedNet + estimatedTax).toFixed(2));

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    RecordExpenseFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("category", values.category);
      formData.set("description", values.description);
      formData.set("workerId", values.workerId || "none");
      formData.set("payeeName", values.payeeName);
      formData.set("expenseDate", values.expenseDate);
      formData.set("amountNet", values.amountNet);
      formData.set("taxRate", values.taxRate || "0");
      formData.set("paymentMethod", values.paymentMethod);
      formData.set("status", values.status);
      formData.set("referenceNumber", values.referenceNumber || "");
      formData.set("notes", values.notes || "");
      formData.set("allocationScope", values.allocationScope);
      formData.set("landParcelId", values.landParcelId || "none");
      formData.set("cropCatalogId", values.cropCatalogId || "none");
      formData.set("cropPlantingId", values.cropPlantingId || "none");
      formData.set("livestockSpecies", values.livestockSpecies || "none");
      formData.set("livestockGroupId", values.livestockGroupId || "none");

      await createFarmExpenseAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Expense saved.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not record the expense.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: RecordExpenseFormValues) {
    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  function handleScopeChange(
    nextScope: "farm_overhead" | "land_parcel" | "crop" | "livestock"
  ) {
    form.setValue("allocationScope", nextScope, { shouldValidate: false });
    form.clearErrors([
      "landParcelId",
      "cropCatalogId",
      "cropPlantingId",
      "livestockSpecies",
      "livestockGroupId",
    ]);

    if (nextScope !== "land_parcel") {
      form.setValue("landParcelId", "none");
    }
    if (nextScope !== "crop") {
      form.setValue("cropCatalogId", "none");
      form.setValue("cropPlantingId", "none");
    } else if (cropOptions.length > 0) {
      form.setValue("cropCatalogId", cropOptions[0].id);
    }
    if (nextScope !== "livestock") {
      form.setValue("livestockSpecies", "none");
      form.setValue("livestockGroupId", "none");
    } else {
      form.setValue("livestockSpecies", "cattle");
    }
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
            name="category"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="exp-category">Category</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="exp-category"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {plainLabel(expenseCategoryLabels, category)}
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
            name="expenseDate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="exp-date">Date</FieldLabel>
                <DatePicker
                  id="exp-date"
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

        <Controller
          name="description"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="exp-description">
                What was this cost for?
              </FieldLabel>
              <Input
                {...field}
                id="exp-description"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Seasonal worker land clearing, fence repair, water pump service"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="workerId"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="exp-workerId">
                  Farm worker / contractor (optional)
                </FieldLabel>
                <Select
                  value={field.value || "none"}
                  onValueChange={(val) => {
                    field.onChange(val);
                    if (val !== "none") {
                      const matched = workers.find((w) => w.id === val);
                      if (matched) {
                        form.setValue("payeeName", matched.name, {
                          shouldValidate: true,
                        });
                      }
                    }
                  }}
                  name={field.name}
                >
                  <SelectTrigger id="exp-workerId">
                    <SelectValue placeholder="Other / ad-hoc payee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Other / ad-hoc payee</SelectItem>
                    {workers.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />

          <Controller
            name="payeeName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="exp-payeeName">Paid to</FieldLabel>
                <Input
                  {...field}
                  id="exp-payeeName"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. Thabo Mokoena, Casual crew"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Controller
            name="amountNet"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="exp-amountNet">
                  Amount net ({currency})
                </FieldLabel>
                <Input
                  {...field}
                  id="exp-amountNet"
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
                <FieldLabel htmlFor="exp-taxRate">Tax</FieldLabel>
                <Select
                  value={field.value || "0"}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger id="exp-taxRate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0% (No VAT)</SelectItem>
                    <SelectItem value="0.15">15% VAT</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
          />

          <Controller
            name="paymentMethod"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="exp-paymentMethod">Paid by</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="exp-paymentMethod"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="EFT">EFT / Bank</SelectItem>
                    <SelectItem value="Card">Card</SelectItem>
                    <SelectItem value="Mobile Money">Mobile Money</SelectItem>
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
                <FieldLabel htmlFor="exp-status">Status</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="exp-status"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="unpaid">Unpaid</SelectItem>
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

        <div className="space-y-3 border border-line bg-surface p-3">
          <Controller
            name="allocationScope"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="exp-allocationScope">Charge to</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={(val) =>
                    handleScopeChange(
                      val as
                        | "farm_overhead"
                        | "land_parcel"
                        | "crop"
                        | "livestock"
                    )
                  }
                  name={field.name}
                >
                  <SelectTrigger id="exp-allocationScope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="farm_overhead">
                      General farm overhead
                    </SelectItem>
                    <SelectItem value="land_parcel">
                      Specific field or camp
                    </SelectItem>
                    <SelectItem value="crop">Crop / planting</SelectItem>
                    <SelectItem value="livestock">Animal / group</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {allocationScope === "land_parcel" && (
            <Controller
              name="landParcelId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="exp-landParcelId">
                    Field or camp
                  </FieldLabel>
                  <Select
                    value={field.value || "none"}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger
                      id="exp-landParcelId"
                      aria-invalid={fieldState.invalid}
                    >
                      <SelectValue placeholder="Choose a field or camp" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        Choose a field or camp
                      </SelectItem>
                      {parcels.map((p) => (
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

          {allocationScope === "crop" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                name="cropCatalogId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="exp-cropCatalogId">Crop</FieldLabel>
                    <Select
                      value={field.value || "none"}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger
                        id="exp-cropCatalogId"
                        aria-invalid={fieldState.invalid}
                      >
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
                  render={({ field }) => (
                    <Field>
                      <FieldLabel htmlFor="exp-cropPlantingId">
                        Planting (optional)
                      </FieldLabel>
                      <Select
                        value={field.value || "none"}
                        onValueChange={(val) => {
                          field.onChange(val);
                          const matched = cropPlantings.find(
                            (p) => p.id === val
                          );
                          if (matched?.cropCatalogId) {
                            form.setValue(
                              "cropCatalogId",
                              matched.cropCatalogId
                            );
                          }
                        }}
                        name={field.name}
                      >
                        <SelectTrigger id="exp-cropPlantingId">
                          <SelectValue placeholder="Any planting of this crop" />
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
                    </Field>
                  )}
                />
              )}
            </div>
          )}

          {allocationScope === "livestock" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                name="livestockSpecies"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="exp-livestockSpecies">
                      Animal type
                    </FieldLabel>
                    <Select
                      value={field.value || "none"}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger
                        id="exp-livestockSpecies"
                        aria-invalid={fieldState.invalid}
                      >
                        <SelectValue placeholder="Choose animal type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Choose animal type</SelectItem>
                        {LIVESTOCK_SPECIES.map((sp) => (
                          <SelectItem key={sp} value={sp}>
                            {plainLabel(speciesLabels, sp)}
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

              {livestockGroups.length > 0 && (
                <Controller
                  name="livestockGroupId"
                  control={form.control}
                  render={({ field }) => (
                    <Field>
                      <FieldLabel htmlFor="exp-livestockGroupId">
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
                        <SelectTrigger id="exp-livestockGroupId">
                          <SelectValue placeholder="All animals of this type" />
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
                    </Field>
                  )}
                />
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="referenceNumber"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="exp-referenceNumber">
                  Reference / voucher # (optional)
                </FieldLabel>
                <Input
                  {...field}
                  id="exp-referenceNumber"
                  placeholder="e.g. WAGE-042, CASH-12"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="notes"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="exp-notes">Notes (optional)</FieldLabel>
                <Textarea
                  {...field}
                  id="exp-notes"
                  rows={2}
                  placeholder="Days worked, job details, receipt info..."
                  className="min-h-[40px]"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>
      </FieldGroup>

      <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-surface p-3 text-xs">
        <div>
          <span className="text-muted">Net cost: </span>
          <span className="font-semibold tabular-nums text-ink-strong">
            {formatCurrency(roundedNet, currency)}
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
          {isPending ? "Saving expense..." : "Save expense"}
        </Button>
      </DialogFooter>
    </form>
  );
}
