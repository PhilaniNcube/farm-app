"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { createLandParcelAction } from "@/lib/actions";
import {
  LandParcelSchema,
  type LandParcelFormValues,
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

export function LandParcelForm({
  existingParcels,
  onSuccess,
}: {
  existingParcels: { id: string; name: string; code: string | null }[];
  onSuccess?: () => void;
}) {
  const form = useForm<LandParcelFormValues>({
    resolver: valibotResolver(LandParcelSchema),
    defaultValues: {
      name: "",
      code: "",
      type: "arable_field",
      areaHectares: "50.0",
      parentParcelId: "none",
      soilOrNotes: "",
      boundaryGeojson: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    LandParcelFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("name", values.name);
      formData.set("code", values.code);
      formData.set("type", values.type);
      formData.set("areaHectares", values.areaHectares);
      formData.set("parentParcelId", values.parentParcelId);
      formData.set("soilOrNotes", values.soilOrNotes || "");
      formData.set("boundaryGeojson", values.boundaryGeojson || "");

      await createLandParcelAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Field added.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not add the field.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: LandParcelFormValues) {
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
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="parcel-name">
                    Field or camp name
                  </FieldLabel>
                  <Input
                    {...field}
                    id="parcel-name"
                    aria-invalid={fieldState.invalid}
                    placeholder="e.g. South Pivot Block D4"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </div>

          <Controller
            name="code"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="parcel-code">Code</FieldLabel>
                <Input
                  {...field}
                  id="parcel-code"
                  aria-invalid={fieldState.invalid}
                  placeholder="BLK-D4"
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
            name="type"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="parcel-type">
                  Type
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="parcel-type"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose a type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="arable_field">Field</SelectItem>
                    <SelectItem value="pasture_camp">Grazing camp</SelectItem>
                    <SelectItem value="orchard">Orchard</SelectItem>
                    <SelectItem value="greenhouse">Greenhouse</SelectItem>
                    <SelectItem value="feedlot_pen">Feedlot pen</SelectItem>
                    <SelectItem value="kraal">Kraal</SelectItem>
                    <SelectItem value="barn_shed">Barn or shed</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="areaHectares"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="parcel-areaHectares">
                  Area (ha)
                </FieldLabel>
                <Input
                  {...field}
                  id="parcel-areaHectares"
                  type="number"
                  step="0.1"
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
          name="parentParcelId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="parcel-parentParcelId">
                Part of (optional)
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                name={field.name}
              >
                <SelectTrigger
                  id="parcel-parentParcelId"
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue placeholder="Not part of another field" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    Not part of another field
                  </SelectItem>
                  {existingParcels.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.code})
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
          name="soilOrNotes"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="parcel-soilOrNotes">
                Soil, water and irrigation notes
              </FieldLabel>
              <Input
                {...field}
                id="parcel-soilOrNotes"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Hutton Red Loam, 6-Tower Pivot, pH 6.3"
              />
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />

        <Controller
          name="boundaryGeojson"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="parcel-boundaryGeojson">
                Map boundary (optional)
              </FieldLabel>
              <Textarea
                {...field}
                id="parcel-boundaryGeojson"
                aria-invalid={fieldState.invalid}
                placeholder='{"type":"Polygon","coordinates":[[[29.46,-26.44],[29.47,-26.44]...]]}'
                className="font-mono text-xs min-h-[60px]"
              />
              <p className="text-xs text-muted">
                Paste the boundary from your mapping tool. Leave it empty if you
                do not have one.
              </p>
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Save field"}
        </Button>
      </DialogFooter>
    </form>
  );
}

