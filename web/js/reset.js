import { html, useEffect, useRef, useState } from '/vendor/preact-htm.js';
import { pickDoubles } from '/shared/game.js';
import { dispatch } from './store.js';

/** Spør én gang til før alt nullstilles. Kan angres fra poengoversikten. */
export function ResetButton({ className = 'quiet' }) {
  const [sure, setSure] = useState(false);
  if (!sure) return html`<button type="button" class=${`btn ${className}`} onClick=${() => setSure(true)}>Nullstill spillet</button>`;
  return html`
    <button type="button" class="btn danger" onClick=${() => { setSure(false); dispatch('reset', { doubles: pickDoubles() }); }}>Ja, start på nytt</button>
    <button type="button" class=${`btn ${className}`} onClick=${() => setSure(false)}>Avbryt</button>`;
}

/** Kjører når spillet nullstilles, også når det skjer fra en annen skjerm. */
export function useReset(state, run) {
  const round = state ? state.round ?? 0 : null;
  const last = useRef(round);
  useEffect(() => {
    const before = last.current;
    last.current = round;
    if (before !== null && before !== round) run(); // null = spillet var ikke lastet ennå
  }, [round]);
}
