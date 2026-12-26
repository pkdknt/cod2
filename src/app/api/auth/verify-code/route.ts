import crypto from 'crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import AccessCode from '@/models/AccessCode';
import DeviceSession from '@/models/DeviceSession';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  createSessionToken,
  verifySessionToken,
} from '@/lib/sessionAuth';

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const verified = await verifySessionToken(token);
  if (!verified) {
    return NextResponse.json({ success: true, authenticated: false });
  }

  try {
    await connectToDatabase();
    const session = await DeviceSession.findOne({ sessionId: verified.sessionId }).lean();
    if (!session || session.revoked || new Date(session.expiresAt) < new Date()) {
      return NextResponse.json({ success: true, authenticated: false });
    }
    // Update lastActiveAt asynchronously
    DeviceSession.updateOne(
      { sessionId: verified.sessionId },
      { $set: { lastActiveAt: new Date() } }
    ).catch(() => {});

    return NextResponse.json({
      success: true,
      authenticated: true,
      session: {
        label: session.label,
        code: session.code,
        expiresAt: session.expiresAt,
      },
    });
  } catch {
    return NextResponse.json({ success: true, authenticated: true });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body?.code ?? '').trim();
    const deviceName = String(body?.deviceName ?? '').trim();

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { success: false, message: 'Vui lòng nhập đúng mã gồm 6 chữ số.' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const now = new Date();
    const access = await AccessCode.findOne({ code });

    if (!access || access.revoked) {
      return NextResponse.json(
        { success: false, message: 'Mã xác thực không tồn tại hoặc đã bị thu hồi.' },
        { status: 401 }
      );
    }

    if (new Date(access.expiresAt) < now) {
      return NextResponse.json(
        { success: false, message: 'Mã xác thực đã hết hạn.' },
        { status: 401 }
      );
    }

    if (access.maxUses > 0 && access.usedCount >= access.maxUses) {
      return NextResponse.json(
        { success: false, message: 'Mã này đã được sử dụng hết lượt cho phép.' },
        { status: 401 }
      );
    }

    const sessionId = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
    const label = deviceName || access.label || `Máy #${access.usedCount + 1}`;

    await Promise.all([
      AccessCode.updateOne({ _id: access._id }, { $inc: { usedCount: 1 } }),
      DeviceSession.create({
        sessionId,
        code,
        label,
        ip: getClientIp(req),
        userAgent: req.headers.get('user-agent') || '',
        lastActiveAt: now,
        expiresAt,
        revoked: false,
      }),
    ]);

    const token = await createSessionToken(sessionId);
    const res = NextResponse.json({
      success: true,
      authenticated: true,
      message: 'Xác thực thành công (phiên hiệu lực 12 giờ).',
      expiresAt,
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    });

    return res;
  } catch (error) {
    console.error('Lỗi xác thực mã 6 số:', error);
    return NextResponse.json(
      { success: false, message: 'Lỗi máy chủ khi xác thực mã.' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true, authenticated: false });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
