import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { db } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import {
  googleCredentials,
  googleSignInEnabled,
} from "@/lib/auth/google-config";
import { residentConnection } from "@/lib/auth/resident-plugin";

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3300";
const google = googleCredentials();

function trustedOrigins() {
  const origins = new Set(
    (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
  origins.add(baseURL);

  const url = new URL(baseURL);
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
    for (const hostname of ["localhost", "127.0.0.1"]) {
      const localUrl = new URL(baseURL);
      localUrl.hostname = hostname;
      origins.add(localUrl.origin);
    }
  }

  return [...origins];
}

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    transaction: true,
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  user: {
    additionalFields: {
      phone: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  socialProviders: google
    ? { google: { ...google, prompt: "select_account" } }
    : {},
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      allowDifferentEmails: true,
      // A verified Google mailbox signs into the user who already has that email,
      // including the manager. Resident shells use an internal phone email, so
      // they are still claimed only through the phone-and-unit check.
      disableImplicitLinking: false,
      requireLocalEmailVerified: false,
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  ...(process.env.COOKIE_DOMAIN
    ? {
        advanced: {
          crossSubDomainCookies: {
            enabled: true,
            domain: process.env.COOKIE_DOMAIN,
          },
        },
      }
    : {}),
  trustedOrigins: trustedOrigins(),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL,
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const googlePath =
        ctx.path === "/sign-in/social" ||
        ctx.path === "/link-social" ||
        ctx.path.startsWith("/callback/google");
      if (!googlePath || (await googleSignInEnabled())) return;
      throw new APIError("FORBIDDEN", {
        message: "ورود با گوگل توسط مدیر خاموش شده است.",
      });
    }),
  },
  plugins: [residentConnection(), nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
