"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Trash2 } from "lucide-react";
import { updateLandParcelAction, deleteLandParcelAction } from "@/lib/actions";
import {
  EditLandParcelSchema,
  type EditLandParcelFormValues,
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

export interface LandParcelEditData {
  id: string;
  name: string;
  code: string | null;
  type: string;
  areaHectares: number;
  parentParcelId?: string | null;
  boundaryGeojson?: string | null;
  metadata?: string | null;
}

export function EditLandParcelForm({
  parcel,
  existingParcels,
  onSuccess,
}: {
  parcel: LandParcelEditData;
  existingParcels: { id: string; name: string; code: string | null }[];
  onSuccess?: () => void;
}) {
  const initialNotes = React.useMemo(() => {
    try {
      const meta = JSON.parse(parcel.metadata || "{}");
      return meta.notes || "";
    } catch {
      return "";
    }
  }, [parcel.metadata]);

  const form = useForm<EditLandParcelFormValues>({
    resolver: valibotResolver(EditLandParcelSchema),
    defaultValues: {
      parcelId: parcel.id,
      name: parcel.name,
      code: parcel.code || "",
      type: (parcel.type as any) || "arable_field",
      areaHectares: parcel.areaHectares.toString(),
      parentParcelId: parcel.parentParcelId || "none",
      soilOrNotes: initialNotes,
      boundaryGeojson: parcel.boundaryGeojson || "",
    },
  });

  const [deletePending, startDeleteTransition] = React.useTransition();

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    EditLandParcelFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("parcelId", values.parcelId);
      formData.set("name", values.name);
      formData.set("code", values.code);
      formData.set("type", values.type);
      formData.set("areaHectares", values.areaHectares);
      formData.set("parentParcelId", values.parentParcelId);
      formData.set("soilOrNotes", values.soilOrNotes || "");
      formData.set("boundaryGeojson", values.boundaryGeojson || "");

      await updateLandParcelAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Field updated.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not update the field.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: EditLandParcelFormValues) {
    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  function handleDelete() {
    if (
      confirm(
        `Are you sure you want to delete land parcel "${parcel.name}"? This action cannot be undone.`
      )
    ) {
      startDeleteTransition(async () => {
        const formData = new FormData();
        formData.set("parcelId", parcel.id);
        await deleteLandParcelAction(formData);
        onSuccess?.();
      });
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
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="edit-parcel-name">
                    Field or camp name
                  </FieldLabel>
                  <Input
                    {...field}
                    id="edit-parcel-name"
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
                <FieldLabel htmlFor="edit-parcel-code">Code</FieldLabel>
                <Input
                  {...field}
                  id="edit-parcel-code"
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
                <FieldLabel htmlFor="edit-parcel-type">
                  Type
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="edit-parcel-type"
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
                <FieldLabel htmlFor="edit-parcel-areaHectares">
                  Area (ha)
                </FieldLabel>
                <Input
                  {...field}
                  id="edit-parcel-areaHectares"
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
              <FieldLabel htmlFor="edit-parcel-parentParcelId">
                Part of
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                name={field.name}
              >
                <SelectTrigger
                  id="edit-parcel-parentParcelId"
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
              <FieldLabel htmlFor="edit-parcel-soilOrNotes">
                Soil, water and irrigation notes
              </FieldLabel>
              <Input
                {...field}
                id="edit-parcel-soilOrNotes"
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
              <FieldLabel htmlFor="edit-parcel-boundaryGeojson">
                Map boundary (optional)
              </FieldLabel>
              <Textarea
                {...field}
                id="edit-parcel-boundaryGeojson"
                aria-invalid={fieldState.invalid}
                placeholder='{"type":"Polygon","coordinates":[[[29.46,-26.44],[29.47,-26.44]...]]}'
                className="font-mono text-xs min-h-[60px]"
              />
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />
      </FieldGroup>

      <DialogFooter className="flex flex-row items-center justify-between gap-2 sm:justify-between">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={deletePending || isPending}
          onClick={handleDelete}
          className="text-neutral-600 hover:text-neutral-700 hover:bg-neutral-50 border-neutral-200"
        >
          <Trash2 className="h-3.5 w-3.5 mr-1" />
          {deletePending ? "Deleting..." : "Delete Parcel"}
        </Button>

        <Button type="submit" disabled={isPending || deletePending}>
          {isPending ? "Saving..." : "Save Changes"}
        </Button>
      </DialogFooter>
    </form>
  );
}

