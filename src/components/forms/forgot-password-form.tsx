"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Mail, ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import {
  ForgotPasswordSchema,
  type ForgotPasswordFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";

export function ForgotPasswordForm() {
  const form = useForm<ForgotPasswordFormValues>({
    resolver: valibotResolver(ForgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    ForgotPasswordFormValues
  >(async (_prevState, values) => {
    try {
      const res = await authClient.requestPasswordReset({
        email: values.email,
        redirectTo: "/reset-password",
      });

      if (res.error) {
        return {
          status: "error",
          message:
            res.error.message ||
            "Could not send the password reset email. Please try again.",
        };
      }

      return {
        status: "success",
        message:
          "If an account exists for that email, we've sent a password reset link.",
      };
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : "";
      const msg =
        errMessage === "Failed to fetch"
          ? "Could not reach the password reset service. Check that the app is running."
          : errMessage ||
            "Could not send the password reset email. Please try again.";
      return {
        status: "error",
        message: msg,
      };
    }
  }, initialFormActionState);

  function onSubmit(values: ForgotPasswordFormValues) {
    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {state.status === "error" && state.message && (
        <div className="flex items-start gap-2 border border-ink-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      {state.status === "success" && state.message && (
        <div className="flex items-start gap-2 border border-line-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      <FieldGroup className="gap-3.5">
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                htmlFor="forgot-email"
                className="flex items-center gap-1.5"
              >
                <Mail className="h-3.5 w-3.5 text-muted" />
                Email address
              </FieldLabel>
              <Input
                {...field}
                id="forgot-email"
                type="email"
                autoComplete="email"
                aria-invalid={fieldState.invalid}
                placeholder="you@farm.co.za"
              />
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />
      </FieldGroup>

      <Button type="submit" disabled={isPending} className="mt-2 w-full">
        {isPending ? "Sending reset link..." : "Send reset link"}
        <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
