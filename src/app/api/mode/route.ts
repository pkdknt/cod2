import { NextResponse, type NextRequest } from 'next/server';
import {
  MODE_COOKIE_NAME,
  MODE_MAX_AGE_SECONDS,
  createModeToken,
  getAdminPassword,
  verifyModeToken,
} from '@/lib/modeAuth';

export async function GET(req: NextRequest) {
  const token = req.cookies.get(MODE_COOKIE_NAME)?.value;
  const isAdmin = await verifyModeToken(token);
  return NextResponse.json({ success: true, mode: isAdmin ? 'admin' : 'view' });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const password = String(body?.password ?? '');

    if (password !== getAdminPassword()) {
      return NextResponse.json(
        { success: false, message: 'Mật khẩu quản lý không đúng.' },
        { status: 401 }
      );
    }

    const token = await createModeToken();
    const res = NextResponse.json({
      success: true,
      mode: 'admin',
      message: 'Đã mở khóa Chế độ quản lý.',
    });

    res.cookies.set(MODE_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: MODE_MAX_AGE_SECONDS,
    });

    return res;
  } catch {
    return NextResponse.json(
      { success: false, message: 'Yêu cầu không hợp lệ.' },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({
    success: true,
    mode: 'view',
    message: 'Đã chuyển sang Chế độ xem (Chỉ đọc).',
  });
  res.cookies.set(MODE_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
