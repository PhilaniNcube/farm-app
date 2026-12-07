import * as React from "react";
import { Button, Hr, Link, Section, Text } from "@react-email/components";
import { EmailLayout, emailStyles } from "./components/email-layout";

export interface NewAccountEmailProps {
  name?: string | null;
  email: string;
  verificationUrl?: string;
  dashboardUrl?: string;
  appUrl?: string;
}

export function NewAccountEmail({
  name,
  email,
  verificationUrl,
  dashboardUrl = "http://localhost:3000/dashboard",
  appUrl,
}: NewAccountEmailProps) {
  const greetingName = name?.trim() || "there";
  const ctaUrl = verificationUrl || dashboardUrl;
  const ctaLabel = verificationUrl ? "Verify email address" : "Open AgriPulse";

  return (
    <EmailLayout
      eyebrow="New account"
      heading="Welcome to AgriPulse"
      preview={
        verificationUrl
          ? "Verify your email address and finish setting up your AgriPulse farm workspace."
          : "Your AgriPulse account is ready. Open your farm workspace."
      }
      appUrl={appUrl}
      footerNote="If you did not create an AgriPulse account, please ignore this message."
    >
      <Text style={emailStyles.paragraph}>Hi {greetingName},</Text>

      <Text style={emailStyles.paragraph}>
        Your AgriPulse account is set up and ready for tracking fields, crops,
        livestock, stock, and farm finances in one place.
      </Text>

      <Section style={emailStyles.calloutBox}>
        <Text style={emailStyles.detailLabel}>Sign-in email</Text>
        <Text style={emailStyles.detailValueLast}>{email}</Text>
      </Section>

      <Section style={emailStyles.buttonSection}>
        <Button href={ctaUrl} style={emailStyles.button}>
          {ctaLabel}
        </Button>
      </Section>

      {verificationUrl ? (
        <>
          <Text style={emailStyles.paragraph}>
            Please verify your email address so we know we can reach you for
            password resets and team invitations.
          </Text>

          <Hr style={emailStyles.divider} />

          <Text style={emailStyles.mutedNote}>
            If the button above does not work, copy and paste this link into
            your browser:
          </Text>
          <Text style={emailStyles.fallbackUrl}>
            <Link href={verificationUrl} style={emailStyles.footerLink}>
              {verificationUrl}
            </Link>
          </Text>
        </>
      ) : null}
    </EmailLayout>
  );
}

NewAccountEmail.PreviewProps = {
  name: "Willem Grobler",
  email: "willem@drakensberg.co.za",
  verificationUrl:
    "http://localhost:3000/api/auth/verify-email?token=tok_preview_xyz&callbackURL=%2Fdashboard",
  dashboardUrl: "http://localhost:3000/dashboard",
  appUrl: "http://localhost:3000",
} satisfies NewAccountEmailProps;

export default NewAccountEmail;
