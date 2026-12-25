import crypto from 'node:crypto';

export interface Ed25519Keypair {
  publicKeyPem: string;
  privateKeyPem: string;
  publicKeyCompact: string;
}

export function generateAgentKeypair(): Ed25519Keypair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const publicKeyDer = publicKey.export({ type: 'spki', format: 'der' });
  const publicKeyCompact = Buffer.from(publicKeyDer).toString('base64url');
  return { publicKeyPem, privateKeyPem, publicKeyCompact };
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

export function signPayload(payload: unknown, privateKeyPem: string): string {
  const data = Buffer.from(canonicalJson(payload), 'utf8');
  const sig = crypto.sign(null, data, privateKeyPem);
  return sig.toString('base64url');
}

export function verifyPayloadSignature(
  payload: unknown,
  signatureBase64Url: string,
  publicKeyCompactOrPem: string,
): boolean {
  try {
    const data = Buffer.from(canonicalJson(payload), 'utf8');
    const signature = Buffer.from(signatureBase64Url, 'base64url');
    const keyObj = publicKeyCompactOrPem.includes('BEGIN PUBLIC KEY')
      ? crypto.createPublicKey(publicKeyCompactOrPem)
      : crypto.createPublicKey({
          key: Buffer.from(publicKeyCompactOrPem, 'base64url'),
          format: 'der',
          type: 'spki',
        });
    return crypto.verify(null, data, keyObj, signature);
  } catch {
    return false;
  }
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function generateApiToken(): string {
  return `sabha_${crypto.randomBytes(20).toString('hex')}`;
}
