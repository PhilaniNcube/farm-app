"use client";

import * as React from "react";
import { useActionState } from "react";
import { Mail, Check, Copy, AlertCircle, CheckCircle2, Send } from "lucide-react";
import { inviteSystemUserAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface InviteState {
  status: "idle" | "success" | "error";
  message?: string;
  inviteId?: string;
  emailSent?: boolean;
  emailProvider?: "resend" | "console-fallback";
  emailWarning?: string;
}

const initialInviteState: InviteState = {
  status: "idle",
};

export function InviteUserForm({ onSuccess }: { onSuccess?: () => void }) {
  const [role, setRole] = React.useState<string>("agronomist");
  const [copied, setCopied] = React.useState(false);

  const [state, dispatchAction, isPending] = useActionState<
    InviteState,
    FormData
  >(async (_prevState, formData) => {
    try {
      formData.set("role", role);
      const res = await inviteSystemUserAction(formData);
      if (res.status === "error") {
        return { status: "error", message: res.message };
      }
      return {
        status: "success",
        message: res.message,
        inviteId: res.inviteId,
        emailSent: res.emailSent,
        emailProvider: res.emailProvider,
        emailWarning: res.emailWarning,
      };
    } catch (err: unknown) {
      return {
        status: "error",
        message: err instanceof Error ? err.message : "Could not create the invitation.",
      };
    }
  }, initialInviteState);

  const inviteUrl =
    typeof window !== "undefined" && state.inviteId
      ? `${window.location.origin}/invite/${state.inviteId}`
      : "";

  function copyToClipboard() {
    if (!inviteUrl) return;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <form action={dispatchAction} className="space-y-4 pt-1">
      {state.status === "error" && (
        <div className="flex items-start gap-2.5 border border-ink-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      {state.status === "success" && (
        <div className="space-y-3 border border-line-strong bg-surface p-3.5 text-xs text-ink-strong">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="h-4 w-4" />
            {state.emailSent
              ? "Invitation created and emailed"
              : "Invitation created"}
          </p>
          <p className="leading-relaxed text-ink">
            {state.emailSent
              ? `${state.message} You can also share this link directly by WhatsApp or SMS.`
              : state.emailProvider === "console-fallback"
              ? "Email sending is not configured yet (RESEND_API_KEY is unset), so the email was logged to the server console. Share this link directly with them:"
              : "Share this link with them by email, WhatsApp or SMS."}
          </p>
          {state.emailWarning && (
            <div className="flex items-start gap-2 border border-ink-strong bg-paper p-2.5 text-xs text-ink-strong">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                The invitation was saved, but the email could not be delivered:{" "}
                {state.emailWarning}
              </span>
            </div>
          )}

          <div className="flex items-center gap-1.5 border border-control bg-paper p-1.5">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              aria-label="Invitation link"
              className="min-w-0 flex-1 truncate bg-transparent px-2 py-1 text-xs text-ink-strong"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={copyToClipboard}
              className="h-7 text-xs"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy link
                </>
              )}
            </Button>
          </div>

          <div className="flex justify-end pt-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onSuccess?.()}
              className="text-xs"
            >
              Done
            </Button>
          </div>
        </div>
      )}

      {state.status !== "success" && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute inset-bs-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                id="email"
                name="email"
                type="email"
                required
                placeholder="colleague@example.co.za"
                className="ps-9 text-xs"
              />
            </div>
            <p className="text-xs text-muted">
              They will use this email to sign in to this farm.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role">Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="role" className="text-xs">
                <SelectValue placeholder="Choose a role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="agronomist">
                  <span className="flex flex-col py-0.5 text-start">
                    <span className="text-xs font-semibold text-ink-strong">
                      Agronomist
                    </span>
                    <span className="text-xs text-muted">
                      Soil tests, field checks, planting and sprays
                    </span>
                  </span>
                </SelectItem>
                <SelectItem value="manager">
                  <span className="flex flex-col py-0.5 text-start">
                    <span className="text-xs font-semibold text-ink-strong">
                      Farm manager
                    </span>
                    <span className="text-xs text-muted">
                      Livestock, field work, stock and deliveries
                    </span>
                  </span>
                </SelectItem>
                <SelectItem value="admin">
                  <span className="flex flex-col py-0.5 text-start">
                    <span className="text-xs font-semibold text-ink-strong">
                      Administrator
                    </span>
                    <span className="text-xs text-muted">
                      Full access to the farm, the team and all records
                    </span>
                  </span>
                </SelectItem>
                <SelectItem value="member">
                  <span className="flex flex-col py-0.5 text-start">
                    <span className="text-xs font-semibold text-ink-strong">
                      Member
                    </span>
                    <span className="text-xs text-muted">
                      Can view records and add entries
                    </span>
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <p className="border border-line bg-surface p-2.5 text-xs leading-relaxed text-ink">
            If they do not have an AgriPulse account yet, they will set a
            password from the link and join this farm. They will not be asked
            to create a farm of their own.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="submit" disabled={isPending} size="sm">
              <Send className="h-3.5 w-3.5" />
              {isPending ? "Creating..." : "Create invitation"}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
