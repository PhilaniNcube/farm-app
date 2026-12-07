import * as React from "react";
import { Button, Hr, Link, Section, Text } from "@react-email/components";
import { EmailLayout, emailStyles } from "./components/email-layout";

export interface FarmInvitationEmailProps {
  farmName: string;
  inviterName: string;
  inviterEmail?: string | null;
  roleLabel: string;
  inviteUrl: string;
  expiresAt?: string;
  appUrl?: string;
}

function formatExpirationDate(expiresAt?: string): string | null {
  if (!expiresAt) return null;
  const parsed = new Date(expiresAt);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-ZA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function FarmInvitationEmail({
  farmName,
  inviterName,
  inviterEmail,
  roleLabel,
  inviteUrl,
  expiresAt,
  appUrl,
}: FarmInvitationEmailProps) {
  const formattedExpiry = formatExpirationDate(expiresAt);

  return (
    <EmailLayout
      eyebrow="Team invitation"
      heading={`Join ${farmName} on AgriPulse`}
      preview={`${inviterName} invited you to join ${farmName} as ${roleLabel}.`}
      appUrl={appUrl}
      footerNote="If you were not expecting this invitation, you can safely ignore this email."
    >
      <Text style={emailStyles.paragraph}>
        <strong>{inviterName}</strong>
        {inviterEmail ? ` (${inviterEmail})` : ""} invited you to collaborate on{" "}
        <strong>{farmName}</strong> in AgriPulse.
      </Text>

      <Section style={emailStyles.calloutBox}>
        <Text style={emailStyles.detailLabel}>Farm</Text>
        <Text style={emailStyles.detailValue}>{farmName}</Text>

        <Text style={emailStyles.detailLabel}>Assigned role</Text>
        <Text
          style={
            formattedExpiry
              ? emailStyles.detailValue
              : emailStyles.detailValueLast
          }
        >
          {roleLabel}
        </Text>

        {formattedExpiry ? (
          <>
            <Text style={emailStyles.detailLabel}>Invitation expires</Text>
            <Text style={emailStyles.detailValueLast}>{formattedExpiry}</Text>
          </>
        ) : null}
      </Section>

      <Section style={emailStyles.buttonSection}>
        <Button href={inviteUrl} style={emailStyles.button}>
          Accept invitation
        </Button>
      </Section>

      <Text style={emailStyles.paragraph}>
        If you do not have an AgriPulse account yet, you can set your password
        directly from this link and join <strong>{farmName}</strong> right away
        without creating a separate farm.
      </Text>

      <Hr style={emailStyles.divider} />

      <Text style={emailStyles.mutedNote}>
        If the button above does not work, copy and paste this link into your
        browser:
      </Text>
      <Text style={emailStyles.fallbackUrl}>
        <Link href={inviteUrl} style={emailStyles.footerLink}>
          {inviteUrl}
        </Link>
      </Text>
    </EmailLayout>
  );
}

FarmInvitationEmail.PreviewProps = {
  farmName: "Drakensberg Pastures",
  inviterName: "Willem Grobler",
  inviterEmail: "willem@drakensberg.co.za",
  roleLabel: "Agronomist",
  inviteUrl: "http://localhost:3000/invite/inv_preview_123456",
  expiresAt: "2026-12-14T09:00:00.000Z",
  appUrl: "http://localhost:3000",
} satisfies FarmInvitationEmailProps;

export default FarmInvitationEmail;
