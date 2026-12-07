import Link from "next/link";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ForgotPasswordPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Reset password</CardTitle>
        <CardDescription>
          Enter your email address and we will send you a link to choose a new
          password.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <ForgotPasswordForm />
      </CardContent>

      <CardFooter className="justify-center border-t border-line pt-4">
        <p className="text-xs text-muted">
          Remembered your password?{" "}
          <Link
            href="/login"
            className="font-semibold text-ink-strong underline underline-offset-4"
          >
            Back to sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
