import { auth } from '@/lib/auth';
import { errorResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

type AuthUser = {
  id: string;
  userId: string;
  email: string;
  role: Role;
  wilayaScope: string[];
  isActive: boolean;
};

let testAuthUser: AuthUser | null = null;

export function setTestAuthUser(user: AuthUser | null) {
  testAuthUser = user;
}

export function clearTestAuthUser() {
  testAuthUser = null;
}

export async function requireAuth() {
  if (process.env.NODE_ENV === 'test' && testAuthUser) {
    return { error: null, user: testAuthUser };
  }
  const session = await auth();
  if (!session?.user) {
    return { error: errorResponse('UNAUTHORIZED', 'Authentication required', 401), user: null };
  }
  return { error: null, user: session.user as { id: string; userId: string; email: string; role: Role; wilayaScope: string[]; isActive: boolean } };
}

export async function requireRole(...roles: Role[]) {
  const { error, user } = await requireAuth();
  if (error) return { error, user: null };
  if (!roles.includes(user!.role)) {
    return { error: errorResponse('FORBIDDEN', 'Insufficient permissions', 403), user: null };
  }
  return { error: null, user: user! };
}
