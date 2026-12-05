import { NextResponse, type NextRequest } from 'next/server';
import { MODE_COOKIE_NAME, verifyModeToken } from '@/lib/modeAuth';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // Always allow mode status/login/logout endpoint
  if (pathname === '/api/mode') {
    return NextResponse.next();
  }

  // Allow all read-only requests in View-Only Mode
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
    return NextResponse.next();
  }

  const token = req.cookies.get(MODE_COOKIE_NAME)?.value;
  const isAdmin = await verifyModeToken(token);

  if (!isAdmin) {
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
