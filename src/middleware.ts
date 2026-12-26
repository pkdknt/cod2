import { NextResponse, type NextRequest } from 'next/server';
import { MODE_COOKIE_NAME, verifyModeToken } from '@/lib/modeAuth';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/sessionAuth';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const PUBLIC_API_PREFIXES = ['/api/mode', '/api/auth/verify-code', '/api/admin/'];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  if (PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const modeToken = req.cookies.get(MODE_COOKIE_NAME)?.value;

  const [sessionValid, isAdmin] = await Promise.all([
    verifySessionToken(sessionToken),
    verifyModeToken(modeToken),
  ]);

  // Block all data routes if neither a valid 12h 6-digit session nor an admin session exists
  if (!sessionValid && !isAdmin) {
    return NextResponse.json(
      {
        success: false,
        code: 'NO_SESSION',
        message: 'Chưa xác thực mã truy cập 6 số hoặc phiên 12 giờ đã hết hạn.',
      },
      { status: 401 }
    );
  }

  // In View-Only Mode, block all mutating requests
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

export const config = {
  matcher: ['/api/:path*'],
};
