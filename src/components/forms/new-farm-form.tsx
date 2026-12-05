"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { createNewFarmOrganizationAction } from "@/lib/actions";
import {
  NewFarmSchema,
  type NewFarmFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";

export function NewFarmForm({ onSuccess }: { onSuccess?: () => void }) {
  const router = useRouter();

  const form = useForm<NewFarmFormValues>({
    resolver: valibotResolver(NewFarmSchema),
    defaultValues: {
      name: "",
      legalEntityName: "",
      currency: "ZAR",
      timezone: "Africa/Johannesburg",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    NewFarmFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("name", values.name);
      formData.set("legalEntityName", values.legalEntityName || "");
      formData.set("currency", values.currency);
      formData.set("timezone", values.timezone);

      const newFarmId = await createNewFarmOrganizationAction(formData);
      onSuccess?.();
      if (newFarmId) {
        router.push(`/dashboard/${newFarmId}`);
      }
      return {
        status: "success",
        message: "Farm added.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not add the farm.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: NewFarmFormValues) {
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
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="farm-name">Farm name</FieldLabel>
              <Input
                {...field}
                id="farm-name"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Lowveld Citrus & Macadamia"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="legalEntityName"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="farm-legalEntityName">
                Registered name
              </FieldLabel>
              <Input
                {...field}
                id="farm-legalEntityName"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Lowveld Estates (Pty) Ltd"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <div className="grid grid-cols-2 gap-3">
          <Controller
            name="currency"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="farm-currency">Currency</FieldLabel>
                <Input
                  {...field}
                  id="farm-currency"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="timezone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="farm-timezone">Time zone</FieldLabel>
                <Input
                  {...field}
                  id="farm-timezone"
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

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Adding the farm..." : "Add farm"}
        </Button>
      </DialogFooter>
    </form>
  );
}

