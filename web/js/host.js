// Programlederens side: fasit, redigering og nullstilling. Skal ikke vises på storskjermen.
import { html, render, useEffect, useState } from '/vendor/preact-htm.js';
import { CATEGORIES, FINAL } from '/shared/content.js';
import { connect, dispatch, useGame } from './store.js';
import { fmt } from './ui.js';
import { ResetButton } from './reset.js';

const newId = () => `n${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('')}`;

/** Skjema med egen kladd, så en endring fra en annen skjerm ikke visker ut det man holder på med. */
function useDraft(source) {
  const [draft, setDraft] = useState(source);
  const [dirty, setDirty] = useState(false);
  const key = JSON.stringify(source);
  useEffect(() => { if (!dirty) setDraft(source); }, [key]);
  return {
    draft, dirty,
    change: (next) => { setDirty(true); setDraft(next); },
    saved: () => setDirty(false),
  };
}

function Save({ dirty }) {
  return html`<div class="save"><button class="btn" disabled=${!dirty}>Lagre</button><span role="status">${dirty ? 'Ikke lagret ennå' : 'Lagret'}</span></div>`;
}

function Statements({ state }) {
  const { draft, dirty, change, saved } = useDraft(state.statements);
  const edit = (i, field, value) => change(draft.map((s, j) => (j === i ? { ...s, [field]: value } : s)));
  const submit = (e) => { e.preventDefault(); dispatch('editStatements', { statements: draft }); saved(); };
  return html`<form onSubmit=${submit}>
    ${draft.map((s, i) => html`<div class="row" key=${s.id}>
      <label>Påstand ${i + 1}<input value=${s.text} placeholder="Hvem i rommet …" onInput=${(e) => edit(i, 'text', e.target.value)} /></label>
      <label>Hvem er det?<input value=${s.answer} onInput=${(e) => edit(i, 'answer', e.target.value)} /></label>
    </div>`)}
    <div class="save"><button type="button" class="btn quiet" onClick=${() => change([...draft, { id: newId(), text: '', answer: '' }])}>Legg til en påstand</button></div>
    <${Save} dirty=${dirty} />
  </form>`;
}

function Team({ team }) {
  const { draft, dirty, change, saved } = useDraft(team);
  const submit = (e) => { e.preventDefault(); dispatch('editTeam', { team: team.id, name: draft.name, people: draft.people.filter((p) => p.name.trim()) }); saved(); };
  return html`<form onSubmit=${submit}><fieldset data-team=${team.id}>
    <label>Lagnavn<input value=${draft.name} maxlength="24" onInput=${(e) => change({ ...draft, name: e.target.value })} /></label>
    ${draft.people.map((p, i) => html`<label key=${p.id}>Person ${i + 1}<input value=${p.name} maxlength="24"
      onInput=${(e) => change({ ...draft, people: draft.people.map((q) => (q.id === p.id ? { ...q, name: e.target.value } : q)) })} /></label>`)}
    <div class="save"><button type="button" class="btn quiet" onClick=${() => change({ ...draft, people: [...draft.people, { id: newId(), name: '' }] })}>Legg til en person</button></div>
    <${Save} dirty=${dirty} />
  </fieldset></form>`;
}

function Tasks({ state }) {
  const { draft, dirty, change, saved } = useDraft(state.taskText);
  const edit = (i, field, value) => change(draft.map((t, j) => (j === i ? { ...t, [field]: value } : t)));
  const submit = (e) => { e.preventDefault(); dispatch('editTasks', { tasks: draft }); saved(); };
  return html`<form onSubmit=${submit}>
    ${draft.map((t, i) => html`<fieldset>
      <label>Send frem den som …<input value=${t.title} maxlength="80" onInput=${(e) => edit(i, 'title', e.target.value)} /></label>
      <label>Oppgaven på kortet<textarea maxlength="600" value=${t.text} onInput=${(e) => edit(i, 'text', e.target.value)}></textarea></label>
    </fieldset>`)}
    <${Save} dirty=${dirty} />
  </form>`;
}

function CheatSheet({ sounds }) {
  return CATEGORIES.filter((c) => c.kind !== 'majority').map((cat) => html`<table>
    <caption>${cat.name}</caption>
    <tbody>${cat.clues.map((clue) => {
      const id = `${cat.id}-${clue.value}`;
      const withSound = cat.kind === 'sound' || cat.kind === 'sample';
      return html`<tr><th scope="row">${clue.value}</th><td>${clue.play ?? clue.text}${withSound && html`<br /><small>${sounds[id] ? 'Lydfil ligger klar' : html`Lydfil mangler: <code>lyder/${id}.mp3</code>`}</small>`}</td><td>${clue.answer}${sounds[`${id}-fasit`] && html`<br /><small>Lydfil ligger klar</small>`}</td></tr>`;
    })}</tbody>
  </table>`);
}

function Host() {
  const game = useGame();
  const [sounds, setSounds] = useState({});
  useEffect(() => { fetch('/api/sounds').then((r) => r.json()).then(setSounds, () => {}); }, []);
  if (!game) return html`<p class="loading">Henter …</p>`;
  const { state, online, waiting, undo, problem } = game;
  return html`
    ${(!online || problem) && html`<p class="status" role="status">${problem ?? `Mistet kontakten med serveren. ${waiting ? 'Endringene lagres når den er tilbake.' : 'Prøver igjen.'}`}</p>`}
    <h1>Programleder</h1>
    <p class="warn">Her står alle svarene. Bruk mobilen, og ikke åpne siden på storskjermen.</p>
    <p>Alt du lagrer her, vises på storskjermen med en gang.</p>

    <h2>Nyttårsbørsen</h2>
    <p>Bare påstander der begge feltene er fylt ut, kommer med i spillet.</p>
    <${Statements} state=${state} />

    <h2>Fasit til Jeopardy</h2>
    <${CheatSheet} sounds=${sounds} />
    <table><caption>Final Jeopardy</caption><tbody><tr><td>${FINAL.text}</td><td>${fmt(FINAL.answer)} minutter</td></tr></tbody></table>

    <h2>Send frem en person</h2>
    <${Tasks} state=${state} />

    <h2>Lagene</h2>
    ${state.teams.map((team) => html`<${Team} key=${team.id} team=${team} />`)}

    <h2>Angre og nullstill</h2>
    <p>Nullstilling fjerner alle poeng og legger alle ruter tilbake. Lag, påstander og oppgaver beholdes. Du kan angre det etterpå.</p>
    <div class="save">
      <button type="button" class="btn quiet" disabled=${!undo} onClick=${() => dispatch('undo')}>${undo ? `Angre ${undo}` : 'Ingenting å angre'}</button>
      <${ResetButton} />
    </div>`;
}

const root = document.getElementById('app');
root.textContent = '';
render(html`<${Host} />`, root);
connect();
