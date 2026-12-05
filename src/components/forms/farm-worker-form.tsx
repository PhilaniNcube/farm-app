"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { createFarmWorkerAction } from "@/lib/actions";
import {
  FarmWorkerSchema,
  type FarmWorkerFormValues,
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

export function FarmWorkerForm({ onSuccess }: { onSuccess?: () => void }) {
  const form = useForm<FarmWorkerFormValues>({
    resolver: valibotResolver(FarmWorkerSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      employeeCode: "",
      workerType: "permanent_laborer",
      organizationName: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    FarmWorkerFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("firstName", values.firstName);
      formData.set("lastName", values.lastName || "");
      formData.set("employeeCode", values.employeeCode);
      formData.set("workerType", values.workerType);
      formData.set("organizationName", values.organizationName || "");

      await createFarmWorkerAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Worker added.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not add the worker.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: FarmWorkerFormValues) {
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
            name="firstName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="worker-firstName">First Name</FieldLabel>
                <Input
                  {...field}
                  id="worker-firstName"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. Petrus"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="lastName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="worker-lastName">Last Name</FieldLabel>
                <Input
                  {...field}
                  id="worker-lastName"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. Mokoena"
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
            name="employeeCode"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="worker-employeeCode">
                  Employee code
                </FieldLabel>
                <Input
                  {...field}
                  id="worker-employeeCode"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. HHE-042"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="workerType"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="worker-workerType">
                  Type of work
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="worker-workerType"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose a type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="permanent_laborer">Permanent worker</SelectItem>
                    <SelectItem value="seasonal_worker">Seasonal worker</SelectItem>
                    <SelectItem value="external_contractor">
                      Contractor
                    </SelectItem>
                    <SelectItem value="attending_vet">Veterinarian</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <Controller
          name="organizationName"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="worker-organizationName">
                Company or practice name
              </FieldLabel>
              <Input
                {...field}
                id="worker-organizationName"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Field Operations / Mobile Vet Clinic"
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
          {isPending ? "Saving Worker..." : "Save Farm Worker"}
        </Button>
      </DialogFooter>
    </form>
  );
}

