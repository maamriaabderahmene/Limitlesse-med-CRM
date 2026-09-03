import type { NextAuthConfig } from 'next-auth';
import { Role } from '@/types';

type RedirectRole = Role | string | undefined | null;

export function resolvePostLoginRedirect({
  url,
  baseUrl,
  role,
}: {
  url: string;
  baseUrl: string;
  role?: RedirectRole;
}) {
  if (role === Role.ADMIN || role === Role.CC || role === Role.COMMERCIAL) {
    return `${baseUrl}/businesses`;
  }
  return url.startsWith(baseUrl) ? url : baseUrl;
}

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: '/signin',
  },
  trustHost: process.env.AUTH_TRUST_HOST === 'true' || process.env.NODE_ENV !== 'production',
  useSecureCookies: process.env.NODE_ENV === 'production',
  session: {
    strategy: 'jwt',
    maxAge: 15 * 60,
  },
  jwt: {
    maxAge: 15 * 60,
  },
  callbacks: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async jwt({ token, user }: any) {
      // Transfer role from user to token — ensures it's persisted in JWT
      if (user?.role) {
        token.role = user.role;
      }
      token.id = user?.id ?? token.id;
      token.userId = user?.userId ?? token.userId;
      token.wilayaScope = user?.wilayaScope ?? token.wilayaScope;
      token.isActive = user?.isActive ?? token.isActive;
      return token;
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async session({ session, token }: any) {
      // Always restore role from token to session — ensures it's available in middleware
      if (session.user) {
        session.user.id = token.id;
        session.user.userId = token.userId;
        session.user.role = token.role;
        session.user.wilayaScope = token.wilayaScope;
        session.user.isActive = token.isActive;
      }
      return session;
    },
  },
  providers: [], // Added in auth.ts with DB-dependent providers
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
};
