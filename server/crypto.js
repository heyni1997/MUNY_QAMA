import crypto from 'crypto';

const RAW = process.env.QAMA_KEY || 'munay-qama-32-byte-secret-key-!!';
const KEY = crypto.createHash('sha256').update(RAW).digest();
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

export function cifrar(textoPlano) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  const enc = Buffer.concat([cipher.update(textoPlano, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

export function descifrar(bloque) {
  const [ivHex, tagHex, dataHex] = bloque.split(':');
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return decipher.update(Buffer.from(dataHex, 'hex'), 'utf8') + decipher.final('utf8');
}