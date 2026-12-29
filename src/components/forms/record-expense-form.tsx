"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useForm, Controller, useWatch } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import {
  createFarmExpenseAction,
  updateFarmExpenseAction,
} from "@/lib/actions";
import {
  RecordExpenseSchema,
  type RecordExpenseFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import {
  EXPENSE_CATEGORIES,
  LIVESTOCK_SPECIES,
  SUPPLIER_CATEGORIES,
  expenseCategoryLabels,
  plainLabel,
  speciesLabels,
  supplierCategoryLabels,
  type ExpenseCategory,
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

export interface EditableFarmExpense {
  id: string;
  expenseDate: string;
  category: string;
  description: string;
  payeeName: string;
  supplierId: string | null;
  workerId: string | null;
  amountNet: number;
  taxRate: number;
  paymentMethod: string | null;
  status: "draft" | "unpaid" | "paid" | "cancelled";
  referenceNumber: string | null;
  notes: string | null;
  landParcelId: string | null;
  cropCatalogId: string | null;
  cropPlantingId: string | null;
  livestockSpecies: string | null;
  livestockGroupId: string | null;
}

interface RecordExpenseFormProps {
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
  initialExpense?: EditableFarmExpense;
  onSuccess?: () => void;
}

export function RecordExpenseForm({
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
  initialExpense,
  onSuccess,
}: RecordExpenseFormProps) {
  const params = useParams<{ tenant_id?: string }>();
  const tenantId =
    typeof params?.tenant_id === "string" ? params.tenant_id : undefined;
  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const isEditing = Boolean(initialExpense);

  const initialEnterpriseType: "none" | "crop" | "livestock" = initialExpense
    ? initialExpense.cropPlantingId || initialExpense.cropCatalogId
      ? "crop"
      : initialExpense.livestockGroupId || initialExpense.livestockSpecies
        ? "livestock"
        : "none"
    : defaultEnterpriseType ??
      (defaultCropPlantingId || defaultCropCatalogId
        ? "crop"
        : defaultLivestockGroupId || defaultLivestockSpecies
          ? "livestock"
          : "none");

  const initialPayeeType: "supplier" | "worker" | "other" = initialExpense
    ? initialExpense.supplierId
      ? "supplier"
      : initialExpense.workerId
        ? "worker"
        : "other"
    : defaultPayeeType ?? (defaultSupplierId ? "supplier" : "other");

  const defaultSupplierMatch = defaultSupplierId
    ? suppliers.find((s) => s.id === defaultSupplierId)
    : undefined;

  const form = useForm<RecordExpenseFormValues>({
    resolver: valibotResolver(RecordExpenseSchema),
    defaultValues: {
      category: (initialExpense?.category ||
        "seasonal_labor") as ExpenseCategory,
      description: initialExpense?.description || "",
      payeeType: initialPayeeType,
      supplierId:
        initialExpense?.supplierId ||
        defaultSupplierId ||
        (initialPayeeType === "supplier" && suppliers.length === 0
          ? "__new__"
          : "none"),
      newSupplierCategory: "other",
      workerId: initialExpense?.workerId || "none",
      payeeName:
        initialExpense?.payeeName || defaultSupplierMatch?.name || "",
      expenseDate: initialExpense?.expenseDate || todayStr,
      amountNet: initialExpense ? String(initialExpense.amountNet) : "",
      taxRate: initialExpense
        ? initialExpense.taxRate > 0
          ? String(initialExpense.taxRate)
          : "0"
        : "0",
      paymentMethod: initialExpense?.paymentMethod || "Cash",
      status: initialExpense?.status || "paid",
      referenceNumber: initialExpense?.referenceNumber || "",
      notes: initialExpense?.notes || "",
      landParcelId:
        initialExpense?.landParcelId || defaultLandParcelId || "none",
      enterpriseType: initialEnterpriseType,
      cropCatalogId:
        initialExpense?.cropCatalogId || defaultCropCatalogId || "none",
      cropPlantingId:
        initialExpense?.cropPlantingId || defaultCropPlantingId || "none",
      livestockSpecies:
        initialExpense?.livestockSpecies || defaultLivestockSpecies || "none",
      livestockGroupId:
        initialExpense?.livestockGroupId || defaultLivestockGroupId || "none",
    },
  });

  const payeeType = useWatch({ control: form.control, name: "payeeType" });
  const supplierId = useWatch({ control: form.control, name: "supplierId" });
  const categoryWatch = useWatch({ control: form.control, name: "category" });
  const enterpriseType = useWatch({
    control: form.control,
    name: "enterpriseType",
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
      if (tenantId) {
        formData.set("farmId", tenantId);
      }
      if (initialExpense) {
        formData.set("expenseId", initialExpense.id);
      }
      formData.set("category", values.category);
      formData.set("description", values.description);
      formData.set("payeeType", values.payeeType);
      formData.set("supplierId", values.supplierId || "none");
      formData.set(
        "newSupplierCategory",
        values.newSupplierCategory || "other"
      );
      formData.set("workerId", values.workerId || "none");
      formData.set("payeeName", values.payeeName);
      formData.set("expenseDate", values.expenseDate);
      formData.set("amountNet", values.amountNet);
      formData.set("taxRate", values.taxRate || "0");
      formData.set("paymentMethod", values.paymentMethod);
      formData.set("status", values.status);
      formData.set("referenceNumber", values.referenceNumber || "");
      formData.set("notes", values.notes || "");
      formData.set("landParcelId", values.landParcelId || "none");
      formData.set("enterpriseType", values.enterpriseType);
      formData.set("cropCatalogId", values.cropCatalogId || "none");
      formData.set("cropPlantingId", values.cropPlantingId || "none");
      formData.set("livestockSpecies", values.livestockSpecies || "none");
      formData.set("livestockGroupId", values.livestockGroupId || "none");

      if (initialExpense) {
        await updateFarmExpenseAction(formData);
      } else {
        await createFarmExpenseAction(formData);
      }
      onSuccess?.();
      return {
        status: "success",
        message: isEditing ? "Expense updated." : "Expense saved.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not save the expense.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: RecordExpenseFormValues) {
    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  function handlePayeeTypeChange(nextType: "supplier" | "worker" | "other") {
    form.setValue("payeeType", nextType, { shouldValidate: false });
    form.clearErrors(["supplierId", "workerId", "payeeName"]);

    if (nextType === "supplier") {
      form.setValue("workerId", "none");
      if (suppliers.length === 0) {
        form.setValue("supplierId", "__new__");
        form.setValue(
          "newSupplierCategory",
          categoryWatch === "fuel_transport" ? "fuel_station" : "other"
        );
      } else if (
        form.getValues("supplierId") === "none" ||
        !form.getValues("supplierId")
      ) {
        const first = suppliers[0];
        form.setValue("supplierId", first.id);
        form.setValue("payeeName", first.name);
      }
    } else if (nextType === "worker") {
      form.setValue("supplierId", "none");
      if (
        (form.getValues("workerId") === "none" ||
          !form.getValues("workerId")) &&
        workers.length > 0
      ) {
        form.setValue("workerId", workers[0].id);
        form.setValue("payeeName", workers[0].name);
      }
    } else {
      form.setValue("supplierId", "none");
      form.setValue("workerId", "none");
    }
  }

  function handleEnterpriseTypeChange(nextType: "none" | "crop" | "livestock") {
    form.setValue("enterpriseType", nextType, { shouldValidate: false });
    form.clearErrors([
      "cropCatalogId",
      "cropPlantingId",
      "livestockSpecies",
      "livestockGroupId",
    ]);

    if (nextType !== "crop") {
      form.setValue("cropCatalogId", "none");
      form.setValue("cropPlantingId", "none");
    } else if (
      form.getValues("cropCatalogId") === "none" &&
      cropOptions.length > 0
    ) {
      form.setValue("cropCatalogId", cropOptions[0].id);
    }

    if (nextType !== "livestock") {
      form.setValue("livestockSpecies", "none");
      form.setValue("livestockGroupId", "none");
    } else if (form.getValues("livestockSpecies") === "none") {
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

        <div className="space-y-3 border border-line bg-surface p-3">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ink-strong">Paid to</p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              <Button
                type="button"
                size="sm"
                variant={payeeType === "supplier" ? "default" : "outline"}
                onClick={() => handlePayeeTypeChange("supplier")}
              >
                Supplier
              </Button>
              <Button
                type="button"
                size="sm"
                variant={payeeType === "worker" ? "default" : "outline"}
                onClick={() => handlePayeeTypeChange("worker")}
              >
                Worker / contractor
              </Button>
              <Button
                type="button"
                size="sm"
                variant={payeeType === "other" ? "default" : "outline"}
                onClick={() => handlePayeeTypeChange("other")}
              >
                Other / ad-hoc
              </Button>
            </div>
          </div>

          {payeeType === "supplier" && (
            <div className="space-y-3">
              <Controller
                name="supplierId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="exp-supplierId">Supplier</FieldLabel>
                    <Select
                      value={field.value || "none"}
                      onValueChange={(val) => {
                        field.onChange(val);
                        form.clearErrors(["supplierId", "payeeName"]);
                        if (val === "__new__") {
                          form.setValue("payeeName", "");
                          form.setValue(
                            "newSupplierCategory",
                            categoryWatch === "fuel_transport"
                              ? "fuel_station"
                              : "other"
                          );
                        } else if (val !== "none") {
                          const matched = suppliers.find((s) => s.id === val);
                          if (matched) {
                            form.setValue("payeeName", matched.name, {
                              shouldValidate: true,
                            });
                          }
                        }
                      }}
                      name={field.name}
                    >
                      <SelectTrigger
                        id="exp-supplierId"
                        aria-invalid={fieldState.invalid}
                      >
                        <SelectValue placeholder="Choose a supplier" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Choose a supplier</SelectItem>
                        {suppliers.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.label}
                          </SelectItem>
                        ))}
                        <SelectItem value="__new__">
                          + Add new regular supplier...
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              {supplierId === "__new__" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Controller
                    name="payeeName"
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="exp-newSupplierName">
                          New supplier name
                        </FieldLabel>
                        <Input
                          {...field}
                          id="exp-newSupplierName"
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
                    name="newSupplierCategory"
                    control={form.control}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel htmlFor="exp-newSupplierCategory">
                          Supplier type
                        </FieldLabel>
                        <Select
                          value={field.value || "other"}
                          onValueChange={field.onChange}
                          name={field.name}
                        >
                          <SelectTrigger id="exp-newSupplierCategory">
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
          )}

          {payeeType === "worker" && (
            <Controller
              name="workerId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="exp-workerId">
                    Farm worker or contractor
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
                    <SelectTrigger
                      id="exp-workerId"
                      aria-invalid={fieldState.invalid}
                    >
                      <SelectValue placeholder="Choose a worker or contractor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        Choose a worker or contractor
                      </SelectItem>
                      {workers.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                  {workers.length === 0 && (
                    <p className="text-xs text-muted">
                      No active workers found. Add workers under People or use
                      Other / ad-hoc.
                    </p>
                  )}
                </Field>
              )}
            />
          )}

          {payeeType === "other" && (
            <Controller
              name="payeeName"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="exp-payeeName">Payee name</FieldLabel>
                  <Input
                    {...field}
                    id="exp-payeeName"
                    aria-invalid={fieldState.invalid}
                    placeholder="e.g. Casual clearing crew, one-off repair"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          )}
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
                    {isEditing && (
                      <SelectItem value="cancelled">Cancelled</SelectItem>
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

        <div className="space-y-3 border border-line bg-surface p-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-ink-strong">
              Optional links
            </p>
            <p className="text-xs text-muted">
              Leave blank for general farm overhead, or link to a field/camp,
              crop, or livestock.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Controller
              name="landParcelId"
              control={form.control}
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="exp-landParcelId">
                    Field or camp (optional)
                  </FieldLabel>
                  <Select
                    value={field.value || "none"}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger id="exp-landParcelId">
                      <SelectValue placeholder="None (farm-wide)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None (farm-wide)</SelectItem>
                      {parcels.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            />

            <Controller
              name="enterpriseType"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="exp-enterpriseType">
                    Crop or livestock (optional)
                  </FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) =>
                      handleEnterpriseTypeChange(
                        val as "none" | "crop" | "livestock"
                      )
                    }
                    name={field.name}
                  >
                    <SelectTrigger id="exp-enterpriseType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        None (general farm overhead)
                      </SelectItem>
                      <SelectItem value="crop">Crop / planting</SelectItem>
                      <SelectItem value="livestock">
                        Animal / livestock
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </div>

          {enterpriseType === "crop" && (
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
                          if (
                            matched?.landParcelId &&
                            form.getValues("landParcelId") === "none"
                          ) {
                            form.setValue("landParcelId", matched.landParcelId);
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

          {enterpriseType === "livestock" && (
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
                          if (
                            matched?.currentParcelId &&
                            form.getValues("landParcelId") === "none"
                          ) {
                            form.setValue(
                              "landParcelId",
                              matched.currentParcelId
                            );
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
          {isPending
            ? isEditing
              ? "Saving changes..."
              : "Saving expense..."
            : isEditing
              ? "Save changes"
              : "Save expense"}
        </Button>
      </DialogFooter>
    </form>
  );
}
