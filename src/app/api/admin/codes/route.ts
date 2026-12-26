import crypto from 'crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import AccessCode from '@/models/AccessCode';
import DeviceSession from '@/models/DeviceSession';
import { verifyAdminKey } from '@/lib/sessionAuth';

function extractAdminKey(req: NextRequest): string | null {
  const headerKey = req.headers.get('x-admin-key');
  if (headerKey) return headerKey;
  const auth = req.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function GET(req: NextRequest) {
  const check = verifyAdminKey(extractAdminKey(req));
  if (!check.ok) {
    return NextResponse.json({ success: false, message: check.error }, { status: check.status });
  }

  try {
    await connectToDatabase();
    const [codes, sessions] = await Promise.all([
      AccessCode.find({}).sort({ createdAt: -1 }).limit(100).lean(),
      DeviceSession.find({}).sort({ lastActiveAt: -1 }).limit(100).lean(),
    ]);

    return NextResponse.json({ success: true, codes, sessions });
  } catch (error) {
    console.error('Lỗi tải danh sách mã/máy:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const check = verifyAdminKey(extractAdminKey(req));
  if (!check.ok) {
    return NextResponse.json({ success: false, message: check.error }, { status: check.status });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const label = String(body?.label ?? '').trim();
    const maxUses = Math.max(0, Number(body?.maxUses ?? 1) || 0);
    const validHours = Math.max(1, Number(body?.validHours ?? 24) || 24);
    const customCode = String(body?.code ?? '').trim();

    await connectToDatabase();

    let code = '';
    if (customCode) {
      if (!/^\d{6}$/.test(customCode)) {
        return NextResponse.json({ success: false, message: 'Mã tự chọn phải gồm đúng 6 chữ số.' }, { status: 400 });
      }
      code = customCode;
    } else {
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = generateSixDigitCode();
        const exists = await AccessCode.exists({ code: candidate });
        if (!exists) {
          code = candidate;
          break;
        }
      }
      if (!code) code = generateSixDigitCode();
    }

    const expiresAt = new Date(Date.now() + validHours * 3600 * 1000);
    const doc = await AccessCode.create({
      code,
      label,
      maxUses,
      usedCount: 0,
      expiresAt,
      revoked: false,
    });

    return NextResponse.json({ success: true, code: doc });
  } catch (error) {
    console.error('Lỗi cấp mã 6 số:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ khi cấp mã' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const check = verifyAdminKey(extractAdminKey(req));
  if (!check.ok) {
    return NextResponse.json({ success: false, message: check.error }, { status: check.status });
  }

  try {
    const { searchParams } = new URL(req.url);
    const codeId = searchParams.get('codeId');
    const sessionId = searchParams.get('sessionId');

    await connectToDatabase();

    if (codeId) {
      await AccessCode.findByIdAndUpdate(codeId, { $set: { revoked: true } });
      return NextResponse.json({ success: true, message: 'Đã thu hồi mã.' });
    }

    if (sessionId) {
      await DeviceSession.findByIdAndUpdate(sessionId, { $set: { revoked: true } });
      return NextResponse.json({ success: true, message: 'Đã ngắt kết nối thiết bị.' });
    }

    return NextResponse.json({ success: false, message: 'Thiếu codeId hoặc sessionId' }, { status: 400 });
  } catch (error) {
    console.error('Lỗi thu hồi:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}
