import * as React from "react";
import {
  Body,
  Container,
  Font,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export const emailStyles = {
  body: {
    backgroundColor: "#fafafa",
    color: "#171717",
    fontFamily: "'IBM Plex Sans', Helvetica, Arial, sans-serif",
    margin: "0",
    padding: "32px 16px",
  },
  container: {
    margin: "0 auto",
    maxWidth: "560px",
    width: "100%",
  },
  header: {
    marginBottom: "16px",
  },
  brandRow: {
    display: "inline-block",
    textDecoration: "none",
    color: "#171717",
  },
  brandMark: {
    display: "inline-block",
    backgroundColor: "#0a0a0a",
    color: "#ffffff",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    lineHeight: "28px",
    height: "28px",
    width: "28px",
    textAlign: "center" as const,
    verticalAlign: "middle",
    marginRight: "10px",
  },
  brandName: {
    display: "inline-block",
    fontSize: "16px",
    fontWeight: 700,
    letterSpacing: "-0.02em",
    color: "#171717",
    verticalAlign: "middle",
  },
  card: {
    backgroundColor: "#ffffff",
    border: "1px solid #d4d4d4",
    padding: "32px 28px",
  },
  eyebrow: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase" as const,
    color: "#525252",
    margin: "0 0 8px 0",
  },
  heading: {
    fontSize: "22px",
    fontWeight: 700,
    letterSpacing: "-0.02em",
    lineHeight: "1.25",
    color: "#171717",
    margin: "0 0 16px 0",
  },
  paragraph: {
    fontSize: "14px",
    lineHeight: "1.6",
    color: "#262626",
    margin: "0 0 16px 0",
  },
  calloutBox: {
    backgroundColor: "#f4f4f5",
    border: "1px solid #d4d4d4",
    padding: "16px",
    margin: "20px 0",
  },
  detailLabel: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase" as const,
    color: "#525252",
    margin: "0 0 2px 0",
  },
  detailValue: {
    fontSize: "14px",
    fontWeight: 600,
    color: "#171717",
    margin: "0 0 12px 0",
  },
  detailValueLast: {
    fontSize: "14px",
    fontWeight: 600,
    color: "#171717",
    margin: "0",
  },
  buttonSection: {
    margin: "24px 0",
  },
  button: {
    backgroundColor: "#0a0a0a",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 600,
    textDecoration: "none",
    textAlign: "center" as const,
    display: "inline-block",
    padding: "12px 24px",
    borderRadius: "0px",
  },
  divider: {
    borderColor: "#e5e5e5",
    margin: "24px 0 16px 0",
  },
  mutedNote: {
    fontSize: "12px",
    lineHeight: "1.55",
    color: "#525252",
    margin: "0 0 10px 0",
  },
  fallbackUrl: {
    fontSize: "12px",
    lineHeight: "1.5",
    color: "#262626",
    wordBreak: "break-all" as const,
    margin: "0",
  },
  footer: {
    marginTop: "16px",
    padding: "0 4px",
  },
  footerText: {
    fontSize: "12px",
    lineHeight: "1.5",
    color: "#525252",
    margin: "0 0 4px 0",
  },
  footerLink: {
    color: "#171717",
    textDecoration: "underline",
  },
} as const;

export interface EmailLayoutProps {
  preview: string;
  heading: string;
  eyebrow?: string;
  appUrl?: string;
  footerNote?: string;
  children: React.ReactNode;
}

export function EmailLayout({
  preview,
  heading,
  eyebrow,
  appUrl = "http://localhost:3000",
  footerNote,
  children,
}: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head>
        <Font
          fontFamily="IBM Plex Sans"
          fallbackFontFamily={["Helvetica", "Arial", "sans-serif"]}
          webFont={{
            url: "https://fonts.gstatic.com/s/ibmplexsans/v19/zYXgKVElMYYaJe8bpLHnCwDKhdHeFaxO.woff2",
            format: "woff2",
          }}
          fontWeight={400}
          fontStyle="normal"
        />
        <Font
          fontFamily="IBM Plex Sans"
          fallbackFontFamily={["Helvetica", "Arial", "sans-serif"]}
          webFont={{
            url: "https://fonts.gstatic.com/s/ibmplexsans/v19/zYX9KVElMYYaJe8bpLHnCwDKjWr7AIFsdP3pBms.woff2",
            format: "woff2",
          }}
          fontWeight={600}
          fontStyle="normal"
        />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={emailStyles.body}>
        <Container style={emailStyles.container}>
          <Section style={emailStyles.header}>
            <Link href={appUrl} style={emailStyles.brandRow}>
              <span style={emailStyles.brandMark}>AP</span>
              <span style={emailStyles.brandName}>AgriPulse</span>
            </Link>
          </Section>

          <Section style={emailStyles.card}>
            {eyebrow ? <Text style={emailStyles.eyebrow}>{eyebrow}</Text> : null}
            <Heading as="h1" style={emailStyles.heading}>
              {heading}
            </Heading>
            {children}
          </Section>

          <Section style={emailStyles.footer}>
            {footerNote ? (
              <Text style={emailStyles.footerText}>{footerNote}</Text>
            ) : null}
            <Text style={emailStyles.footerText}>
              © 2026 AgriPulse ·{" "}
              <Link href={appUrl} style={emailStyles.footerLink}>
                Open AgriPulse
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
