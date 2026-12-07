import * as React from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { ResetPasswordForm } from "@/components/forms/reset-password-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  return (
    <React.Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordContent searchParams={searchParams} />
    </React.Suspense>
  );
}

function ResetPasswordFallback() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Choose a new password</CardTitle>
        <CardDescription>Checking your reset link...</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="h-10 w-full animate-pulse bg-line" />
        <div className="h-10 w-full animate-pulse bg-line" />
      </CardContent>
    </Card>
  );
}

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const resolved = await searchParams;
  const token = resolved?.token?.trim();
  const error = resolved?.error?.trim();

  if (error || !token) {
    return (
      <Card>
        <CardHeader className="items-center space-y-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center border border-line-strong bg-surface-strong text-ink-strong">
            <AlertCircle className="h-6 w-6" />
          </div>
          <CardTitle className="text-lg">
            This reset link is invalid or has expired
          </CardTitle>
          <CardDescription>
            Password reset links expire after 1 hour. Request a fresh link to
            choose a new password.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center pt-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/forgot-password">Request a new reset link</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Choose a new password</CardTitle>
        <CardDescription>
          Enter your new password below to regain access to your farm.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <ResetPasswordForm token={token} />
      </CardContent>

      <CardFooter className="justify-center border-t border-line pt-4">
        <p className="text-xs text-muted">
          Back to{" "}
          <Link
            href="/login"
            className="font-semibold text-ink-strong underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
