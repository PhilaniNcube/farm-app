import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";
import {
  getAppUrl,
  sendFarmInvitationEmail,
  sendNewAccountEmail,
  sendResetPasswordEmail,
} from "@/lib/email";
import { plainLabel, roleLabels } from "@/lib/labels";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      organization: schema.organization,
      member: schema.member,
      invitation: schema.invitation,
    },
  }),
  emailAndPassword: {
    enabled: true,
    // Keep requireEmailVerification false so sign-up creates an immediate session
    // required by registerInitialFarmAction and acceptInvitationAction.
    async sendResetPassword({ user, url }) {
      await sendResetPasswordEmail({
        to: user.email,
        name: user.name,
        resetUrl: url,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendNewAccountEmail({
        to: user.email,
        name: user.name,
        verificationUrl: url,
      });
    },
  },
  user: {
    additionalFields: {
      phoneNumber: {
        type: "string",
        required: false,
      },
    },
  },
  plugins: [
    organization({
      async sendInvitationEmail(data) {
        const inviterName =
          data.inviter.user.name || data.inviter.user.email || "A teammate";
        const expiresAt =
          data.invitation.expiresAt instanceof Date
            ? data.invitation.expiresAt.toISOString()
            : String(data.invitation.expiresAt);

        await sendFarmInvitationEmail({
          to: data.email,
          farmName: data.organization.name,
          inviterName,
          inviterEmail: data.inviter.user.email,
          roleLabel: plainLabel(roleLabels, data.role),
          inviteUrl: `${getAppUrl()}/invite/${data.id}`,
          expiresAt,
        });
      },
      schema: {
        organization: {
          additionalFields: {
            currency: {
              type: "string",
              required: false,
              defaultValue: "ZAR",
            },
            timezone: {
              type: "string",
              required: false,
              defaultValue: "Africa/Johannesburg",
            },
            legalEntityName: {
              type: "string",
              required: false,
            },
          },
        },
        member: {
          additionalFields: {
            permissions: {
              type: "string",
              required: false,
              defaultValue: "[]",
            },
          },
        },
      },
    }),
  ],
  secret:
    process.env.BETTER_AUTH_SECRET ||
    "farm-os-super-secret-key-change-in-production-2026",
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  trustedOrigins: [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://localhost:3003",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
    "http://127.0.0.1:3002",
    "http://127.0.0.1:3003",
    ...(process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL] : []),
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
  ],
});

