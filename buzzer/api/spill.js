// Én tjener for alt: vertens innlogging over vanlig HTTP, og sanntid over WebSocket.
import { createHash, randomUUID } from 'node:crypto';
import http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { endre, hent, paEndring, tell } from '../lib/lager.js';
import * as regler from '../lib/regler.js';
import { UT, erVert, kake, riktig } from '../lib/vert.js';

const { Feil } = regler;

/* ---------- innlogging ---------- */
const server = http.createServer(async (inn, ut) => {
  const svar = (status, data, hoder) => { ut.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...hoder }); ut.end(JSON.stringify(data)); };
  try {
    if (inn.method === 'GET') return svar(200, { vert: erVert(inn.headers.cookie) });
    if (inn.method !== 'POST' || !inn.headers['content-type']?.startsWith('application/json')) return svar(400, { feil: 'Ugyldig forespørsel.' });
    let tekst = '';
    for await (const bit of inn) { tekst += bit; if (tekst.length > 1000) return svar(413, { feil: 'Ugyldig forespørsel.' }); }
    let data;
    try { data = JSON.parse(tekst) ?? {}; } catch { return svar(400, { feil: 'Ugyldig forespørsel.' }); }
    if (data.gjor === 'ut') return svar(200, {}, { 'set-cookie': UT });
    if (data.gjor !== 'inn') return svar(400, { feil: 'Ugyldig forespørsel.' });
    // Gjestene er på samme nett som verten, så bare feil forsøk telles, og grensen er romslig
    const nett = `feil:${createHash('sha256').update(`${process.env.NOKKEL}${inn.headers['x-real-ip'] ?? ''}`).digest('hex').slice(0, 16)}`;
    const n = await tell(nett, 600);
    if (n > 20) return svar(429, { feil: 'For mange forsøk. Prøv igjen om ti minutter.' });
    if (!riktig(data.epost, data.kode)) return svar(401, { feil: 'Feil e-post eller kode.' });
    return svar(200, {}, { 'set-cookie': kake() });
  } catch (e) { console.error(e); if (!ut.headersSent) svar(500, { feil: 'Noe gikk galt. Prøv igjen.' }); }
});

/* ---------- sanntid ---------- */
const sammeSted = ({ origin, req }) => { try { return new URL(origin).host === (req.headers['x-forwarded-host'] ?? req.headers.host); } catch { return false; } };
const wss = new WebSocketServer({ server, maxPayload: 2000, verifyClient: (i) => wss.clients.size < 200 && sammeSted(i) });

const send = (ws, data) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };
const vis = (ws, s) => send(ws, { type: 'bilde', ...regler.bilde(s, ws.id) });

let klokke;
paEndring((s) => {
  for (const ws of wss.clients) if (ws.klar) vis(ws, s);
  // Fristen er ute: første tjener som rekker det, kårer vinneren
  clearTimeout(klokke);
  if (s.trykk.length && !s.vinner) klokke = setTimeout(() => endre((d) => regler.avgjor(d, Date.now())).catch(console.error), Math.max(0, s.frist - Date.now()));
});

const LAGENE = {
  lag: (s, m, ws) => regler.taLag(s, ws.id, m.lag, ws.kobling),
  lyd: (s, m, ws) => regler.velgLyd(s, ws.id, m.lyd),
  forlat: (s, m, ws) => regler.forlat(s, ws.id),
  trykk: (s, m, ws, na) => regler.trykk(s, ws.id, m.runde, m.t, na),
};
const VERTEN = {
  apne: (s, m, ws, na) => regler.apne(s, na),
  steng: regler.steng,
  feil: (s, m, ws, na) => regler.feilSvar(s, na),
  ferdig: regler.ferdig,
  over: (s, m) => regler.staOver(s, m.lag),
  frigjor: (s, m) => regler.frigjor(s, m.lag),
  restart: regler.restart,
};
const finn = (bord, navn) => (Object.hasOwn(bord, navn) ? bord[navn] : null);

wss.on('connection', (ws, inn) => {
  ws.kobling = randomUUID();
  ws.vert = erVert(inn.headers.cookie);
  ws.on('error', () => {});
  ws.on('close', () => { if (ws.id) endre((s) => regler.kobleFra(s, ws.kobling)).catch(console.error); });
  ws.on('message', async (ra) => {
    const na = Date.now();
    let m;
    try { m = JSON.parse(ra); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.gjor === 'klokke') return send(ws, { type: 'klokke', k: m.k, t: na });
    try {
      if (m.gjor === 'hei') {
        await hent();
        if (typeof m.id === 'string' && /^[\w-]{16,64}$/.test(m.id) && !ws.id) {
          ws.id = m.id;
          await endre((s) => regler.kobleTil(s, ws.id, ws.kobling, m.husk));
        }
        ws.klar = true;
        return vis(ws, await hent());
      }
      const handling = finn(LAGENE, m.gjor) && ws.id ? LAGENE[m.gjor] : ws.vert && finn(VERTEN, m.gjor);
      if (!handling) return send(ws, { type: 'feil', feil: 'Logg inn som vert.', vert: false });
      if (!await endre((s) => handling(s, m, ws, na))) vis(ws, await hent());
    } catch (e) {
      if (!(e instanceof Feil)) console.error(e);
      send(ws, { type: 'feil', feil: e instanceof Feil ? e.message : 'Noe gikk galt. Prøv igjen.' });
    }
  });
});

export default server;
