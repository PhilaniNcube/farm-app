"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import * as v from "valibot";
import { authClient } from "@/lib/auth-client";
import { type FormActionState, initialFormActionState } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";

const AuthModalSchema = v.object({
  mode: v.picklist(["signup", "signin"]),
  name: v.string(),
  email: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Email address is required."),
    v.email("Please enter a valid email address.")
  ),
  password: v.pipe(
    v.string(),
    v.nonEmpty("Password is required."),
    v.minLength(8, "Password must be at least 8 characters.")
  ),
});

type AuthModalValues = v.InferOutput<typeof AuthModalSchema>;

export function AuthModalForm({ onSuccess }: { onSuccess?: () => void }) {
  const [mode, setMode] = React.useState<"signup" | "signin">("signup");

  const form = useForm<AuthModalValues>({
    resolver: valibotResolver(AuthModalSchema),
    defaultValues: {
      mode: "signup",
      name: "",
      email: "",
      password: "",
    },
  });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    AuthModalValues
  >(async (_prevState, values) => {
    try {
      if (values.mode === "signup") {
        if (!values.name || values.name.trim().length < 2) {
          return {
            status: "error",
            message: "Full name is required for account creation.",
          };
        }
        const res = await authClient.signUp.email({
          name: values.name.trim(),
          email: values.email,
          password: values.password,
        });
        if (res.error) {
          return {
            status: "error",
            message: `Error: ${res.error.message}`,
          };
        }
        setTimeout(() => {
          onSuccess?.();
          window.location.reload();
        }, 900);
        return {
          status: "success",
          message: "Account created.",
        };
      } else {
        const res = await authClient.signIn.email({
          email: values.email,
          password: values.password,
        });
        if (res.error) {
          return {
            status: "error",
            message: `Error: ${res.error.message}`,
          };
        }
        setTimeout(() => {
          onSuccess?.();
          window.location.reload();
        }, 900);
        return {
          status: "success",
          message: "Signed in.",
        };
      }
    } catch (err) {
      return {
        status: "error",
        message: err instanceof Error ? err.message : "Auth request failed",
      };
    }
  }, initialFormActionState);

  function handleModeSwitch(nextMode: "signup" | "signin") {
    setMode(nextMode);
    form.setValue("mode", nextMode);
    form.clearErrors();
  }

  function onSubmit(values: AuthModalValues) {
    if (mode === "signup" && (!values.name || values.name.trim().length < 2)) {
      form.setError("name", {
        type: "manual",
        message: "Full name must be at least 2 characters.",
      });
      return;
    }
    React.startTransition(() => {
      dispatchAction({ ...values, mode });
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b border-neutral-200 pb-3">
        <Button
          type="button"
          size="sm"
          variant={mode === "signup" ? "default" : "outline"}
          onClick={() => handleModeSwitch("signup")}
        >
          Create User Account
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "signin" ? "default" : "outline"}
          onClick={() => handleModeSwitch("signin")}
        >
          Sign In with Email
        </Button>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FieldGroup>
          {mode === "signup" && (
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="auth-name">Full Name</FieldLabel>
                  <Input
                    {...field}
                    id="auth-name"
                    aria-invalid={fieldState.invalid}
                    placeholder="e.g. Annelize Botha (Agronomist)"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          )}

          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="auth-email">Email Address</FieldLabel>
                <Input
                  {...field}
                  id="auth-email"
                  type="email"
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
                <FieldLabel htmlFor="auth-password">
                  Password (min 8 chars)
                </FieldLabel>
                <Input
                  {...field}
                  id="auth-password"
                  type="password"
                  aria-invalid={fieldState.invalid}
                  placeholder="••••••••"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </FieldGroup>

        {state.message && (
          <div className=" bg-neutral-100 border border-neutral-200 p-2.5 text-xs text-neutral-800">
            {state.message}
          </div>
        )}

        <DialogFooter>
          <Button type="submit" disabled={isPending}>
            {isPending
              ? "Processing..."
              : mode === "signup"
              ? "Create account"
              : "Sign In"}
          </Button>
        </DialogFooter>
      </form>
    </div>
  );
}
