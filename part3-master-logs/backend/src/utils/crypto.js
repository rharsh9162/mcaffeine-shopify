import crypto from 'node:crypto';

function deriveAesKey(secret) {
  if (!secret) {
    throw new Error('ENCRYPTION_KEY is required for encrypting store credentials');
  }
  return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

export function encryptSecret(plaintext, encryptionKey) {
  if (!plaintext) return null;
  const key = deriveAesKey(encryptionKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(ciphertext, encryptionKey) {
  if (!ciphertext) return null;
  const parts = String(ciphertext).split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted credential');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = deriveAesKey(encryptionKey);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function verifyShopifyHmacBase64(rawBuffer, hmacHeader, secret) {
  if (!secret || !hmacHeader || !Buffer.isBuffer(rawBuffer)) return false;
  const computed = crypto.createHmac('sha256', secret).update(rawBuffer).digest('base64');
  const a = Buffer.from(hmacHeader, 'utf8');
  const b = Buffer.from(computed, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifySha256HexSignature(rawBuffer, sigHeader, secret) {
  if (!secret || !sigHeader || !Buffer.isBuffer(rawBuffer)) return false;
  const normalized = sigHeader.replace(/^sha256=/i, '').trim();
  const computed = crypto.createHmac('sha256', secret).update(rawBuffer).digest('hex');
  const a = Buffer.from(normalized, 'utf8');
  const b = Buffer.from(computed, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
