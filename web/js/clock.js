// ?klokke=2026-12-31T23:59:40 lar deg øve på midnatt uten å vente.
import { html, useEffect, useState } from '/vendor/preact-htm.js';
import { fireworks } from './fireworks.js';

const fake = Date.parse(new URLSearchParams(location.search).get('klokke') ?? '');
const offset = Number.isNaN(fake) ? 0 : fake - Date.now();
const MIDNIGHT = new Date(2027, 0, 1).getTime();
const pad = (n) => String(n).padStart(2, '0');

export function useCountdown() {
  const [left, setLeft] = useState(() => MIDNIGHT - Date.now() - offset);
  useEffect(() => {
    const tick = setInterval(() => setLeft(MIDNIGHT - Date.now() - offset), 200);
    return () => clearInterval(tick);
  }, []);
  return Math.ceil(left / 1000);
}

export function Countdown() {
  const left = useCountdown();
  if (left <= 0) return html`<p class="countdown"><b>Godt nytt år</b></p>`;
  const days = Math.floor(left / 86400);
  const clock = `${pad(Math.floor(left / 3600) % 24)}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`;
  return html`<p class="countdown">
    <b>${days > 0 && html`${days}<small>d</small> `}${clock}</b>
    <span>til 2027</span>
  </p>`;
}

/** Tar over hele skjermen de siste ti sekundene, og feirer til noen trykker. */
export function Midnight() {
  const left = useCountdown();
  const [closed, close] = useState(false);
  const counting = left <= 10 && left > 0;
  const party = left <= 0 && left > -120;
  useEffect(() => {
    if (!party || closed) return;
    fireworks.front(true);
    fireworks.salute(14);
    fireworks.show(60_000);
    return () => { fireworks.stop(); fireworks.front(false); };
  }, [party, closed]);
  if (closed || !(counting || party)) return null;
  return html`<button type="button" class="midnight" onClick=${() => close(true)} aria-label="Lukk nedtellingen">
    ${counting ? html`<b key=${left} class="count">${left}</b>` : html`<b class="greeting">Godt nytt år</b>`}
  </button>`;
}
