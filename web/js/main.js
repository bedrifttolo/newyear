import { html, render, useEffect, useLayoutEffect, useState } from '/vendor/preact-htm.js';
import { CLUES } from '/shared/game.js';
import { connect, useGame } from './store.js';
import { fireworks } from './fireworks.js';
import { goTo, lockScroll, startScenes, step } from './scenes.js';
import { Cage, ENTER, Hero, Lineup, Minutes, Secret, SendForward, Stocks } from './games.js';
import { Clue, Final, Jeopardy } from './jeopardy.js';
import { Results, ScoreBar, ScoreSheet } from './score.js';
import { Midnight } from './clock.js';
import { useReset } from './reset.js';

const OPEN = 'nyttarsleker.aapen';
const readOpen = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(OPEN));
    return saved?.kind === 'final' || (saved?.kind === 'clue' && CLUES.has(saved.id)) ? saved : null;
  } catch { return null; }
};

function App() {
  const game = useGame();
  const [open, setOpen] = useState(readOpen);
  const [sounds, setSounds] = useState({});
  const ready = !!game;
  // Ny runde: lukk det som er åpent og begynn på forsiden
  useReset(game?.state, () => { fireworks.clear(); setOpen(null); lockScroll(false); goTo('start'); });

  useEffect(() => { fetch('/api/sounds').then((r) => r.json()).then(setSounds, () => {}); }, []);
  useLayoutEffect(() => {
    if (!ready) return;
    startScenes((id) => ENTER[id]?.());
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    lockScroll(!!open);
    if (open) fireworks.clear();
    fireworks.front(!!open);
    document.body.classList.toggle('covered', !!open);
    try { localStorage.setItem(OPEN, JSON.stringify(open && open.kind !== 'sheet' ? { kind: open.kind, id: open.id } : null)); } catch { /* privat vindu */ }
  }, [ready, open]);
  useEffect(() => {
    const onKey = (event) => {
      if (open || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('input, textarea')) return;
      if (/^[1-6]$/.test(event.key)) goTo(`spill-${event.key}`);
      else if (event.key === '0' || event.key === 'Home') goTo('start');
      else if (event.key === '7' || event.key === 'End') goTo('resultat');
      else if (['PageDown', 'ArrowRight', 'ArrowDown'].includes(event.key)) step(1);
      else if (['PageUp', 'ArrowLeft', 'ArrowUp'].includes(event.key)) step(-1);
      else return;
      event.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  if (!game) return html`<p class="loading">Henter poengene …</p>`;
  const { state } = game;
  const close = () => setOpen(null);
  return html`
    <main inert=${!!open}>
      <${Hero} state=${state} />
      <${Lineup} state=${state} />
      <${Minutes} state=${state} />
      <${SendForward} state=${state} />
      <${Jeopardy} state=${state} open=${setOpen} />
      <${Stocks} state=${state} />
      <${Cage} state=${state} />
      <${Secret} state=${state} />
      <${Results} state=${state} />
    </main>
    ${open?.kind === 'clue' && html`<${Clue} key=${open.id} state=${state} id=${open.id} rect=${open.rect} sounds=${sounds} close=${close} />`}
    ${open?.kind === 'final' && html`<${Final} state=${state} close=${close} />`}
    ${open?.kind === 'sheet' && html`<${ScoreSheet} game=${game} close=${close} />`}
    <${ScoreBar} game=${game} openSheet=${() => setOpen((now) => (now?.kind === 'sheet' ? null : now ?? { kind: 'sheet' }))} />
    <${Midnight} />`;
}

// Videoen skal alltid gå. Nettlesere kan pause den når fanen skjules eller maskinen sover.
const video = document.getElementById('video');
const keepPlaying = () => { if (video.paused && !document.hidden) video.play().catch(() => {}); };
video.muted = true;
video.addEventListener('pause', keepPlaying);
video.addEventListener('ended', () => { video.currentTime = 0; keepPlaying(); });
for (const event of ['visibilitychange', 'pointerdown', 'focus', 'pageshow']) addEventListener(event, keepPlaying, true);
setInterval(keepPlaying, 4000);

const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
connect();
