"use client";

import * as React from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { createLivestockGroupAction } from "@/lib/actions";
import {
  LivestockGroupSchema,
  type LivestockGroupFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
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
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";

export function LivestockGroupForm({
  parcels,
  existingGroups,
  onSuccess,
}: {
  parcels: { id: string; name: string; code: string | null }[];
  existingGroups: { id: string; identifier: string; sex: string }[];
  onSuccess?: () => void;
}) {
  const form = useForm<LivestockGroupFormValues>({
    resolver: valibotResolver(LivestockGroupSchema),
    defaultValues: {
      trackingMode: "individual",
      species: "cattle",
      identifier: "",
      breed: "",
      sex: "female",
      headCount: "1",
      birthDate: "2026-08-01",
      rfidTag: "",
      sireId: "none",
      damId: "none",
      currentParcelId: parcels[0]?.id || "",
    },
  });

  const trackingMode = useWatch({
    control: form.control,
    name: "trackingMode",
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    LivestockGroupFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("trackingMode", values.trackingMode);
      formData.set("species", values.species);
      formData.set("identifier", values.identifier);
      formData.set("breed", values.breed || "");
      formData.set("sex", values.sex);
      formData.set(
        "headCount",
        values.trackingMode === "individual" ? "1" : values.headCount
      );
      formData.set("birthDate", values.birthDate || "");
      formData.set("rfidTag", values.rfidTag || "");
      formData.set("sireId", values.sireId || "none");
      formData.set("damId", values.damId || "none");
      formData.set("currentParcelId", values.currentParcelId);

      await createLivestockGroupAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Animals added.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not add the animals.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: LivestockGroupFormValues) {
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
            name="trackingMode"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lvs-trackingMode">
                  How do you want to track them?
                </FieldLabel>
                <Select
                  value={field.value}
                  name={field.name}
                  onValueChange={(nextMode: "individual" | "cohort_batch") => {
                    field.onChange(nextMode);
                    if (nextMode === "individual") {
                      form.setValue("headCount", "1");
                      form.setValue("sex", "female");
                    } else {
                      form.setValue("headCount", "100");
                      form.setValue("sex", "mixed_flock");
                    }
                  }}
                >
                  <SelectTrigger
                    id="lvs-trackingMode"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose how to track them" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">
                      One by one (breeding animals)
                    </SelectItem>
                    <SelectItem value="cohort_batch">
                      As a group
                    </SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="species"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lvs-species">Species</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="lvs-species"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose a species" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cattle">Cattle</SelectItem>
                    <SelectItem value="sheep">Sheep</SelectItem>
                    <SelectItem value="goat">Goat</SelectItem>
                    <SelectItem value="pig">Pig</SelectItem>
                    <SelectItem value="chicken">Chicken / Poultry</SelectItem>
                    <SelectItem value="rabbit">Rabbit</SelectItem>
                    <SelectItem value="fish">Fish</SelectItem>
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
            name="identifier"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lvs-identifier">
                  {trackingMode === "individual"
                    ? "Ear Tag / Stud Identifier"
                    : "Cohort / Batch Code"}
                </FieldLabel>
                <Input
                  {...field}
                  id="lvs-identifier"
                  aria-invalid={fieldState.invalid}
                  placeholder={
                    trackingMode === "individual"
                      ? "e.g. BR-2026-102 (Maximus)"
                      : "e.g. BONS-FEEDLOT-PEN5"
                  }
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="breed"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lvs-breed">Breed</FieldLabel>
                <Input
                  {...field}
                  id="lvs-breed"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. Stud Brahman / Bonsmara"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Controller
            name="sex"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lvs-sex">
                  Sex
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="lvs-sex"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="castrated_male">
                      Castrated male
                    </SelectItem>
                    <SelectItem value="mixed_flock">Mixed group</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="headCount"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lvs-headCount">Number of animals</FieldLabel>
                <Input
                  {...field}
                  id="lvs-headCount"
                  type="number"
                  min={1}
                  readOnly={trackingMode === "individual"}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="birthDate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lvs-birthDate">
                  Date born or arrived
                </FieldLabel>
                <DatePicker
                  id="lvs-birthDate"
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={fieldState.invalid}
                  clearable
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        {trackingMode === "individual" && (
          <FieldSet className=" border border-neutral-200 bg-neutral-50 p-3 space-y-3">
            <FieldLegend variant="label" className="text-neutral-700 mb-0">
              Parents and ear tag
            </FieldLegend>

            <Controller
              name="rfidTag"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="lvs-rfidTag">
                    Ear tag number
                  </FieldLabel>
                  <Input
                    {...field}
                    id="lvs-rfidTag"
                    aria-invalid={fieldState.invalid}
                    placeholder="982-000412899001"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <Controller
                name="sireId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="lvs-sireId">Father</FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger
                        id="lvs-sireId"
                        aria-invalid={fieldState.invalid}
                        className="text-xs"
                      >
                        <SelectValue placeholder="Choose the father" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          Unknown father
                        </SelectItem>
                        {existingGroups
                          .filter((g) => g.sex === "male")
                          .map((g) => (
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
                name="damId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="lvs-damId">Mother</FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger
                        id="lvs-damId"
                        aria-invalid={fieldState.invalid}
                        className="text-xs"
                      >
                        <SelectValue placeholder="Choose the mother" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          Unknown mother
                        </SelectItem>
                        {existingGroups
                          .filter((g) => g.sex === "female")
                          .map((g) => (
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
            </div>
          </FieldSet>
        )}

        <Controller
          name="currentParcelId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="lvs-currentParcelId">
                Camp
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                name={field.name}
              >
                <SelectTrigger
                  id="lvs-currentParcelId"
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue placeholder="Choose a camp" />
                </SelectTrigger>
                <SelectContent>
                  {parcels.map((p) => (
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
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving Record..." : "Save Livestock Record"}
        </Button>
      </DialogFooter>
    </form>
  );
}

