// Dokumentet. Med REDIS_URL er det felles for alle tjenerne Vercel starter.
// Uten (lokalt og i tester) ligger det i minnet.
import { createClient } from 'redis';
import { nytt } from './regler.js';

const NOKKEL = process.env.LAGER ?? 'buzzer';
// Skriver bare hvis ingen andre har skrevet siden vi leste. Slik kan to lag aldri vinne samme runde.
const BYTT = `if (redis.call('GET', KEYS[1]) or '') == ARGV[1] then redis.call('SET', KEYS[1], ARGV[2]) return 1 end return 0`;

let ra = ''; // dokumentet slik det sist ble sett
let lytter = () => {};
let klient = null;

function sett(ny) {
  const [gammel, neste] = [ra, ny].map((t) => (t ? JSON.parse(t) : null));
  if (gammel && neste && gammel.okt === neste.okt && neste.nr <= gammel.nr) return;
  ra = ny;
  if (neste) lytter(neste);
}

async function redis() {
  klient ??= (async () => {
    const k = createClient({ url: process.env.REDIS_URL });
    const sub = k.duplicate();
    for (const x of [k, sub]) x.on('error', (e) => console.error('redis', e.message));
    await Promise.all([k.connect(), sub.connect()]);
    await sub.subscribe(NOKKEL, sett);
    // Meldinger kan ha gått tapt mens linja var nede
    sub.on('ready', () => k.get(NOKKEL).then((t) => t && sett(t), () => {}));
    return k;
  })().catch((e) => { klient = null; throw e; });
  return klient;
}

export const paEndring = (fn) => { lytter = fn; };

export async function hent() {
  if (process.env.REDIS_URL) sett(await (await redis()).get(NOKKEL) ?? '');
  return ra ? JSON.parse(ra) : nytt();
}

let ko = Promise.resolve();
/** Endringer på samme tjener går etter tur. Mellom tjenere avgjør BYTT. */
export const endre = (fn) => (ko = ko.catch(() => {}).then(() => utfor(fn)));

async function utfor(fn) {
  const k = process.env.REDIS_URL ? await redis() : null;
  for (let i = 0, fersk = !k; i < 12; i++) {
    const for_ = ra;
    const s = for_ ? JSON.parse(for_) : nytt();
    let svar, feil;
    try { svar = fn(s); } catch (e) { feil = e; }
    if (feil || svar === false) {
      if (fersk) { if (feil) throw feil; return false; }
      await hent(); fersk = true; continue; // kanskje vi bare hadde gammel kunnskap
    }
    s.nr += 1;
    const ny = JSON.stringify(s);
    if (!k) { sett(ny); return true; }
    if (await k.eval(BYTT, { keys: [NOKKEL], arguments: [for_, ny] })) {
      sett(ny);
      k.publish(NOKKEL, ny).catch(() => {});
      return true;
    }
    ra = await k.get(NOKKEL) ?? '';
    if (ra) lytter(JSON.parse(ra));
  }
  throw new Error('Fikk ikke lagret.');
}

const minne = new Map();
/** Teller opp, og glemmer etter så mange sekunder. */
export async function tell(navn, sekunder) {
  if (process.env.REDIS_URL) {
    const k = await redis();
    const n = await k.incr(`${NOKKEL}:${navn}`);
    if (n === 1) await k.expire(`${NOKKEL}:${navn}`, sekunder);
    return n;
  }
  const na = Date.now();
  const f = minne.get(navn);
  const ny = f && f.til > na ? { n: f.n + 1, til: f.til } : { n: 1, til: na + sekunder * 1000 };
  minne.set(navn, ny);
  return ny.n;
}
