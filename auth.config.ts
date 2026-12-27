import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  trustHost: true,
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,

  pages: {
    signIn: "/login",
  },

  session: {
    strategy: "jwt",
  },

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.username = user.username;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion ?? 1;
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub!;
        session.user.username = (token.username as string) ?? "";
        const role = token.role as string | undefined;
        const userRole: "user" | "admin" = role === "admin" ? "admin" : "user";
        session.user.role = userRole;
        session.user.sessionVersion =
          typeof token.sessionVersion === "number"
            ? token.sessionVersion
            : undefined;
      }
      return session;
    },
  },

  providers: [],
} satisfies NextAuthConfig;
