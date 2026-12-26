/** Edge-compatible HMAC-SHA256 helpers for 12-hour (43200s) 6-digit code sessions. */

export const SESSION_COOKIE_NAME = 'nhontam_session';
export const SESSION_TTL_SECONDS = 43200; // 12 hours

function getSecret(): string {
  return process.env.JWT_SECRET || 'nhontam_marketing_secret_key_2026_super_secure_hash_key';
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function signPayload(payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return toHex(sig);
}

export async function createSessionToken(sessionId: string): Promise<string> {
  const exp = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = `sid.${sessionId}.${exp}`;
  const sig = await signPayload(payload);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<{ sessionId: string; exp: number } | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [prefix, sessionId, expStr, sig] = parts;
  if (prefix !== 'sid' || !sessionId) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;

  const expectedSig = await signPayload(`${prefix}.${sessionId}.${expStr}`);
  if (sig.length !== expectedSig.length) return false as unknown as null;

  let diff = 0;
  for (let i = 0; i < sig.length; i++) {
    diff |= sig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  return diff === 0 ? { sessionId, exp } : null;
}

export function verifyAdminKey(providedKey: string | null | undefined): { ok: boolean; error?: string; status?: number } {
  const expected = process.env.ADMIN_KEY;
  if (!expected) {
    return { ok: false, error: 'ADMIN_KEY chưa được cấu hình trong biến môi trường trên server.', status: 503 };
  }
  if (!providedKey || providedKey !== expected) {
    return { ok: false, error: 'ADMIN_KEY không đúng.', status: 401 };
  }
  return { ok: true };
}
