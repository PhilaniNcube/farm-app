import * as React from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { InviteAcceptForm } from "@/components/forms/invite-accept-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function InvitePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <React.Suspense fallback={<InviteFallback />}>
      <InviteContent params={params} />
    </React.Suspense>
  );
}

function InviteFallback() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Farm invitation</CardTitle>
        <CardDescription>Checking this invitation...</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="h-16 w-full animate-pulse bg-line" />
        <div className="h-10 w-full animate-pulse bg-line" />
      </CardContent>
    </Card>
  );
}

async function InviteContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  const inviteId = resolvedParams.id;

  if (!inviteId) {
    notFound();
  }

  // 1. Fetch invitation
  const invites = await db
    .select()
    .from(schema.invitation)
    .where(eq(schema.invitation.id, inviteId));

  const invitation = invites[0];

  // If invitation not found or not pending
  if (!invitation || invitation.status !== "pending") {
    return (
      <Card>
        <CardHeader className="items-center space-y-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center border border-line-strong bg-surface-strong text-ink-strong">
            <AlertCircle className="h-6 w-6" />
          </div>
          <CardTitle className="text-lg">
            This invitation is no longer valid
          </CardTitle>
          <CardDescription>
            The link may already have been used, or the farm cancelled it.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center pt-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/login">Go to sign in</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  // Check expiration date
  const isExpired = new Date(invitation.expiresAt).getTime() < Date.now();
  if (isExpired) {
    return (
      <Card>
        <CardHeader className="items-center space-y-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center border border-line-strong bg-surface-strong text-ink-strong">
            <AlertCircle className="h-6 w-6" />
          </div>
          <CardTitle className="text-lg">
            This invitation has expired
          </CardTitle>
          <CardDescription>
            It expired on {new Date(invitation.expiresAt).toLocaleDateString()}.
            Ask the farm to send you a new one.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center pt-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/login">Go to sign in</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  // 2. Fetch farm property and inviter
  const [farms, inviters] = await Promise.all([
    db
      .select()
      .from(schema.organization)
      .where(eq(schema.organization.id, invitation.organizationId)),
    db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, invitation.inviterId)),
  ]);

  const farm = farms[0];
  const inviter = inviters[0];

  if (!farm) {
    notFound();
  }

  // 3. Check current session
  let currentUser: { id: string; name?: string; email?: string } | null = null;
  try {
    const reqHeaders = await headers();
    const session = await auth.api.getSession({ headers: reqHeaders });
    if (session?.user?.id) {
      currentUser = {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
      };
    }
  } catch {
    // Session retrieval skipped if unauthorized
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Join {farm.name}</CardTitle>
        <CardDescription>
          Accept the invitation to get access to this farm.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <InviteAcceptForm
          invitation={invitation}
          farm={farm}
          inviter={inviter}
          currentUser={currentUser}
        />
      </CardContent>

      <CardFooter className="justify-center border-t border-line pt-4">
        <p className="text-xs text-muted">
          Already have an account?{" "}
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
