import { html, useEffect, useState } from '/vendor/preact-htm.js';
import { BID_TASK, playableStatements, started } from '/shared/game.js';
import { BID_SECONDS, HOST } from '/shared/content.js';
import { dispatch } from './store.js';
import { fireworks, TEAM_COLORS } from './fireworks.js';
import { Cell, Rail, Slam, Timer, cx, useTimer } from './ui.js';
import { Countdown } from './clock.js';
import { goTo } from './scenes.js';
import { ResetButton, useReset } from './reset.js';

export const GAMES = ['6 minutes', 'Send frem en person', 'Jeopardy', 'Nyttårsbørsen', 'Cage', 'Hemmelige oppdrag'];

export function Scene({ id, className, children }) {
  return html`<section class=${cx('scene', className)} id=${id}><div class="stage">${children}</div></section>`;
}

export function Hero({ state }) {
  return html`<${Scene} id="start" className="hero">
    <div>
      <${Countdown} />
      ${started(state) && html`<div class="actions"><${ResetButton} /></div>`}
    </div>
    <nav aria-label="Spillene">
      <ol>${GAMES.map((name, i) => html`<li><button type="button" onClick=${() => goTo(`spill-${i + 1}`)}>${name}</button></li>`)}</ol>
    </nav>
    <${Slam} as="h1">Nyttårsleker<//>
  <//>`;
}

export function Lineup({ state }) {
  return html`<${Scene} id="lag" className="lineup">
    ${state.teams.map((team) => html`<div class="squad" data-team=${team.id} key=${team.id}>
      <h2>${team.name}</h2>
      <p>${team.people.map((p, i) => html`<span class="pop" style=${{ '--i': i }}>${p.name}</span> `)}</p>
    </div>`)}
    <div class="squad host">
      <h2>Programleder</h2>
      <p><span class="pop" style="--i:0">${HOST}</span></p>
    </div>
  <//>`;
}

export function Minutes({ state }) {
  return html`<${Scene} id="spill-1" className="minutes">
    <div class="top">
      <${Slam}>6 minutes<//>
      <p class="rule">Tre runder på mobilen. Laget som taper, får −1. De to andre får +1 hver. Trykk på laget som tapte.</p>
    </div>
    <${Rail} teams=${state.teams}>${(team) => state.minutes.map((loser, round) => html`
      <${Cell} key=${round} label=${`Runde ${round + 1}`} on=${loser && loser !== team.id} tone=${loser === team.id && 'minus'}
        value=${!loser ? 'Tapte' : loser === team.id ? '−1' : '+1'}
        aria-pressed=${loser === team.id}
        onClick=${() => dispatch('minutes', { round, loser: loser === team.id ? null : team.id })} />`)}
    <//>
  <//>`;
}

function BidControls({ state }) {
  const timer = useTimer(BID_SECONDS);
  const { bid } = state;
  const bidder = state.teams.find((t) => t.id === bid.team);
  const result = (value) => dispatch('bidResult', { result: bid.result === value ? null : value });
  return html`<div class="bid">
    <div class="stepper" role="group" aria-label="Høyeste bud">
      <button type="button" aria-label="Ett færre" onClick=${() => dispatch('bidCount', { count: bid.count - 1 })}>−</button>
      <output>${bid.count}</output>
      <button type="button" aria-label="Ett til" onClick=${() => dispatch('bidCount', { count: bid.count + 1 })}>+</button>
    </div>
    <${Timer} timer=${timer} seconds=${BID_SECONDS} />
    ${bidder && html`<div class="verdict">
      <button type="button" class=${cx('btn', bid.result === 'made' && 'chosen')} aria-pressed=${bid.result === 'made'} onClick=${() => result('made')}>${bidder.name} klarte det</button>
      <button type="button" class=${cx('btn', bid.result === 'failed' && 'chosen')} aria-pressed=${bid.result === 'failed'} onClick=${() => result('failed')}>Klarte det ikke</button>
    </div>`}
  </div>`;
}

export function SendForward({ state }) {
  const firstClosed = state.tasks.findIndex((t) => !t.open);
  const [index, setIndex] = useState(firstClosed < 0 ? 0 : firstClosed);
  useReset(state, () => setIndex(0));
  const { open } = state.tasks[index];
  const task = state.taskText[index];
  const isBid = index === BID_TASK;
  const flip = () => {
    dispatch('flip', { task: index, open: !open });
    if (!open) fireworks.salute(3);
  };
  return html`<${Scene} id="spill-2" className="forward">
    <div class="top split">
      <div>
        <${Slam}>Send frem den som<//>
        <div class="choices">${state.taskText.map((t, i) => html`
          <button type="button" class=${cx('choice', i === index && 'on')} aria-pressed=${i === index} onClick=${() => setIndex(i)}>${t.title}</button>`)}
        </div>
        ${open && isBid && html`<${BidControls} state=${state} />`}
      </div>
      <button type="button" class=${cx('card', open && 'open')} key=${index} onClick=${flip} aria-label=${open ? 'Snu kortet tilbake' : 'Snu kortet'}>
        <span class="card-in">
          <span class="card-back"><b>Snu kortet</b></span>
          <span class="card-front" style=${{ '--fit': task.text.length < 220 ? 1.3 : task.text.length < 340 ? 1.05 : 0.78 }}>${open && task.text}</span>
        </span>
      </button>
    </div>
    <${Rail} teams=${state.teams} className=${!open && 'waiting'}>${(team) => {
      if (!isBid) {
        const won = state.tasks[index].winners.includes(team.id);
        return html`<${Cell} label=${won ? 'Vant' : 'Vant runden'} value="+1" on=${won} disabled=${!open}
          onClick=${() => dispatch('taskWin', { task: index, team: team.id, won: !won })} />`;
      }
      const mine = state.bid.team === team.id;
      const { result } = state.bid;
      const points = !state.bid.team || !result ? '' : result === 'made' ? (mine ? '+3' : '0') : mine ? '0' : '+2';
      return html`<${Cell} label=${mine ? `Bød ${state.bid.count}` : 'Bød høyest'} value=${points} on=${result ? points !== '0' : mine} disabled=${!open}
        onClick=${() => dispatch('bidTeam', { team: mine ? null : team.id })} />`;
    }}<//>
  <//>`;
}

/** Svarte felt med faste lengder, så ingen kan gjette noe ut fra bredden. */
const Redacted = ({ widths }) => widths.map((w) => html`<i class="bar" style=${{ width: `${w}em` }}></i>`);

export function Stocks({ state }) {
  const list = playableStatements(state);
  const firstLeft = list.findIndex((s) => !state.statementPlay[s.id]?.answered);
  const [at, setAt] = useState(firstLeft < 0 ? 0 : firstLeft);
  useReset(state, () => setAt(0));
  const index = Math.min(at, list.length - 1);
  const item = list[index];
  if (!item) {
    return html`<${Scene} id="spill-4" className="stocks">
      <div class="top"><${Slam}>Nyttårsbørsen<//><p class="rule">Ingen påstander er lagt inn ennå.</p></div>
    <//>`;
  }
  const play = state.statementPlay[item.id] ?? {};
  const answer = () => {
    dispatch('sAnswer', { id: item.id });
    fireworks.salute(5);
  };
  return html`<${Scene} id="spill-4" className="stocks">
    <div class="top">
      <header>
        <${Slam}>Nyttårsbørsen<//>
        <div class="pager" role="group" aria-label="Velg påstand">${list.map((s, i) => html`
          <button type="button" class=${cx(i === index && 'on', state.statementPlay[s.id]?.answered && 'done')} aria-label=${`Påstand ${i + 1}`} aria-pressed=${i === index} onClick=${() => setAt(i)}>${i + 1}</button>`)}
        </div>
      </header>
      <div class="statement" key=${item.id}>
        ${play.shown
          ? html`<p class="quote reveal">${item.text}</p>`
          : html`<button type="button" class="quote hidden-text" onClick=${() => dispatch('sShow', { id: item.id })}>
              <span class="sr">Vis påstand ${index + 1}</span><span aria-hidden="true"><${Redacted} widths=${[2.1, 1.2, 3, 1.6, 2.6, 3.4, 1.4, 2.2]} /></span><b aria-hidden="true">Vis påstand ${index + 1}</b>
            </button>`}
        ${play.shown && (play.answered
          ? html`<p class="person reveal">${item.answer}</p>`
          : html`<button type="button" class="btn" onClick=${answer}>Vis hvem det er</button>`)}
        ${play.answered && index < list.length - 1 && html`<button type="button" class="btn quiet" onClick=${() => setAt(index + 1)}>Neste påstand</button>`}
      </div>
    </div>
    <${Rail} teams=${state.teams} className=${cx('pair', !play.shown && 'waiting')}>${(team) => {
      const mark = play.marks?.[team.id];
      const set = (value) => dispatch('sMark', { id: item.id, team: team.id, mark: mark === value ? null : value });
      return html`
        <${Cell} label="Riktig" value="+1" on=${mark === 'right'} disabled=${!play.shown} onClick=${() => set('right')} />
        <${Cell} label="Feil" value="−1" tone=${mark === 'wrong' && 'minus'} aria-pressed=${mark === 'wrong'} disabled=${!play.shown} onClick=${() => set('wrong')} />`;
    }}<//>
  <//>`;
}

function Counter({ label, count, sign, onChange }) {
  return html`<div class=${cx('counter', count > 0 && (sign > 0 ? 'on' : 'minus'))} role="group" aria-label=${label}>
    <button type="button" class="less" disabled=${!count} aria-label=${`${label}: trekk fra én`} onClick=${() => onChange(count - 1)}>−</button>
    <button type="button" class="more" onClick=${() => onChange(count + 1)}>
      <span class="cell-label">${label}</span><span class="cell-value">${count ? `${sign > 0 ? '+' : '−'}${count}` : sign > 0 ? '+1' : '−1'}</span>
    </button>
  </div>`;
}

export function Cage({ state }) {
  return html`<${Scene} id="spill-5" className="cage">
    <div class="bars" aria-hidden="true">${[...Array(13)].map((_, i) => html`<i style=${{ '--d': `${Math.round(Math.random() * 260)}ms`, '--x': i }}></i>`)}</div>
    <div class="top">
      <${Slam}>Cage<//>
      <p class="rule">Hvert lag sender to valgfrie til Cage. Utfordringen skjer i virkeligheten, ikke på skjermen.</p>
    </div>
    <${Rail} teams=${state.teams}>${(team) => {
      const score = state.cage[team.id];
      const set = (field) => (count) => dispatch('cage', { team: team.id, field, count });
      return html`
        <${Counter} label="Caget noen" sign=${1} count=${score.caught} onChange=${set('caught')} />
        <${Counter} label="Ble caget" sign=${-1} count=${score.lost} onChange=${set('lost')} />`;
    }}<//>
  <//>`;
}

export function Secret({ state }) {
  return html`<${Scene} id="spill-6" className="secret">
    <div class="top">
      <${Slam}>Hemmelige oppdrag<//>
      <p class="rule">Hvem klarte oppdraget sitt? Trykk på navnet. Hver person gir laget +1.</p>
    </div>
    <${Rail} teams=${state.teams}>${(team) => team.people.map((p) => {
      const done = !!state.secret[p.id];
      return html`<${Cell} key=${p.id} label=${p.name} value=${done ? '+1' : ''} on=${done}
        onClick=${() => dispatch('secret', { person: p.id, done: !done })} />`;
    })}<//>
  <//>`;
}

export const ENTER = {
  start: () => fireworks.salute(8),
  lag: () => fireworks.salute(6, Object.values(TEAM_COLORS), ['peony', 'ring']),
  'spill-1': () => fireworks.salute(6),
  'spill-2': () => fireworks.salute(3, undefined, ['palm', 'willow']),
  'spill-3': () => fireworks.salute(5, ['#ffc247', '#4a5cff', '#ffffff'], ['ring', 'crackle']),
  'spill-4': () => fireworks.salute(4, ['#3df07a', '#ff4a35'], ['peony', 'crackle']),
  'spill-6': () => fireworks.salute(6, undefined, ['willow', 'crackle']),
  resultat: () => fireworks.salute(10),
};
