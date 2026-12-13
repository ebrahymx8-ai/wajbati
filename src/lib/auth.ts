export const SESSION_COOKIE_NAME = 'wajbati_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getConfiguredPin(): string | null {
  const pin = process.env.APP_PIN?.trim();
  return pin && pin.length > 0 ? pin : null;
}

export function isPinConfigured(): boolean {
  return getConfiguredPin() !== null;
}

function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let mismatch = a.length === b.length ? 0 : 1;
  for (let i = 0; i < maxLen; i++) {
    const charA = i < a.length ? a.charCodeAt(i) : 0;
    const charB = i < b.length ? b.charCodeAt(i) : 0;
    mismatch |= charA ^ charB;
  }
  return mismatch === 0;
}

export function verifyPinInput(inputPin: string): boolean {
  const configured = getConfiguredPin();
  if (!configured) return false;
  return constantTimeEqual(inputPin.trim(), configured);
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(`${secret}::wajbati_session_v1`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function createSessionToken(): Promise<string> {
  const pin = getConfiguredPin();
  if (!pin) {
    throw new Error('APP_PIN غير مضبوط في متغيرات البيئة');
  }
  const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const payload = String(expiresAt);
  const sig = await signPayload(payload, pin);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<boolean> {
  const pin = getConfiguredPin();
  if (!pin || !token) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [expiresStr, providedSig] = parts;
  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return false;
  }

  const expectedSig = await signPayload(expiresStr, pin);
  return constantTimeEqual(providedSig, expectedSig);
}
