"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { createCropCatalogAction } from "@/lib/actions";
import {
  CropCatalogSchema,
  type CropCatalogFormValues,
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

export function CropCatalogForm({ onSuccess }: { onSuccess?: () => void }) {
  const form = useForm<CropCatalogFormValues>({
    resolver: valibotResolver(CropCatalogSchema),
    defaultValues: {
      commonName: "",
      botanicalName: "",
      variety: "",
      typicalDaysToMaturity: "130",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    CropCatalogFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("commonName", values.commonName);
      formData.set("botanicalName", values.botanicalName || "");
      formData.set("variety", values.variety);
      formData.set("typicalDaysToMaturity", values.typicalDaysToMaturity);

      await createCropCatalogAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Crop variety added.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not save the crop variety.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: CropCatalogFormValues) {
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
            name="commonName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="catalog-commonName">
                  Crop name
                </FieldLabel>
                <Input
                  {...field}
                  id="catalog-commonName"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. Sunflower"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="botanicalName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="catalog-botanicalName">
                  Botanical name
                </FieldLabel>
                <Input
                  {...field}
                  id="catalog-botanicalName"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. Helianthus annuus"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <Controller
              name="variety"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="catalog-variety">
                    Variety
                  </FieldLabel>
                  <Input
                    {...field}
                    id="catalog-variety"
                    aria-invalid={fieldState.invalid}
                    placeholder="e.g. PAN 7160CLP"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </div>

          <Controller
            name="typicalDaysToMaturity"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="catalog-typicalDaysToMaturity">
                  Days to mature
                </FieldLabel>
                <Input
                  {...field}
                  id="catalog-typicalDaysToMaturity"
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
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving Variety..." : "Save Variety"}
        </Button>
      </DialogFooter>
    </form>
  );
}

