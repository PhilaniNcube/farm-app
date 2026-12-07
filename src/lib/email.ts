import * as React from "react";
import { Resend } from "resend";
import { render } from "@react-email/components";
import { FarmInvitationEmail } from "@/emails/farm-invitation";
import { ResetPasswordEmail } from "@/emails/reset-password";
import { NewAccountEmail } from "@/emails/new-account";

const DEFAULT_FROM_EMAIL = "AgriPulse <onboarding@resend.dev>";

let resendClient: Resend | null = null;
let resendClientApiKey: string | null = null;

function getResendApiKey(): string | undefined {
  const key = process.env.RESEND_API_KEY?.trim();
  return key || undefined;
}

export const isResendConfigured = Boolean(getResendApiKey());

function getResendClient(): Resend | null {
  const apiKey = getResendApiKey();
  if (!apiKey) return null;

  if (!resendClient || resendClientApiKey !== apiKey) {
    resendClient = new Resend(apiKey);
    resendClientApiKey = apiKey;
  }

  return resendClient;
}

export function getAppUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function getFromAddress(): string {
  return process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;
}

export function getReplyToAddress(): string | undefined {
  const replyTo = process.env.RESEND_REPLY_TO?.trim();
  return replyTo || undefined;
}

export type SendEmailResult =
  | { ok: true; id: string; provider: "resend" }
  | { ok: true; id: null; provider: "console-fallback" }
  | { ok: false; error: string; provider: "resend" };

export interface SendEmailParams {
  to: string | string[];
  subject: string;
  react: React.ReactElement;
  replyTo?: string | string[];
}

export async function sendEmail({
  to,
  subject,
  react,
  replyTo,
}: SendEmailParams): Promise<SendEmailResult> {
  const [html, text] = await Promise.all([
    render(react),
    render(react, { plainText: true }),
  ]);

  const resend = getResendClient();
  if (!resend) {
    console.info(
      [
        "[email:console-fallback] RESEND_API_KEY is not set; email not dispatched.",
        `To: ${Array.isArray(to) ? to.join(", ") : to}`,
        `From: ${getFromAddress()}`,
        `Subject: ${subject}`,
        "--- Plain Text ---",
        text,
        "------------------",
      ].join("\n")
    );
    return {
      ok: true,
      id: null,
      provider: "console-fallback",
    };
  }

  const resolvedReplyTo = replyTo ?? getReplyToAddress();

  try {
    const { data, error } = await resend.emails.send({
      from: getFromAddress(),
      to,
      subject,
      html,
      text,
      ...(resolvedReplyTo ? { replyTo: resolvedReplyTo } : {}),
    });

    if (error || !data?.id) {
      const message = error?.message || "Failed to send email.";
      console.error("[email:resend] Error sending email:", message);
      return {
        ok: false,
        error: message,
        provider: "resend",
      };
    }

    return {
      ok: true,
      id: data.id,
      provider: "resend",
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to send email.";
    console.error("[email:resend] Unexpected error sending email:", err);
    return {
      ok: false,
      error: message,
      provider: "resend",
    };
  }
}

export interface SendFarmInvitationEmailParams {
  to: string;
  farmName: string;
  inviterName: string;
  inviterEmail?: string | null;
  roleLabel: string;
  inviteUrl: string;
  expiresAt?: string;
}

export async function sendFarmInvitationEmail({
  to,
  farmName,
  inviterName,
  inviterEmail,
  roleLabel,
  inviteUrl,
  expiresAt,
}: SendFarmInvitationEmailParams): Promise<SendEmailResult> {
  const appUrl = getAppUrl();
  return sendEmail({
    to,
    subject: `You are invited to join ${farmName} on AgriPulse`,
    react: React.createElement(FarmInvitationEmail, {
      farmName,
      inviterName,
      inviterEmail,
      roleLabel,
      inviteUrl,
      expiresAt,
      appUrl,
    }),
  });
}

export interface SendResetPasswordEmailParams {
  to: string;
  name?: string | null;
  resetUrl: string;
  expiresInMinutes?: number;
}

export async function sendResetPasswordEmail({
  to,
  name,
  resetUrl,
  expiresInMinutes = 60,
}: SendResetPasswordEmailParams): Promise<SendEmailResult> {
  const appUrl = getAppUrl();
  return sendEmail({
    to,
    subject: "Reset your AgriPulse password",
    react: React.createElement(ResetPasswordEmail, {
      name,
      resetUrl,
      expiresInMinutes,
      appUrl,
    }),
  });
}

export interface SendNewAccountEmailParams {
  to: string;
  name?: string | null;
  verificationUrl?: string;
}

export async function sendNewAccountEmail({
  to,
  name,
  verificationUrl,
}: SendNewAccountEmailParams): Promise<SendEmailResult> {
  const appUrl = getAppUrl();
  return sendEmail({
    to,
    subject: verificationUrl
      ? "Welcome to AgriPulse — verify your email"
      : "Welcome to AgriPulse",
    react: React.createElement(NewAccountEmail, {
      name,
      email: to,
      verificationUrl,
      dashboardUrl: `${appUrl}/dashboard`,
      appUrl,
    }),
  });
}
