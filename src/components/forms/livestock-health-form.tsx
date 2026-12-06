"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { logHealthTreatmentAction } from "@/lib/actions";
import {
  LivestockHealthSchema,
  type LivestockHealthFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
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

export function LivestockHealthForm({
  groups,
  workers,
  vetBatches,
  defaultLivestockGroupId,
  onSuccess,
}: {
  groups: { id: string; identifier: string }[];
  workers: {
    id: string;
    firstName: string;
    lastName: string | null;
    workerType: string;
  }[];
  vetBatches: {
    id: string;
    batchNumber: string | null;
    item?: { name: string } | undefined;
  }[];
  defaultLivestockGroupId?: string;
  onSuccess?: () => void;
}) {
  const form = useForm<LivestockHealthFormValues>({
    resolver: valibotResolver(LivestockHealthSchema),
    defaultValues: {
      livestockGroupId: defaultLivestockGroupId || groups[0]?.id || "",
      treatmentType: "vaccination",
      inventoryBatchId: "none",
      administeredByWorkerId: workers[0]?.id || "none",
      dosage: "2.5",
      dosageUnit: "ml",
      administrationRoute: "Subcutaneous (SC)",
      meatWithdrawalDays: "21",
      milkWithdrawalDays: "0",
      supervisingVetName: "Dr. Johan Botha (BVSc)",
      vetPrescriptionNumber: "RX-2026-9015",
      notes: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    LivestockHealthFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("livestockGroupId", values.livestockGroupId);
      formData.set("treatmentType", values.treatmentType);
      formData.set("inventoryBatchId", values.inventoryBatchId);
      formData.set("administeredByWorkerId", values.administeredByWorkerId);
      formData.set("dosage", values.dosage);
      formData.set("dosageUnit", values.dosageUnit);
      formData.set("administrationRoute", values.administrationRoute);
      formData.set("meatWithdrawalDays", values.meatWithdrawalDays);
      formData.set("milkWithdrawalDays", values.milkWithdrawalDays);
      formData.set("supervisingVetName", values.supervisingVetName || "");
      formData.set("vetPrescriptionNumber", values.vetPrescriptionNumber || "");
      formData.set("notes", values.notes || "");

      await logHealthTreatmentAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Treatment recorded.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not record the treatment.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: LivestockHealthFormValues) {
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
        <div className="grid grid-cols-2 gap-3">
          <Controller
            name="livestockGroupId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-livestockGroupId">
                  Animal or group
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="hlt-livestockGroupId"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose an animal or group" />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.identifier}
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
            name="treatmentType"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-treatmentType">
                  Treatment
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="hlt-treatmentType"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose a treatment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vaccination">Vaccination</SelectItem>
                    <SelectItem value="deworming">Deworming</SelectItem>
                    <SelectItem value="antibiotic">Antibiotic</SelectItem>
                    <SelectItem value="dipping">Dipping</SelectItem>
                    <SelectItem value="hoof_care">Hoof care</SelectItem>
                    <SelectItem value="surgery">Surgery</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Controller
            name="inventoryBatchId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-inventoryBatchId">
                  Medicine used
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="hlt-inventoryBatchId"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose the medicine" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      Medicine not in stock
                    </SelectItem>
                    {vetBatches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.item?.name} ({b.batchNumber})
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
            name="administeredByWorkerId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-administeredByWorkerId">
                  Given by
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="hlt-administeredByWorkerId"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose who gave it" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not assigned</SelectItem>
                    {workers.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.firstName} {w.lastName} (
                        {w.workerType.replace("_", " ")})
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

        <div className="grid grid-cols-3 gap-3">
          <Controller
            name="dosage"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-dosage">Dosage</FieldLabel>
                <Input
                  {...field}
                  id="hlt-dosage"
                  type="number"
                  step="0.5"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="dosageUnit"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-dosageUnit">Unit</FieldLabel>
                <Input
                  {...field}
                  id="hlt-dosageUnit"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="administrationRoute"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-administrationRoute">Route</FieldLabel>
                <Input
                  {...field}
                  id="hlt-administrationRoute"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Controller
            name="meatWithdrawalDays"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-meatWithdrawalDays">
                  Days before the animals can be slaughtered for meat
                </FieldLabel>
                <Input
                  {...field}
                  id="hlt-meatWithdrawalDays"
                  type="number"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="milkWithdrawalDays"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-milkWithdrawalDays">
                  Days before the milk can be used
                </FieldLabel>
                <Input
                  {...field}
                  id="hlt-milkWithdrawalDays"
                  type="number"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Controller
            name="supervisingVetName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-supervisingVetName">
                  Vet in charge
                </FieldLabel>
                <Input
                  {...field}
                  id="hlt-supervisingVetName"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="vetPrescriptionNumber"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="hlt-vetPrescriptionNumber">
                  Prescription #
                </FieldLabel>
                <Input
                  {...field}
                  id="hlt-vetPrescriptionNumber"
                  aria-invalid={fieldState.invalid}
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
              <FieldLabel htmlFor="hlt-notes">Notes</FieldLabel>
              <Textarea
                {...field}
                id="hlt-notes"
                aria-invalid={fieldState.invalid}
                placeholder="What you saw, and what needs to happen next"
              />
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Recording Treatment..." : "Record Treatment"}
        </Button>
      </DialogFooter>
    </form>
  );
}

