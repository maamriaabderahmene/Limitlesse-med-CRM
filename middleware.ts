import NextAuth from 'next-auth';
import { authConfig } from '@/lib/auth.config';
import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

export const ROUTE_ACL: Record<string, Role[]> = {
  '/workers': [Role.ADMIN],
  '/audit': [Role.ADMIN],
  '/settings': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/import': [Role.ADMIN],
  '/performance': [Role.ADMIN],
  '/commercials': [Role.ADMIN],
  '/businesses': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/treated': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/untreated': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/survey-types': [Role.ADMIN],
  '/surveys': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/surveys/results': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/surveys/analytics': [Role.ADMIN],
  '/clients': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/products': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/social': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/notifications': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
  '/whatsapp': [Role.ADMIN, Role.CC, Role.COMMERCIAL],
};
const PUBLIC_PATHS = ['/signin', '/api/auth', '/api/health', '/api/whatsapp/webhooks', '/api/webhook', '/api/internal'];
const PUBLIC_FILE_PATTERN = /^\/[^/]+\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest|woff2?|ttf|otf|eot)$/i;

const { auth } = NextAuth(authConfig);

export function getRouteAccess(pathname: string, role?: Role) {
  const matchedRoute = Object.keys(ROUTE_ACL).find((route) => pathname.startsWith(route));
  if (!matchedRoute) return { allowed: true, status: 200 };
  const allowed = Boolean(role && ROUTE_ACL[matchedRoute].includes(role));
  return { allowed, status: allowed ? 200 : 403 };
}

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isPublicAsset = PUBLIC_FILE_PATTERN.test(pathname);

  // Allow public paths
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) return NextResponse.next();
  // Allow root-level static files from /public (e.g. /logo.svg)
  if (isPublicAsset) return NextResponse.next();
  // Allow cron routes
  if (pathname.startsWith('/api/cron')) return NextResponse.next();
  // Public survey form — outside dashboard group, no JWT check
  if (
    (pathname.startsWith('/surveys/') &&
    pathname !== '/surveys' &&
    !pathname.startsWith('/surveys/results') &&
    !pathname.startsWith('/surveys/analytics')) ||
    pathname.startsWith('/surveyclient/')
  ) {
    return NextResponse.next();
  }
  // Public API routes
  if (pathname.startsWith('/api/public/')) {
    return NextResponse.next();
  }

  // Require auth for everything else
  if (!req.auth) {
    return NextResponse.redirect(new URL('/signin', req.url));
  }

  const role = (req.auth.user as { role?: Role })?.role;
  const access = getRouteAccess(pathname, role);
  if (!access.allowed) {
    return errorResponse('FORBIDDEN', 'Insufficient permissions', 403);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
