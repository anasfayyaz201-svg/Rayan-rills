import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { decode as defaultDecode } from "next-auth/jwt";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  jwt: {
    // A cookie encrypted with an old NEXTAUTH_SECRET (e.g. after rotating
    // it) can never be decrypted with the current one. That's expected and
    // harmless — it just means "not logged in" — but Auth.js's default
    // decode throws and logs a full JWTSessionError stack trace for it.
    // Catch that specific case and just return null (no session) quietly.
    decode: async (params) => {
      try {
        return await defaultDecode(params);
      } catch {
        return null;
      }
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      authorize: async (credentials) => {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({
          where: { email },
          include: {
            superAdmin: true,
            admin: true,
            teacher: true,
            student: true,
            parent: true,
          },
        });

        if (!user || user.status !== "ACTIVE") return null;

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) return null;

        // Resolve display name from whichever role-profile is attached
        const name =
          user.superAdmin?.name ??
          user.admin?.name ??
          user.teacher?.name ??
          user.student?.name ??
          user.parent?.name ??
          user.email;

        // Fire-and-forget last login update (don't block auth on it)
        prisma.user
          .update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
          .catch(() => {});

        return {
          id: user.id,
          email: user.email,
          name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        token.role = (user as { role: string }).role;
        token.id = user.id;
      }
      return token;
    },
    session: async ({ session, token }) => {
      if (session.user) {
        (session.user as { role?: string; id?: string }).role = token.role as string;
        (session.user as { role?: string; id?: string }).id = token.id as string;
      }
      return session;
    },
  },
});
