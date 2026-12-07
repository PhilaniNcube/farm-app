"use client";

import * as React from "react";
import { Copy, Check, Mail, Trash2 } from "lucide-react";
import {
  cancelInvitationAction,
  resendInvitationEmailAction,
} from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { plainLabel, roleLabels } from "@/lib/labels";

export interface PendingInviteItem {
  id: string;
  email: string;
  role: string;
  status: "pending" | "accepted" | "rejected" | "canceled";
  expiresAt: string;
  createdAt: string;
  inviter?: {
    name?: string;
    email?: string;
  } | null;
}

export function PendingInvitationsList({
  invitations,
}: {
  invitations: PendingInviteItem[];
}) {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [cancelingId, setCancelingId] = React.useState<string | null>(null);
  const [resendingId, setResendingId] = React.useState<string | null>(null);
  const [resendFeedback, setResendFeedback] = React.useState<
    Record<string, { status: "success" | "error"; label: string }>
  >({});
  const [isPending, startTransition] = React.useTransition();

  const pendingInvites = invitations.filter((inv) => inv.status === "pending");

  if (pendingInvites.length === 0) {
    return null;
  }

  function copyInviteUrl(id: string) {
    const url = `${window.location.origin}/invite/${id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function handleCancel(id: string) {
    if (!confirm("Cancel this invitation?")) return;
    setCancelingId(id);
    startTransition(async () => {
      try {
        await cancelInvitationAction(id);
      } finally {
        setCancelingId(null);
      }
    });
  }

  function handleResend(id: string) {
    setResendingId(id);
    startTransition(async () => {
      try {
        const res = await resendInvitationEmailAction(id);
        if (res.status === "error") {
          setResendFeedback((prev) => ({
            ...prev,
            [id]: { status: "error", label: res.message },
          }));
        } else {
          setResendFeedback((prev) => ({
            ...prev,
            [id]: {
              status: "success",
              label:
                res.emailProvider === "console-fallback"
                  ? "Logged locally"
                  : "Email sent",
            },
          }));
        }
      } catch (err: unknown) {
        setResendFeedback((prev) => ({
          ...prev,
          [id]: {
            status: "error",
            label:
              err instanceof Error ? err.message : "Could not resend email.",
          },
        }));
      } finally {
        setResendingId(null);
      }
    });
  }

  return (
    <div className="space-y-3 border border-line-strong bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold text-ink-strong">
          Invitations waiting ({pendingInvites.length})
        </h3>
        <p className="text-xs text-muted">
          These people have been invited but have not joined yet
        </p>
      </div>

      <ul className="divide-y divide-line border border-line bg-paper">
        {pendingInvites.map((inv) => {
          const isCopied = copiedId === inv.id;
          const isCanceling = cancelingId === inv.id && isPending;
          const isResending = resendingId === inv.id && isPending;
          const feedback = resendFeedback[inv.id];
          const formattedDate = new Date(inv.createdAt).toLocaleDateString(
            undefined,
            { month: "short", day: "numeric", year: "numeric" }
          );

          return (
            <li
              key={inv.id}
              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <p className="truncate text-sm font-medium text-ink-strong">
                  {inv.email}
                </p>
                <p className="text-xs text-muted">
                  {plainLabel(roleLabels, inv.role)} · Invited {formattedDate}
                  {inv.inviter?.name ? ` by ${inv.inviter.name}` : ""}
                </p>
                {feedback?.status === "error" && (
                  <p className="text-xs text-ink-strong">{feedback.label}</p>
                )}
              </div>

              <div className="flex flex-wrap shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isResending || isCanceling}
                  onClick={() => handleResend(inv.id)}
                  className="h-7 text-xs"
                >
                  {feedback?.status === "success" ? (
                    <>
                      <Check className="h-3 w-3" />
                      {feedback.label}
                    </>
                  ) : (
                    <>
                      <Mail className="h-3 w-3" />
                      {isResending ? "Sending..." : "Resend email"}
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => copyInviteUrl(inv.id)}
                  className="h-7 text-xs"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3 w-3" />
                      Link copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy link
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isCanceling}
                  onClick={() => handleCancel(inv.id)}
                  className="h-7 text-xs"
                >
                  <Trash2 className="h-3 w-3" />
                  Cancel
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
