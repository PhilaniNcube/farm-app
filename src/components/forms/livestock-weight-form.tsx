"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { logLivestockWeightAction } from "@/lib/actions";
import {
  LivestockWeightSchema,
  type LivestockWeightFormValues,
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

export function LivestockWeightForm({
  groups,
  defaultLivestockGroupId,
  onSuccess,
}: {
  groups: { id: string; identifier: string; trackingMode: string }[];
  defaultLivestockGroupId?: string;
  onSuccess?: () => void;
}) {
  const initialGroupId = defaultLivestockGroupId || groups[0]?.id || "";
  const initialGroup = groups.find((g) => g.id === initialGroupId);
  const form = useForm<LivestockWeightFormValues>({
    resolver: valibotResolver(LivestockWeightSchema),
    defaultValues: {
      livestockGroupId: initialGroupId,
      weightKg: "285.0",
      isSampleAverage:
        initialGroup?.trackingMode === "cohort_batch" ? "true" : "false",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    LivestockWeightFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("livestockGroupId", values.livestockGroupId);
      formData.set("weightKg", values.weightKg);
      formData.set("isSampleAverage", values.isSampleAverage);

      await logLivestockWeightAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Weight recorded.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not record the weight.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: LivestockWeightFormValues) {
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
          name="livestockGroupId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="wgt-livestockGroupId">
                Animal or group
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                name={field.name}
              >
                <SelectTrigger
                  id="wgt-livestockGroupId"
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue placeholder="Choose an animal or group" />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.identifier} (
                      {g.trackingMode === "individual" ? "Individual" : "Cohort"}
                      )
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

        <div className="grid grid-cols-2 gap-3">
          <Controller
            name="weightKg"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="wgt-weightKg">
                  Weight (kg per animal)
                </FieldLabel>
                <Input
                  {...field}
                  id="wgt-weightKg"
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
            name="isSampleAverage"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="wgt-isSampleAverage">
                  How was it weighed?
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="wgt-isSampleAverage"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="false">One animal, weighed exactly</SelectItem>
                    <SelectItem value="true">Average of a sample from the group</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving Weight..." : "Save Weight Log"}
        </Button>
      </DialogFooter>
    </form>
  );
}

