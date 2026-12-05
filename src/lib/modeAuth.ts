/** Edge-compatible HMAC-SHA256 session helpers for Management Mode vs View-Only Mode. */

export const MODE_COOKIE_NAME = 'nhontam_mode_token';
export const MODE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

function getSecret(): string {
  return process.env.JWT_SECRET || 'nhontam_marketing_secret_key_2026_super_secure_hash_key';
}

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || 'nhontam2026';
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

export async function createModeToken(): Promise<string> {
  const exp = Date.now() + MODE_MAX_AGE_SECONDS * 1000;
  const payload = `admin.${exp}`;
  const sig = await signPayload(payload);
  return `${payload}.${sig}`;
}

export async function verifyModeToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [role, expStr, sig] = parts;
  if (role !== 'admin') return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;

  const expectedSig = await signPayload(`${role}.${expStr}`);
  if (sig.length !== expectedSig.length) return false;

  // Constant-time string comparison
  let diff = 0;
  for (let i = 0; i < sig.length; i++) {
    diff |= sig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }
  return diff === 0;
}
