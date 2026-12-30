// Vertens innlogging. E-posten og koden finnes ikke her eller på Vercel, bare et avtrykk av dem (VERT).
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';

const DAGER = 30;
const nokkel = () => { if (!process.env.NOKKEL) throw new Error('NOKKEL mangler'); return process.env.NOKKEL; };
const lik = (a, b) => { const [x, y] = [a, b].map((t) => createHmac('sha256', 'lik').update(String(t)).digest()); return timingSafeEqual(x, y); };
const signer = (t) => createHmac('sha256', nokkel()).update(`${t} ${process.env.VERT}`).digest('base64url');

export const avtrykk = (epost, kode, salt = nokkel()) => scryptSync(`${String(epost).trim().toLowerCase()} ${String(kode).trim()}`, salt, 32).toString('hex');
export const riktig = (epost, kode) => Boolean(process.env.VERT) && lik(avtrykk(epost, kode), process.env.VERT);

/** Byttes koden, slutter gamle innlogginger å virke. */
export const kake = () => { const til = Date.now() + DAGER * 864e5; return `vert=${til}.${signer(til)}; Path=/api; Max-Age=${DAGER * 86400}; HttpOnly; Secure; SameSite=Strict`; };
export const UT = 'vert=; Path=/api; Max-Age=0; HttpOnly; Secure; SameSite=Strict';
export function erVert(hode) {
  const [til, sig = ''] = (String(hode ?? '').split(/;\s*/).find((k) => k.startsWith('vert=')) ?? '').slice(5).split('.');
  return Number(til) > Date.now() && lik(sig, signer(til));
}
