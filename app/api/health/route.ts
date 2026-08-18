import connectDB from '@/lib/db';
import User from '@/models/User';
import bcrypt from 'bcryptjs';
import { openwa } from '@/lib/whatsapp/client';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

export const dynamic = 'force-dynamic';

const ADMIN_EMAIL = 'admin@limitlessemed.com';
const ADMIN_PASSWORD = 'LimitlesseMed2026!';

export async function GET() {
  const diagnostics: Record<string, unknown> = {
    nodeEnv: process.env.NODE_ENV,
    hasAuthSecret: Boolean(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET),
    hasJwtSecret: Boolean(process.env.JWT_SECRET),
    hasMongoUri: Boolean(process.env.MONGODB_URI),
    mongoUriHost: (() => {
      try {
        const u = process.env.MONGODB_URI ?? '';
        const m = u.match(/@([^/?]+)/);
        return m ? m[1] : '(unset)';
      } catch {
        return '(unparseable)';
      }
    })(),
  };

  if (!process.env.MONGODB_URI) {
    return errorResponse('DB_CONFIG', 'MONGODB_URI is not set in this environment', 500, diagnostics as Record<string, string>);
  }

  let dbStatus = 'unknown';
  let dbError = '';
  let userFound = false;
  let passwordMatches = false;
  try {
    await connectDB();
    dbStatus = 'connected';
    const user = await User.findOne({ email: ADMIN_EMAIL }).select('+password').lean();
    userFound = Boolean(user);
    if (user && typeof user.password === 'string') {
      passwordMatches = await bcrypt.compare(ADMIN_PASSWORD, user.password);
    }
  } catch (e) {
    dbStatus = 'error';
    dbError = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  }

  diagnostics.dbStatus = dbStatus;
  if (dbError) diagnostics.dbError = dbError;
  diagnostics.adminUserFound = userFound;
  diagnostics.adminPasswordMatches = passwordMatches;

  // --- OpenWA reachability (why /api/whatsapp/send may 500) ---
  const openwaBaseUrlHost = (() => {
    try {
      const u = process.env.OPENWA_BASE_URL ?? '';
      const m = u.match(/\/\/([^/]+)/);
      return m ? m[1] : '(unset)';
    } catch {
      return '(unparseable)';
    }
  })();
  diagnostics.openwaBaseUrlHost = openwaBaseUrlHost;
  diagnostics.hasOpenwaApiKey = Boolean(process.env.OPENWA_API_KEY);
  let openwaStatus = 'unknown';
  let openwaError = '';
  let openwaSessions = -1;
  try {
    const res = await openwa.listSessions({ limit: '1' });
    openwaStatus = 'reachable';
    const arr = Array.isArray(res) ? res : (res?.data || []);
    openwaSessions = arr.length;
  } catch (e) {
    openwaStatus = 'error';
    openwaError = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  }
  diagnostics.openwaStatus = openwaStatus;
  if (openwaError) diagnostics.openwaError = openwaError;
  diagnostics.openwaSessions = openwaSessions;

  const ok = dbStatus === 'connected' && userFound && passwordMatches;
  if (ok) return successResponse(diagnostics);
  return errorResponse('DIAGNOSIS_FAILED', 'Login precondition check failed', 500, diagnostics as Record<string, string>);
}
