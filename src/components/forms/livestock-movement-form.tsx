"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { logLivestockMovementAction } from "@/lib/actions";
import {
  LivestockMovementSchema,
  type LivestockMovementFormValues,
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

export function LivestockMovementForm({
  groups,
  parcels,
  defaultLivestockGroupId,
  onSuccess,
}: {
  groups: { id: string; identifier: string; currentHeadCount: number }[];
  parcels: { id: string; name: string; code: string | null }[];
  defaultLivestockGroupId?: string;
  onSuccess?: () => void;
}) {
  const form = useForm<LivestockMovementFormValues>({
    resolver: valibotResolver(LivestockMovementSchema),
    defaultValues: {
      livestockGroupId: defaultLivestockGroupId || groups[0]?.id || "",
      toParcelId: parcels[0]?.id || "",
      movementReason: "Rotational grazing transfer",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    LivestockMovementFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("livestockGroupId", values.livestockGroupId);
      formData.set("toParcelId", values.toParcelId);
      formData.set("movementReason", values.movementReason);

      await logLivestockMovementAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Move recorded.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not record the move.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: LivestockMovementFormValues) {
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
              <FieldLabel htmlFor="mov-livestockGroupId">
                Animal or group
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                name={field.name}
              >
                <SelectTrigger
                  id="mov-livestockGroupId"
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue placeholder="Choose an animal or group" />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.identifier} ({g.currentHeadCount} head)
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
          name="toParcelId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="mov-toParcelId">
                Move to
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                name={field.name}
              >
                <SelectTrigger
                  id="mov-toParcelId"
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

        <Controller
          name="movementReason"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="mov-movementReason">
                Reason for the move
              </FieldLabel>
              <Input
                {...field}
                id="mov-movementReason"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Resting the grazing, weaning"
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
          {isPending ? "Transferring..." : "Confirm Camp Transfer"}
        </Button>
      </DialogFooter>
    </form>
  );
}

