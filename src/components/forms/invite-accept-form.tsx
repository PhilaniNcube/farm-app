"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Building2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  LogIn,
  UserPlus,
  Coins,
  Globe,
  Lock,
  User,
  Mail,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { acceptInvitationAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { plainLabel, roleLabels } from "@/lib/labels";

interface InviteAcceptFormProps {
  invitation: {
    id: string;
    email: string;
    role: string;
  };
  farm: {
    id: string;
    name: string;
    currency: string;
    timezone: string;
    legalEntityName?: string | null;
  };
  inviter?: {
    name?: string | null;
    email?: string | null;
  } | null;
  currentUser?: {
    id: string;
    name?: string | null;
    email?: string | null;
  } | null;
}

export function InviteAcceptForm({
  invitation,
  farm,
  inviter,
  currentUser,
}: InviteAcceptFormProps) {
  const router = useRouter();

  // Registration state
  const [registerName, setRegisterName] = React.useState("");
  const [registerPassword, setRegisterPassword] = React.useState("");

  // Login state
  const [loginEmail, setLoginEmail] = React.useState(invitation.email);
  const [loginPassword, setLoginPassword] = React.useState("");

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const role = plainLabel(roleLabels, invitation.role).toLowerCase();

  async function handleAcceptLoggedIn() {
    setError(null);
    setLoading(true);
    try {
      const res = await acceptInvitationAction(invitation.id);
      if (res.status === "error") {
        setError(res.message);
        setLoading(false);
        return;
      }
      setSuccess("Invitation accepted. Opening the farm...");
      setTimeout(() => {
        window.location.href = `/dashboard/${farm.id}`;
      }, 800);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not accept the invitation.");
      setLoading(false);
    }
  }

  async function handleRegisterAndAccept(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!registerName.trim() || registerName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!registerPassword || registerPassword.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const signUpRes = await authClient.signUp.email({
        name: registerName.trim(),
        email: invitation.email,
        password: registerPassword,
        callbackURL: `/dashboard/${farm.id}`,
      });

      if (signUpRes.error) {
        setError(signUpRes.error.message || "Could not create the account.");
        setLoading(false);
        return;
      }

      // Automatically accept the invite with the newly created account
      const acceptRes = await acceptInvitationAction(invitation.id);
      if (acceptRes.status === "error") {
        setError(acceptRes.message);
        setLoading(false);
        return;
      }

      setSuccess("Account created and farm joined. Opening the farm...");
      setTimeout(() => {
        window.location.href = `/dashboard/${farm.id}`;
      }, 800);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not create the account and join."
      );
      setLoading(false);
    }
  }

  async function handleSignInAndAccept(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!loginEmail.trim() || !loginPassword) {
      setError("Please enter both your email and password.");
      return;
    }

    setLoading(true);
    try {
      const signInRes = await authClient.signIn.email({
        email: loginEmail.trim(),
        password: loginPassword,
      });

      if (signInRes.error) {
        setError(signInRes.error.message || "Wrong email or password.");
        setLoading(false);
        return;
      }

      const acceptRes = await acceptInvitationAction(invitation.id);
      if (acceptRes.status === "error") {
        setError(acceptRes.message);
        setLoading(false);
        return;
      }

      setSuccess("Signed in and farm joined. Opening the farm...");
      setTimeout(() => {
        window.location.href = `/dashboard/${farm.id}`;
      }, 800);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not sign in and join.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2 border border-line-strong bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 shrink-0 text-ink-strong" />
            <span className="text-base font-bold tracking-tight text-ink-strong">
              {farm.name}
            </span>
          </div>
          <Badge variant="outline">
            <ShieldCheck className="me-1 h-3 w-3" />
            {role}
          </Badge>
        </div>

        <p className="text-xs leading-relaxed text-ink">
          {inviter?.name ? (
            <>
              <strong>{inviter.name}</strong> invited you to join{" "}
              <strong>{farm.name}</strong> as a <strong>{role}</strong>.
            </>
          ) : (
            <>
              You have been invited to join <strong>{farm.name}</strong> as a{" "}
              <strong>{role}</strong>.
            </>
          )}
        </p>

        <p className="flex flex-wrap items-center gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Coins className="h-3 w-3" />
            {farm.currency}
          </span>
          <span className="inline-flex items-center gap-1">
            <Globe className="h-3 w-3" />
            {farm.timezone}
          </span>
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 border border-ink-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 border border-line-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {currentUser ? (
        <div className="space-y-3 border border-line-strong bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted">Signed in as</span>
            <span className="text-xs font-semibold text-ink-strong">
              {currentUser.name || "You"}
            </span>
          </div>
          <p className="truncate border border-line bg-paper p-2 text-xs text-muted">
            {currentUser.email}
          </p>

          <Button
            type="button"
            disabled={loading}
            onClick={handleAcceptLoggedIn}
            className="w-full"
          >
            <ShieldCheck className="h-4 w-4" />
            {loading ? "Joining..." : `Accept and join ${farm.name}`}
          </Button>

          <p className="text-center text-xs text-muted">
            {farm.name} will be added to the farms you can switch between.
          </p>
        </div>
      ) : (
        <Tabs defaultValue="register" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="register">
              <UserPlus className="me-1 h-3.5 w-3.5" />
              New account
            </TabsTrigger>
            <TabsTrigger value="login">
              <LogIn className="me-1 h-3.5 w-3.5" />
              Sign in
            </TabsTrigger>
          </TabsList>

          <TabsContent value="register">
            <form onSubmit={handleRegisterAndAccept} className="space-y-3">
              <div className="space-y-1">
                <Label>Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute inset-bs-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    type="email"
                    value={invitation.email}
                    disabled
                    className="ps-8 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Your full name</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute inset-bs-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    type="text"
                    required
                    placeholder="e.g. Thandiwe Khumalo"
                    value={registerName}
                    onChange={(e) => setRegisterName(e.target.value)}
                    className="ps-8 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Choose a password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute inset-bs-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    type="password"
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    className="ps-8 text-xs"
                  />
                </div>
              </div>

              <Button type="submit" disabled={loading} className="mt-2 w-full">
                <ArrowRight className="h-3.5 w-3.5" />
                {loading ? "Joining..." : "Create account and join"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="login">
            <form onSubmit={handleSignInAndAccept} className="space-y-3">
              <div className="space-y-1">
                <Label>Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute inset-bs-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="ps-8 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute inset-bs-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="ps-8 text-xs"
                  />
                </div>
              </div>

              <Button type="submit" disabled={loading} className="mt-2 w-full">
                <LogIn className="h-3.5 w-3.5" />
                {loading ? "Signing in..." : "Sign in and join"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
