import { NextResponse, type NextRequest } from 'next/server';
import { MODE_COOKIE_NAME, verifyModeToken } from '@/lib/modeAuth';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/sessionAuth';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const PUBLIC_API_PREFIXES = ['/api/mode', '/api/auth/verify-code', '/api/admin/'];
const PUBLIC_PAGE_PREFIXES = ['/xac-thuc', '/admin'];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Skip Next.js internals and static public assets
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/lesions/') ||
    pathname === '/favicon.ico' ||
    /\.(?:png|jpg|jpeg|svg|gif|webp|ico|css|js|woff2?)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Public auth/admin APIs
  if (PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Public auth/admin pages
  if (PUBLIC_PAGE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.next();
  }

  const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const modeToken = req.cookies.get(MODE_COOKIE_NAME)?.value;

  const [sessionValid, isAdmin] = await Promise.all([
    verifySessionToken(sessionToken),
    verifyModeToken(modeToken),
  ]);

  const hasValidSession = Boolean(sessionValid || isAdmin);

  // Block ALL data APIs if no valid 12h session or admin session
  if (pathname.startsWith('/api/')) {
    if (!hasValidSession) {
      return NextResponse.json(
        {
          success: false,
          code: 'NO_SESSION',
          message: 'Chưa xác thực mã truy cập 6 số hoặc phiên 12 giờ đã hết hạn.',
        },
        { status: 401 }
      );
    }

    if (MUTATING_METHODS.has(req.method.toUpperCase()) && !isAdmin) {
      return NextResponse.json(
        {
          success: false,
          code: 'VIEW_ONLY_MODE',
          message: 'Đang ở Chế độ xem (Chỉ đọc). Vui lòng mở Chế độ quản lý để thao tác.',
        },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  // For ALL web pages: require valid 12h 6-digit code session (or admin session),
  // otherwise redirect immediately to `/xac-thuc` so the user cannot view the site.
  if (!hasValidSession) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = '/xac-thuc';
    const nextTarget = pathname + (search || '');
    if (nextTarget && nextTarget !== '/') {
      loginUrl.searchParams.set('next', nextTarget);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
