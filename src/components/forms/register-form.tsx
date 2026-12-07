"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import {
  Mail,
  Lock,
  User,
  Building2,
  Phone,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { registerInitialFarmAction } from "@/lib/actions";
import {
  RegisterSchema,
  type RegisterFormValues,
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

export function RegisterForm() {
  const form = useForm<RegisterFormValues>({
    resolver: valibotResolver(RegisterSchema),
    defaultValues: {
      name: "",
      farmName: "",
      email: "",
      phone: "",
      password: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    RegisterFormValues
  >(async (_prevState, values) => {
    try {
      const res = await authClient.signUp.email({
        name: values.name,
        email: values.email,
        password: values.password,
        callbackURL: "/dashboard",
      });

      if (res.error) {
        return {
          status: "error",
          message:
            res.error.message ||
            "Could not create the account. Check your details.",
        };
      }

      // Initialize farm organization for the new operator
      try {
        await registerInitialFarmAction(values.farmName, values.phone);
      } catch {
        // Non-fatal, tenant context auto-initializes if missing
      }

      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 1000);

      return {
        status: "success",
        message: "Account created. Opening your farm...",
      };
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : "";
      const msg =
        errMessage === "Failed to fetch"
          ? "Could not reach the sign-in service. Check that the app is running."
          : errMessage ||
            "Could not create the account. Check your details and try again.";
      return {
        status: "error",
        message: msg,
      };
    }
  }, initialFormActionState);

  function onSubmit(values: RegisterFormValues) {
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

      <FieldGroup className="gap-3">
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                htmlFor="reg-name"
                className="flex items-center gap-1.5"
              >
                <User className="h-3.5 w-3.5 text-muted" />
                Your full name
              </FieldLabel>
              <Input
                {...field}
                id="reg-name"
                autoComplete="name"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Willem Grobler"
              />
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />

        <Controller
          name="farmName"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                htmlFor="reg-farmName"
                className="flex items-center gap-1.5"
              >
                <Building2 className="h-3.5 w-3.5 text-muted" />
                Farm name
              </FieldLabel>
              <Input
                {...field}
                id="reg-farmName"
                aria-invalid={fieldState.invalid}
                placeholder="e.g. Drakensberg Pastures"
              />
              {fieldState.invalid && (
                <FieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel
                  htmlFor="reg-email"
                  className="flex items-center gap-1.5"
                >
                  <Mail className="h-3.5 w-3.5 text-muted" />
                  Email address
                </FieldLabel>
                <Input
                  {...field}
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={fieldState.invalid}
                  placeholder="willem@drakensberg.co.za"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="phone"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel
                  htmlFor="reg-phone"
                  className="flex items-center gap-1.5"
                >
                  <Phone className="h-3.5 w-3.5 text-muted" />
                  Phone number
                </FieldLabel>
                <Input
                  {...field}
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  aria-invalid={fieldState.invalid}
                  placeholder="+27 82 555 1234"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                htmlFor="reg-password"
                className="flex items-center gap-1.5"
              >
                <Lock className="h-3.5 w-3.5 text-muted" />
                Password (at least 8 characters)
              </FieldLabel>
              <Input
                {...field}
                id="reg-password"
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

      <Button type="submit" disabled={isPending} className="mt-2 w-full">
        {isPending ? "Creating your account..." : "Create account"}
        <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
