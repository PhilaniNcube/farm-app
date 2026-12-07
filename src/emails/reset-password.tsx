import * as React from "react";
import { Button, Hr, Link, Section, Text } from "@react-email/components";
import { EmailLayout, emailStyles } from "./components/email-layout";

export interface ResetPasswordEmailProps {
  name?: string | null;
  resetUrl: string;
  expiresInMinutes?: number;
  appUrl?: string;
}

export function ResetPasswordEmail({
  name,
  resetUrl,
  expiresInMinutes = 60,
  appUrl,
}: ResetPasswordEmailProps) {
  const greetingName = name?.trim() || "there";

  return (
    <EmailLayout
      eyebrow="Account security"
      heading="Reset your AgriPulse password"
      preview="Use this link to choose a new password for your AgriPulse account."
      appUrl={appUrl}
      footerNote="If you did not request a password reset, no action is needed and your password remains unchanged."
    >
      <Text style={emailStyles.paragraph}>Hi {greetingName},</Text>

      <Text style={emailStyles.paragraph}>
        We received a request to reset the password for your AgriPulse account.
        Use the button below to choose a new password.
      </Text>

      <Section style={emailStyles.buttonSection}>
        <Button href={resetUrl} style={emailStyles.button}>
          Reset password
        </Button>
      </Section>

      <Section style={emailStyles.calloutBox}>
        <Text style={emailStyles.detailLabel}>Link validity</Text>
        <Text style={emailStyles.detailValueLast}>
          Expires in {expiresInMinutes} minutes
        </Text>
      </Section>

      <Text style={emailStyles.paragraph}>
        If you did not ask to reset your password, you can safely ignore this
        email. Your current password will continue to work.
      </Text>

      <Hr style={emailStyles.divider} />

      <Text style={emailStyles.mutedNote}>
        If the button above does not work, copy and paste this link into your
        browser:
      </Text>
      <Text style={emailStyles.fallbackUrl}>
        <Link href={resetUrl} style={emailStyles.footerLink}>
          {resetUrl}
        </Link>
      </Text>
    </EmailLayout>
  );
}

ResetPasswordEmail.PreviewProps = {
  name: "Thandiwe Khumalo",
  resetUrl: "http://localhost:3000/api/auth/reset-password/tok_preview_abc123?callbackURL=%2Freset-password",
  expiresInMinutes: 60,
  appUrl: "http://localhost:3000",
} satisfies ResetPasswordEmailProps;

export default ResetPasswordEmail;
