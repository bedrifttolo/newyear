import { html, useEffect, useLayoutEffect, useRef, useState } from '/vendor/preact-htm.js';
import { PARTS, scores } from '/shared/game.js';
import { dispatch } from './store.js';
import { fireworks, TEAM_COLORS } from './fireworks.js';
import { Scene } from './games.js';
import { Slam, cx, fmt, signed } from './ui.js';
import { ResetButton, useReset } from './reset.js';

export function ScoreBar({ game, openSheet }) {
  const { state, online, waiting, problem } = game;
  const points = scores(state);
  const totals = state.teams.map((t) => points[t.id].total);
  const best = Math.max(...totals);
  const someoneLeads = totals.some((t) => t !== best);
  const refs = useRef({});
  const before = useRef(null);
  useLayoutEffect(() => {
    if (before.current) {
      state.teams.forEach((team, i) => {
        const change = totals[i] - before.current[i];
        if (!change) return;
        const box = refs.current[team.id].getBoundingClientRect();
        if (change > 0) fireworks.fountain(box.left + box.width / 2, box.top, TEAM_COLORS[team.id], Math.min(1 + change / 4, 2));
        else fireworks.fizzle(box.left + box.width / 2, box.top);
      });
    }
    before.current = totals;
  }, [totals.join()]);
  return html`<footer class="scorebar" aria-label="Poengtavle">
    ${(!online || problem) && html`<p class="status" role="status">${problem
      ?? (waiting ? `Mistet kontakten med serveren. ${waiting} ${waiting === 1 ? 'endring' : 'endringer'} lagres når den er tilbake.` : 'Mistet kontakten med serveren. Prøver igjen.')}</p>`}
    ${state.teams.map((team, i) => html`<div class=${cx('team', someoneLeads && totals[i] === best && 'leads')} data-team=${team.id} key=${team.id} ref=${(el) => { if (el) refs.current[team.id] = el; }}>
      <button type="button" class="total" onClick=${openSheet} aria-label=${`${team.name}: ${fmt(totals[i])} poeng. Åpne poengoversikten`}>
        <span class="team-name">${team.name}</span>
        <b key=${totals[i]}>${fmt(totals[i])}</b>
      </button>
      <button type="button" class="nudge" aria-label=${`Trekk 1 fra ${team.name}`} onClick=${() => dispatch('adjust', { team: team.id, delta: -1 })}>−</button>
      <button type="button" class="nudge" aria-label=${`Gi 1 til ${team.name}`} onClick=${() => dispatch('adjust', { team: team.id, delta: 1 })}>+</button>
    </div>`)}
  </footer>`;
}

function Breakdown({ state, children }) {
  const points = scores(state);
  return html`<table class="breakdown">
    <thead><tr><td></td>${state.teams.map((t) => html`<th scope="col" data-team=${t.id}>${t.name}</th>`)}</tr></thead>
    <tbody>${PARTS.map(([key, name]) => html`<tr><th scope="row">${name}</th>
      ${state.teams.map((t) => { const n = points[t.id].parts[key]; return html`<td class=${cx(!n && 'zero')}>${n ? signed(n) : '0'}</td>`; })}</tr>`)}
    </tbody>
    <tfoot>${children ?? html`<tr><th scope="row">Totalt</th>${state.teams.map((t) => html`<td data-team=${t.id}>${fmt(points[t.id].total)}</td>`)}</tr>`}</tfoot>
  </table>`;
}

function TotalField({ team, total }) {
  const [text, setText] = useState(fmt(total));
  useEffect(() => setText(fmt(total)), [total]);
  const save = () => {
    const value = Number(text.replace(/\s/g, '').replace('−', '-').replace(',', '.'));
    if (text.trim() && Number.isFinite(value) && value !== total) dispatch('setTotal', { team: team.id, value });
    else setText(fmt(total));
  };
  return html`<input aria-label=${`Totalsum for ${team.name}`} inputmode="text" autocomplete="off" data-team=${team.id} value=${text}
    onFocus=${(e) => e.target.select()} onInput=${(e) => setText(e.target.value)} onBlur=${save} onKeyDown=${(e) => { if (e.key === 'Enter') e.target.blur(); }} />`;
}

export function ScoreSheet({ game, close }) {
  const { state, undo } = game;
  const points = scores(state);
  const ref = useRef();
  useEffect(() => {
    ref.current.focus({ preventScroll: true });
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  return html`<div class="screen sheet" role="dialog" aria-modal="true" aria-label="Poengoversikt" tabindex="-1" ref=${ref} data-lenis-prevent>
    <header>
      <${Slam}>Poeng<//>
      <div class="actions">
        <button type="button" class="btn quiet" disabled=${!undo} onClick=${() => dispatch('undo')}>${undo ? `Angre ${undo}` : 'Ingenting å angre'}</button>
        <${ResetButton} />
        <button type="button" class="btn" onClick=${close}>Lukk</button>
      </div>
    </header>
    <${Breakdown} state=${state}>
      <tr><th scope="row">Totalt <small>skriv et nytt tall for å rette</small></th>
        ${state.teams.map((t) => html`<td><${TotalField} team=${t} total=${points[t.id].total} /></td>`)}</tr>
    <//>
  </div>`;
}

const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} og ${names.at(-1)}`);

export function Results({ state }) {
  const [crowned, setCrowned] = useState(false);
  useReset(state, () => setCrowned(false));
  const points = scores(state);
  const best = Math.max(...state.teams.map((t) => points[t.id].total));
  const winners = state.teams.filter((t) => points[t.id].total === best);
  useEffect(() => {
    if (!crowned) return;
    fireworks.front(true);
    fireworks.salute(12, winners.map((t) => TEAM_COLORS[t.id]));
    fireworks.show(14_000, [...winners.map((t) => TEAM_COLORS[t.id]), '#ffc247', '#ffffff']);
    const back = setTimeout(() => fireworks.front(false), 17_000);
    return () => { clearTimeout(back); fireworks.stop(); fireworks.front(false); };
  }, [crowned]);
  return html`<${Scene} id="resultat" className="results">
    ${crowned ? html`<div class="winner" data-team=${winners.length === 1 ? winners[0].id : null}>
        <${Slam}>${winners.length === 1 ? `${winners[0].name} vant` : 'Uavgjort'}<//>
        <p>${winners.length === 1 ? list(winners[0].people.map((p) => p.name)) : `${list(winners.map((t) => t.name))} endte på ${fmt(best)} poeng.`}</p>
      </div>
      <${Breakdown} state=${state} />
      <button type="button" class="btn quiet" onClick=${() => setCrowned(false)}>Skjul vinneren</button>`
    : html`<${Slam}>Hvem vant?<//><button type="button" class="btn big" onClick=${() => setCrowned(true)}>Kår vinneren</button>`}
  <//>`;
}
