import { html, useEffect, useMemo, useRef, useState } from '/vendor/preact-htm.js';

const number = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 1 });
export const fmt = (n) => number.format(n).replace('-', '−');
export const signed = (n) => (n > 0 ? `+${fmt(n)}` : fmt(n));
export const cx = (...names) => names.filter(Boolean).join(' ');

/** Overskrift der hver bokstav smeller inn for seg. */
export function Slam({ children, as = 'h2', className = '' }) {
  const text = String(children);
  const letters = useMemo(() => {
    let i = 0;
    return text.split(' ').map((word) => html`
      <span class="word">${[...word].map((c) => html`<span class="l" style=${{ '--d': `${i++ * 28 + Math.random() * 60}ms` }}>${c}</span>`)}</span>
    `);
  }, [text]);
  return html`<${as} class=${cx('slam', className)}><span class="sr">${text}</span><span aria-hidden="true">${letters}</span><//>`;
}

/** Tre kolonner nederst på scenen, rett over poengtavla til hvert lag. */
export function Rail({ teams, children, className }) {
  return html`<div class=${cx('rail', className)}>
    ${teams.map((team) => html`<div class="col" data-team=${team.id} key=${team.id} role="group" aria-label=${team.name}>${children(team)}</div>`)}
  </div>`;
}

export function Cell({ on, label, value, tone, ...rest }) {
  return html`<button type="button" class=${cx('cell', on && 'on', tone)} aria-pressed=${!!on} ...${rest}>
    <span class="cell-label">${label}</span><span class="cell-value">${value}</span>
  </button>`;
}

let audio;
function timeUp() {
  try {
    audio ??= new AudioContext();
    for (const at of [0, 0.22, 0.44]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'square';
      osc.frequency.value = 330;
      gain.gain.setValueAtTime(0.09, audio.currentTime + at);
      gain.gain.setValueAtTime(0, audio.currentTime + at + 0.14);
      osc.connect(gain).connect(audio.destination);
      osc.start(audio.currentTime + at);
      osc.stop(audio.currentTime + at + 0.15);
    }
  } catch { /* uten lyd går det også */ }
}

export function useTimer(seconds) {
  const [left, setLeft] = useState(null);
  const end = useRef(0);
  const running = left != null && left > 0;
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => {
      const rest = Math.max(0, (end.current - Date.now()) / 1000);
      setLeft(rest);
      if (!rest) timeUp();
    }, 100);
    return () => clearInterval(tick);
  }, [running]);
  return {
    left, running, done: left === 0,
    start() { end.current = Date.now() + seconds * 1000; setLeft(seconds); },
    stop() { setLeft(null); },
  };
}

/** Ni lys som slukner fra kantene og inn mot midten, som på deltakerpultene på TV. */
export function Timer({ timer, seconds }) {
  const share = timer.left == null ? 1 : timer.left / seconds;
  const lit = Math.ceil(share * 5);
  return html`<button type="button" class=${cx('timer', timer.running && 'running', timer.done && 'done')} onClick=${timer.running ? timer.stop : timer.start}>
    <span class="lights" aria-hidden="true">${[...Array(9)].map((_, i) => html`<i class=${Math.abs(i - 4) < lit && !timer.done ? 'lit' : ''}></i>`)}</span>
    <span class="timer-text">${timer.done ? 'Tiden er ute' : timer.running ? Math.ceil(timer.left) : `Start ${seconds} sekunder`}</span>
  </button>`;
}
