import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Runtime-only fallback key avoids hardcoded secrets if PRESCRIPTION_SIGNING_SECRET is not set
const IN_MEMORY_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env['PRESCRIPTION_SIGNING_SECRET'] || IN_MEMORY_SECRET;
}

export const PRIVATE_PRESCRIPTION_DIR = path.resolve(process.cwd(), '.private_storage', 'prescriptions');

export const SEEDED_SAMPLE_PRESCRIPTIONS: Record<string, string> = {
  'seeded://prescription_cardiology_rx': path.resolve(
    process.cwd(),
    'src',
    'assets',
    'images',
    'prescription_cardiology_rx_1797575048562.jpg',
  ),
  'seeded://prescription_ortho_rx': path.resolve(
    process.cwd(),
    'src',
    'assets',
    'images',
    'prescription_ortho_rx_1797575048741.jpg',
  ),
};

export interface SignedPrescriptionPayload {
  referralId: string;
  storagePath: string;
  actorId: string;
  exp: number;
}

export function createSignedPrescriptionToken(
  referralId: string,
  storagePath: string,
  actorId: string,
  ttlSeconds = 900,
): string {
  const payload: SignedPrescriptionPayload = {
    referralId,
    storagePath,
    actorId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySignedPrescriptionToken(token: string): SignedPrescriptionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedPrescriptionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function resolveSafePrescriptionFilePath(storagePath: string): string | null {
  if (Object.prototype.hasOwnProperty.call(SEEDED_SAMPLE_PRESCRIPTIONS, storagePath)) {
    const primary = SEEDED_SAMPLE_PRESCRIPTIONS[storagePath] ?? null;
    if (primary && fs.existsSync(primary)) {
      return primary;
    }
    if (primary) {
      const distFallback = path.resolve(
        process.cwd(),
        'dist',
        'src',
        'assets',
        'images',
        path.basename(primary),
      );
      if (fs.existsSync(distFallback)) {
        return distFallback;
      }
    }
    return primary;
  }
  const cleanName = path.basename(storagePath);
  const resolved = path.resolve(PRIVATE_PRESCRIPTION_DIR, cleanName);
  if (!resolved.startsWith(PRIVATE_PRESCRIPTION_DIR + path.sep)) {
    return null;
  }
  return resolved;
}
