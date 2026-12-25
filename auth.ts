// Force Node runtime (bcrypt cannot run on Edge)
export const runtime = "nodejs";

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";

import dbConnect from "./lib/db";
import User from "./models/User";
import { authConfig } from "./auth.config";
import { authRateLimiter } from "./lib/rate-limit";
import { sanitizeUsernameBase } from "./lib/session-validation";
import { isSafeHttpUrl } from "./lib/validation";

async function generateUniqueUsername(baseRaw: string): Promise<string> {
  const base = sanitizeUsernameBase(baseRaw);

  let candidate = base;
  let suffix = 1;

  while (true) {
    const existing = await User.findOne({ username: candidate })
      .select("_id")
      .lean();
    if (!existing) {
      return candidate;
    }

    suffix += 1;
    const suffixStr = `-${suffix}`;
    candidate = `${base.slice(0, 24 - suffixStr.length)}${suffixStr}`;
  }
}

const providers: Provider[] = [
  Credentials({
    name: "Credentials",

    credentials: {
      username: { label: "Username", type: "text" },
      password: { label: "Password", type: "password" },
    },

    async authorize(credentials) {
      const username = credentials?.username;
      const password = credentials?.password;

      if (typeof username !== "string" || typeof password !== "string") {
        return null;
      }

      const normalizedUsername = username.trim().toLowerCase();
      if (!normalizedUsername || !password) {
        return null;
      }

      const rate = authRateLimiter.check(`login:${normalizedUsername}`);
      if (!rate.allowed) {
        return null;
      }

      await dbConnect();

      const user = await User.findOne({
        username: normalizedUsername,
      }).select("+password");

      if (!user) return null;

      const isValid = await user.comparePassword(password);
      if (!isValid) return null;

      return {
        id: user._id.toString(),
        username: user.username,
        role: user.role,
        sessionVersion: user.sessionVersion ?? 1,
      };
    },
  }),
];

if (process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET) {
  providers.push(
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
      allowDangerousEmailAccountLinking: false,
    })
  );
}

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: false,
    })
  );
}

export const {
  handlers: { GET, POST },
  auth,
} = NextAuth({
  ...authConfig,

  providers,

  callbacks: {
    ...authConfig.callbacks,

    async jwt({ token, user, account, profile }) {
      if (
        account &&
        (account.provider === "github" || account.provider === "google") &&
        account.providerAccountId
      ) {
        await dbConnect();

        // Match strictly by (provider, providerAccountId).
        // Never auto-link to an existing credentials user by email.
        let dbUser = await User.findOne({
          oauthAccounts: {
            $elemMatch: {
              provider: account.provider,
              providerAccountId: account.providerAccountId,
            },
          },
        });

        if (!dbUser) {
          const githubLogin =
            account.provider === "github" &&
            profile &&
            typeof (profile as { login?: unknown }).login === "string"
              ? (profile as { login: string }).login
              : undefined;

          const emailPrefix =
            typeof user?.email === "string"
              ? user.email.split("@")[0]
              : undefined;

          const username = await generateUniqueUsername(
            githubLogin || user?.name || emailPrefix || "user"
          );

          const safeAvatar =
            typeof user?.image === "string" && isSafeHttpUrl(user.image)
              ? user.image
              : undefined;

          dbUser = await User.create({
            username,
            displayName:
              typeof user?.name === "string"
                ? user.name.trim().slice(0, 80)
                : undefined,
            avatarUrl: safeAvatar,
            role: "user",
            sessionVersion: 1,
            oauthAccounts: [
              {
                provider: account.provider,
                providerAccountId: account.providerAccountId,
              },
            ],
          });
        }

        token.sub = dbUser._id.toString();
        token.username = dbUser.username;
        token.role = dbUser.role;
        token.sessionVersion = dbUser.sessionVersion ?? 1;
        return token;
      }

      if (user) {
        token.sub = user.id;
        token.username = user.username;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion ?? 1;
      }

      return token;
    },
  },
});
