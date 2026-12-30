// Reglene. Alt ligger i ett dokument, og alle tider er tjenerens klokke i millisekunder.
// Funksjonene endrer dokumentet, og returnerer false når det ikke var noe å gjøre.
import { randomUUID } from 'node:crypto';

export const LAG = ['a', 'b', 'c'];
export const NAVN = { a: 'Lag 1', b: 'Lag 2', c: 'Lag 3' };
export const LYDER = ['buzzer', 'lufthorn', 'sykkelhorn', 'ooga', 'skipshorn', 'bjelle', 'geit', 'hane', 'ku', 'esel', 'kork', 'rap'];

const FORVARSEL = 200; // knappene tennes likt på alle telefonene, også på den med tregest nett
const VINDU = 150; // så lenge ventes det på trykk som kan ha skjedd før det som kom fram først
const MAKS_FORSINKELSE = 400; // eldre enn dette kan ikke et trykk være når det kommer fram

export class Feil extends Error {}

export const nytt = () => ({ okt: randomUUID(), nr: 0, runde: 0, apen: 0, frist: 0, vinner: null, trykk: [], ute: [], lag: { a: null, b: null, c: null } });

const lagTil = (s, id) => LAG.find((l) => id && s.lag[l]?.id === id) ?? null;
const sjekkLag = (l) => { if (!LAG.includes(l)) throw new Feil('Ukjent lag.'); return l; };
const lydLedig = (s, l, lyd) => LYDER.includes(lyd) && !LAG.some((x) => x !== l && s.lag[x]?.lyd === lyd);

/* ---------- lagene ---------- */
export function taLag(s, id, l, kobling, lyd = null) {
  sjekkLag(l);
  if (s.lag[l] && s.lag[l].id !== id) throw new Feil(`${NAVN[l]} er allerede tatt av en annen telefon.`);
  if (s.lag[l]) return false;
  const gammelt = lagTil(s, id);
  lyd ??= gammelt && s.lag[gammelt].lyd;
  if (gammelt) s.lag[gammelt] = null;
  s.lag[l] = { id, lyd: lydLedig(s, l, lyd) ? lyd : null, pa: kobling };
}

export function velgLyd(s, id, lyd) {
  const l = lagTil(s, id);
  if (!l) throw new Feil('Velg lag først.');
  if (!lydLedig(s, l, lyd)) throw new Feil('Et annet lag har den lyden.');
  if (s.lag[l].lyd === lyd) return false;
  s.lag[l].lyd = lyd;
}

export function forlat(s, id) {
  const l = lagTil(s, id);
  if (!l) return false;
  s.lag[l] = null;
}

/** Telefonen er tilbake. Har tjeneren mistet alt siden sist, får laget plassen sin igjen. */
export function kobleTil(s, id, kobling, husk) {
  const l = lagTil(s, id);
  if (l) { s.lag[l].pa = kobling; return; }
  if (husk?.okt && husk.okt !== s.okt && LAG.includes(husk.lag) && !s.lag[husk.lag]) return taLag(s, id, husk.lag, kobling, husk.lyd);
  return false;
}

export function kobleFra(s, kobling) {
  const l = LAG.find((x) => s.lag[x]?.pa === kobling);
  if (!l) return false;
  s.lag[l].pa = null;
}

/* ---------- runden ---------- */
const medNa = (s) => LAG.filter((l) => s.lag[l] && !s.ute.includes(l));

export function trykk(s, id, runde, t, na) {
  const l = lagTil(s, id);
  if (!l || !s.apen || s.vinner || runde !== s.runde || s.ute.includes(l) || s.trykk.some((x) => x.lag === l)) return false;
  const tidligst = Math.max(s.apen, na - MAKS_FORSINKELSE);
  s.trykk.push({ lag: l, t: Math.max(tidligst, Math.min(Number.isFinite(t) ? t : na, Math.max(na, tidligst))) });
  if (s.trykk.length === 1) s.frist = na + VINDU;
  if (medNa(s).every((x) => s.trykk.some((y) => y.lag === x))) s.frist = na; // ingen igjen å vente på
  if (s.frist <= na) avgjor(s, na);
}

export function avgjor(s, na) {
  if (s.vinner || !s.trykk.length || na < s.frist) return false;
  s.trykk.sort((x, y) => x.t - y.t);
  s.vinner = s.trykk[0].lag;
}

const tom = (s) => Object.assign(s, { apen: 0, frist: 0, vinner: null, trykk: [] });

export function apne(s, na) {
  if (s.apen && !s.vinner) return false;
  if (!LAG.some((l) => s.lag[l])) throw new Feil('Ingen lag er med ennå.');
  if (!medNa(s).length) throw new Feil('Alle lagene står over. Ta med minst ett.');
  tom(s);
  s.runde += 1;
  s.apen = na + FORVARSEL;
}

export function steng(s) {
  if (!s.apen || s.vinner) return false;
  tom(s);
}

/** Laget som svarte feil er ute av runden, og de andre får sjansen med en gang. */
export function feilSvar(s, na) {
  if (!s.vinner) return false;
  s.ute.push(s.vinner);
  if (!medNa(s).length) return ferdig(s);
  tom(s);
  apne(s, na);
}

export function ferdig(s) { tom(s); s.ute = []; }

export function staOver(s, l) {
  sjekkLag(l);
  if (s.vinner || s.trykk.length) return false;
  s.ute = s.ute.includes(l) ? s.ute.filter((x) => x !== l) : [...s.ute, l];
  if (s.apen && !medNa(s).length) tom(s);
}

export function frigjor(s, l) {
  if (!s.lag[sjekkLag(l)]) return false;
  s.lag[l] = null;
}

export function restart(s) { ferdig(s); s.lag = { a: null, b: null, c: null }; }

/* ---------- det nettleserne får se ---------- */
/** Aldri id-ene til telefonene, for med dem kunne noen trykket for et annet lag. */
export const bilde = (s, id) => ({
  okt: s.okt, nr: s.nr, runde: s.runde, apen: s.apen, vinner: s.vinner, ute: s.ute, meg: lagTil(s, id),
  trykket: s.trykk.map((x) => x.lag),
  rekke: s.vinner ? s.trykk.map((x) => ({ lag: x.lag, etter: Math.round(x.t - s.trykk[0].t), tid: Math.round(x.t - s.apen) })) : [],
  lag: Object.fromEntries(LAG.map((l) => [l, s.lag[l] && { lyd: s.lag[l].lyd, pa: Boolean(s.lag[l].pa) }])),
});
