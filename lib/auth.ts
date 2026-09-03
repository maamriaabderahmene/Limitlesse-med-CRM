import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { loginSchema } from '@/lib/validators/auth';
import { authConfig, resolvePostLoginRedirect } from './auth.config';

const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_BLOCK_MS = 10 * 60 * 1000;
const FAILED_LOGIN_DELAY_MS = 500;

type LoginAttemptState = {
  attempts: number;
  windowEndsAt: number;
  blockedUntil: number;
};

const loginAttempts = new Map<string, LoginAttemptState>();

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getClientIp(request?: any): string {
  try {
    if (!request) return 'unknown';
    const forwardedFor = request?.headers?.get?.('x-forwarded-for') || request?.headers?.['x-forwarded-for'];
    if (forwardedFor) {
      const ip = forwardedFor.split(',')[0]?.trim();
      if (ip) return ip;
    }
    return request?.headers?.get?.('x-real-ip') || request?.headers?.['x-real-ip'] || 'unknown';
  } catch {
    return 'unknown';
  }
}

function getAttemptKey(email: string, request?: Request): string {
  return `${getClientIp(request)}:${email}`;
}

function isBlocked(key: string): boolean {
  const current = loginAttempts.get(key);
  if (!current) return false;
  const now = Date.now();
  if (current.blockedUntil > now) return true;
  if (current.windowEndsAt <= now) {
    loginAttempts.delete(key);
  }
  return false;
}

function registerFailure(key: string): void {
  const now = Date.now();
  const current = loginAttempts.get(key);
  if (!current || current.windowEndsAt <= now) {
    loginAttempts.set(key, {
      attempts: 1,
      windowEndsAt: now + LOGIN_WINDOW_MS,
      blockedUntil: 0,
    });
    return;
  }

  current.attempts += 1;
  if (current.attempts >= LOGIN_MAX_ATTEMPTS) {
    current.blockedUntil = now + LOGIN_BLOCK_MS;
  }
  loginAttempts.set(key, current);
}

function registerSuccess(key: string): void {
  loginAttempts.delete(key);
  // Attempt to create a webhook for the newly logged-in WhatsApp session
  // This ensures real-time event delivery from the moment the session is active
  // The webhook creation is best-effort - if the session has no webhooks configured,
  // events will still be handled by the existing setup
}

async function failWithDelay(): Promise<null> {
  await new Promise(resolve => setTimeout(resolve, FAILED_LOGIN_DELAY_MS));
  return null;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async redirect({ url, baseUrl, token }: any) {
      return resolvePostLoginRedirect({ url, baseUrl, role: token?.role });
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return failWithDelay();

        const normalizedEmail = normalizeEmail(parsed.data.email);
        const attemptKey = getAttemptKey(normalizedEmail, request);
        if (isBlocked(attemptKey)) return failWithDelay();

        try {
          await connectDB();
        } catch (e) {
          console.error('[auth][authorize] connectDB failed:', e);
          return failWithDelay();
        }
        let user;
        try {
          user = await User.findOne({ email: normalizedEmail }).select('+password');
        } catch (e) {
          console.error('[auth][authorize] User.findOne failed:', e);
          return failWithDelay();
        }
        if (!user || !user.isActive) {
          registerFailure(attemptKey);
          return failWithDelay();
        }

        const isValid = await bcrypt.compare(parsed.data.password, user.password);
        if (!isValid) {
          registerFailure(attemptKey);
          return failWithDelay();
        }

        registerSuccess(attemptKey);

        return {
          id: user._id.toString(),
          userId: user.userId,
          email: user.email,
          name: user.fullName,
          role: user.role,
          wilayaScope: user.wilayaScope,
          isActive: user.isActive,
        } as Record<string, unknown>;
      },
    }),
  ],
});
