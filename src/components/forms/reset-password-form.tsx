"use client";

import * as React from "react";
import Link from "next/link";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Lock, ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import {
  ResetPasswordSchema,
  type ResetPasswordFormValues,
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

export function ResetPasswordForm({ token }: { token: string }) {
  const form = useForm<ResetPasswordFormValues>({
    resolver: valibotResolver(ResetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    ResetPasswordFormValues
  >(async (_prevState, values) => {
    try {
      const res = await authClient.resetPassword({
        newPassword: values.password,
        token,
      });

      if (res.error) {
        return {
          status: "error",
          message:
            res.error.message ||
            "Could not reset your password. The link may have expired.",
        };
      }

      setTimeout(() => {
        window.location.href = "/login";
      }, 1500);

      return {
        status: "success",
        message: "Password updated. Taking you to sign in...",
      };
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : "";
      const msg =
        errMessage === "Failed to fetch"
          ? "Could not reach the password reset service. Check that the app is running."
          : errMessage ||
            "Could not reset your password. The link may have expired.";
      return {
        status: "error",
        message: msg,
      };
    }
  }, initialFormActionState);

  function onSubmit(values: ResetPasswordFormValues) {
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
        <div className="space-y-2 border border-line-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{state.message}</span>
          </div>
          <div>
            <Link
              href="/login"
              className="font-semibold text-ink-strong underline underline-offset-4"
            >
              Sign in now
            </Link>
          </div>
        </div>
      )}

      <FieldGroup className="gap-3.5">
        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                htmlFor="reset-password"
                className="flex items-center gap-1.5"
              >
                <Lock className="h-3.5 w-3.5 text-muted" />
                New password (at least 8 characters)
              </FieldLabel>
              <Input
                {...field}
                id="reset-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={fieldState.invalid}
                placeholder="••••••••••••"
              />
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />

        <Controller
          name="confirmPassword"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                htmlFor="reset-confirm-password"
                className="flex items-center gap-1.5"
              >
                <Lock className="h-3.5 w-3.5 text-muted" />
                Confirm new password
              </FieldLabel>
              <Input
                {...field}
                id="reset-confirm-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={fieldState.invalid}
                placeholder="••••••••••••"
              />
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />
      </FieldGroup>

      <Button
        type="submit"
        disabled={isPending || state.status === "success"}
        className="mt-2 w-full"
      >
        {isPending ? "Updating password..." : "Update password"}
        <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
