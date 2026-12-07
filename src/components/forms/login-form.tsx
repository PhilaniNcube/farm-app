"use client";

import * as React from "react";
import Link from "next/link";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Mail, Lock, ArrowRight, AlertCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import {
  LoginSchema,
  type LoginFormValues,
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

export function LoginForm() {
  const form = useForm<LoginFormValues>({
    resolver: valibotResolver(LoginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    LoginFormValues
  >(async (_prevState, values) => {
    try {
      const res = await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      if (res.error) {
        return {
          status: "error",
          message: res.error.message || "Wrong email or password.",
        };
      }

      window.location.href = "/dashboard";
      return {
        status: "success",
        message: "Signed in. Opening your farm...",
      };
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : "";
      const msg =
        errMessage === "Failed to fetch"
          ? "Could not reach the sign-in service. Check that the app is running."
          : errMessage || "Sign in failed. Check your email and password.";
      return {
        status: "error",
        message: msg,
      };
    }
  }, initialFormActionState);

  function onSubmit(values: LoginFormValues) {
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

      <FieldGroup className="gap-3.5">
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                htmlFor="login-email"
                className="flex items-center gap-1.5"
              >
                <Mail className="h-3.5 w-3.5 text-muted" />
                Email address
              </FieldLabel>
              <Input
                {...field}
                id="login-email"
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

        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel
                  htmlFor="login-password"
                  className="flex items-center gap-1.5"
                >
                  <Lock className="h-3.5 w-3.5 text-muted" />
                  Password
                </FieldLabel>
                <Link
                  href="/forgot-password"
                  className="text-xs text-muted underline underline-offset-4 transition-colors hover:text-ink-strong"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                {...field}
                id="login-password"
                type="password"
                autoComplete="current-password"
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

      <Button type="submit" disabled={isPending} className="mt-2 w-full">
        {isPending ? "Signing in..." : "Sign in"}
        <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
