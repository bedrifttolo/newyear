import { html, useEffect, useMemo, useRef, useState } from '/vendor/preact-htm.js';
import { CATEGORIES, CLUE_SECONDS, FINAL } from '/shared/content.js';
import { CLUES, boardScore, clueScore, finalResult, jeopardyMark, scores, wagerLimits } from '/shared/game.js';
import { dispatch } from './store.js';
import { fireworks } from './fireworks.js';
import { Cell, Rail, Slam, Timer, cx, fmt, signed, useTimer } from './ui.js';
import { Scene } from './games.js';

const VALUES = [1, 2, 3, 4, 5];

export function Jeopardy({ state, open }) {
  const { cells, picker, deduct } = state.jeopardy;
  const delays = useMemo(() => Object.fromEntries([...CLUES.keys()].map((id) => [id, `${250 + Math.random() * 900}ms`])), []);
  const points = scores(state);
  const left = [...CLUES.keys()].filter((id) => !cells[id]?.used).length;
  return html`<${Scene} id="spill-3" className="jeopardy">
    <header>
      <${Slam}>Jeopardy<//>
      <p>Alle lag svarer på alt, og lagene bytter på å velge. Feil svar ${deduct ? 'trekker like mange poeng og gir' : 'gir'} én valgfri slurk.</p>
      <div class="actions">
        <button type="button" class="btn quiet" aria-pressed=${deduct} onClick=${() => dispatch('jDeduct', { on: !deduct })}>${deduct ? 'Feil svar trekker' : 'Feil svar trekker ikke'}</button>
        <button type="button" class=${cx('btn', left && 'quiet')} onClick=${() => open({ kind: 'final' })}>Final Jeopardy</button>
      </div>
    </header>
    <div class="board">
      ${CATEGORIES.map((cat) => html`<div class="category" key=${cat.id}><span>${cat.name}</span></div>`)}
      ${VALUES.map((value) => CATEGORIES.map((cat) => {
        const id = `${cat.id}-${value}`;
        const used = cells[id]?.used;
        return html`<button type="button" class=${cx('tile', used && 'used')} key=${id} aria-label=${`${cat.name} for ${value} poeng${used ? ', spilt' : ''}`}
          onClick=${(event) => open({ kind: 'clue', id, rect: event.currentTarget.getBoundingClientRect() })}><span style=${{ '--d': delays[id] }}>${value} <small>poeng</small></span></button>`;
      }))}
    </div>
    <${Rail} teams=${state.teams}>${(team) => html`
      <button type="button" class=${cx('podium', picker === team.id && 'on')} aria-pressed=${picker === team.id} onClick=${() => dispatch('jPicker', { team: team.id })}>
        <span class="cell-label">${picker === team.id ? `${team.name} velger` : team.name}</span>
        <span class=${cx('cell-value', points[team.id].parts.jeopardy < 0 && 'negative')}>${fmt(points[team.id].parts.jeopardy)}</span>
      </button>`}
    <//>
  <//>`;
}

/** Fyller skjermen fra ruten man trykket på. */
function Screen({ rect, label, className, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.focus({ preventScroll: true });
    if (!rect || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = ref.current.getBoundingClientRect();
    const from = `inset(${rect.top - box.top}px ${box.right - rect.right}px ${box.bottom - rect.bottom}px ${rect.left - box.left}px)`;
    ref.current.animate([{ clipPath: from }, { clipPath: 'inset(0 0 0 0)' }], { duration: 420, easing: 'cubic-bezier(.7,0,.1,1)' });
  }, []);
  return html`<div class=${cx('screen', className)} role="dialog" aria-modal="true" aria-label=${label} tabindex="-1" ref=${ref} data-lenis-prevent>${children}</div>`;
}

function Wager({ state, clue }) {
  const team = state.teams.find((t) => t.id === state.jeopardy.picker);
  const { min, max, double } = wagerLimits(state, clue.id, team.id);
  const [amount, setAmount] = useState(double);
  const set = (n) => setAmount(Math.max(min, Math.min(max, n)));
  useEffect(() => { fireworks.salute(9, ['#ffc247', '#ffffff']); }, []);
  return html`<div class="double">
    <${Slam}>Dagens dobbel<//>
    <p>Bare ${team.name} svarer, og velger selv hvor mye de satser. Minst ${fmt(min)}, høyst ${fmt(max)} poeng.</p>
    <div class="wager">
      <div class="stepper" role="group" aria-label="Innsats">
        <button type="button" aria-label="Ett mindre" disabled=${amount <= min} onClick=${() => set(amount - 1)}>−</button>
        <output>${fmt(amount)}</output>
        <button type="button" aria-label="Ett mer" disabled=${amount >= max} onClick=${() => set(amount + 1)}>+</button>
      </div>
      <button type="button" class="btn quiet" onClick=${() => set(double)}>Dobbel verdi: ${fmt(double)}</button>
      ${max > double && html`<button type="button" class="btn quiet" onClick=${() => set(max)}>Alt: ${fmt(max)}</button>`}
      <button type="button" class="btn" onClick=${() => dispatch('jWager', { clue: clue.id, team: team.id, amount })}>Vis spørsmålet</button>
    </div>
  </div>`;
}

function Sound({ src }) {
  const audio = useRef();
  const [playing, setPlaying] = useState(false);
  const toggle = () => {
    if (playing) { audio.current.pause(); return; }
    audio.current.currentTime = 0;
    audio.current.play().catch(() => setPlaying(false));
  };
  return html`<div class="sound">
    <audio ref=${audio} src=${src} preload="auto" onPlay=${() => setPlaying(true)} onPause=${() => setPlaying(false)} onEnded=${() => setPlaying(false)}></audio>
    <button type="button" class="btn" onClick=${toggle}>${playing ? 'Stopp lyden' : 'Spill lyden'}</button>
  </div>`;
}

export function Clue({ state, id, rect, sounds, close }) {
  const clue = CLUES.get(id);
  const cell = state.jeopardy.cells[id] ?? {};
  const timer = useTimer(CLUE_SECONDS);
  const waitingForWager = state.jeopardy.doubles.includes(id) && !cell.wager && !cell.shown;
  const majority = clue.kind === 'majority';
  const done = majority ? !!cell.majority : !!cell.shown;
  const leave = () => { dispatch('jClose', { clue: id }); close(); };
  const show = () => { timer.stop(); dispatch('jShow', { clue: id }); };

  useEffect(() => {
    const onKey = (event) => {
      if (event.target.closest?.('button, input')) { if (event.key !== 'Escape') return; }
      if (event.key === 'Escape') leave();
      else if (event.key === ' ' && !waitingForWager) { event.preventDefault(); timer.running ? timer.stop() : timer.start(); }
      else if (event.key === 'Enter' && !waitingForWager && !majority) show();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const length = (clue.text ?? '').length;
  const columns = (team) => {
    if (cell.wager && cell.wager.team !== team.id) return html`<p class="cell idle"><span class="cell-label">Står over</span></p>`;
    const mark = jeopardyMark(state, id, team.id);
    if (majority) {
      const guess = cell.guesses?.[team.id];
      if (cell.majority) {
        const score = clueScore(state, id, team.id);
        return html`<p class=${cx('cell', mark === 'right' && 'on', mark === 'wrong' && 'minus')}>
          <span class="cell-label">${guess ? `Gjettet ${guess.toUpperCase()}` : 'Gjettet ikke'}</span><span class="cell-value">${signed(score)}</span></p>`;
      }
      return ['a', 'b'].map((pick) => html`<${Cell} key=${pick} label="Laget gjetter" value=${pick.toUpperCase()} on=${guess === pick}
        onClick=${() => dispatch('jGuess', { clue: id, team: team.id, pick: guess === pick ? null : pick })} />`);
    }
    const value = cell.wager?.amount ?? clue.value;
    const penalty = cell.wager || state.jeopardy.deduct ? signed(-value) : '0';
    const set = (next) => dispatch('jMark', { clue: id, team: team.id, mark: mark === next ? null : next });
    return html`
      <${Cell} label="Riktig" value=${signed(value)} on=${mark === 'right'} onClick=${() => set('right')} />
      ${clue.kind === 'sample' && html`<${Cell} label="Halvt" value=${signed(value / 2)} on=${mark === 'half'} onClick=${() => set('half')} />`}
      <${Cell} label="Feil" value=${penalty} tone=${mark === 'wrong' && 'minus'} aria-pressed=${mark === 'wrong'} onClick=${() => set('wrong')} />`;
  };

  return html`<${Screen} rect=${rect} label=${`${clue.category} for ${clue.value} poeng`} className="clue">
    <header>
      <p>${clue.category} <b>${fmt(cell.wager?.amount ?? clue.value)} poeng</b></p>
      <div class="actions">
        ${(cell.used || done) && html`<button type="button" class="btn quiet" onClick=${() => { dispatch('jReopen', { clue: id }); close(); }}>Legg ruten tilbake</button>`}
        <button type="button" class="btn" onClick=${leave}>Til brettet</button>
      </div>
    </header>
    ${waitingForWager ? html`<${Wager} state=${state} clue=${clue} />` : html`
      <div class="question">
        ${majority ? html`<div class="versus">
            ${['a', 'b'].map((pick) => html`<button type="button" class=${cx('side', cell.majority === pick && 'won', cell.majority && cell.majority !== pick && cell.majority !== 'tie' && 'lost')}
              aria-pressed=${cell.majority === pick} onClick=${() => dispatch('jMajority', { clue: id, pick: cell.majority === pick ? null : pick })}>
              <b>${pick.toUpperCase()}</b><span>${clue[pick]}</span></button>`)}
          </div>
          <p class="hint">${cell.majority ? 'Trykk igjen for å rette.' : 'Lagene gjetter først. Så stemmer alle samtidig, og du trykker på det flest valgte.'}</p>`
        : clue.kind === 'sound' ? html`<p class="clue-text">Hvor kommer lyden fra?</p>
          ${sounds[id] ? html`<${Sound} src=${sounds[id]} />` : !done && html`<p class="hint">Programlederen spiller av lyden.</p>`}`
        : html`${clue.kind === 'sample' && html`<p class="hint">Hvilken nyere sang har brukt denne?</p>`}
          <p class="clue-text" style=${{ '--fit': length < 45 ? 1.25 : length < 90 ? 1 : 0.82 }}>${clue.text}</p>
          ${clue.kind === 'sample' && sounds[id] && html`<${Sound} src=${sounds[id]} />`}`}
        ${done && !majority && html`<p class="answer reveal">${clue.answer}</p>`}
        ${done && clue.kind === 'sound' && html`<p class="hint">${clue.play}</p>`}
      </div>
      <div class="controls">
        <${Timer} timer=${timer} seconds=${CLUE_SECONDS} />
        ${majority
          ? html`<button type="button" class=${cx('btn', cell.majority !== 'tie' && 'quiet')} aria-pressed=${cell.majority === 'tie'} onClick=${() => dispatch('jMajority', { clue: id, pick: cell.majority === 'tie' ? null : 'tie' })}>Helt likt, alle får poeng</button>`
          : !done && html`<button type="button" class="btn" onClick=${show}>Vis fasit</button>`}
      </div>
      ${(done || majority) && html`<${Rail} teams=${state.teams} className="pair">${columns}<//>`}`}
  <//>`;
}

/** Leser «7,5», «7.5», «14 201 280» og «14.201.280». */
const parse = (value) => {
  const clean = value.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return clean === '' || !Number.isFinite(Number(clean)) ? null : Math.abs(Number(clean));
};

/** Tallfelt som lagrer når man trykker Enter eller går ut av feltet. */
function NumberField({ label, value, onSave, hidden }) {
  const [text, setText] = useState(value == null ? '' : fmt(value));
  useEffect(() => { setText(value == null ? '' : fmt(value)); }, [value]);
  const save = () => { const next = parse(text); if (next !== (value ?? null)) onSave(next); else setText(value == null ? '' : fmt(value)); };
  return html`<label class="field"><span>${label}</span>
    <input type="text" class=${hidden && 'masked'} inputmode="decimal" autocomplete="off" value=${text}
      onInput=${(e) => setText(e.target.value)} onBlur=${save} onKeyDown=${(e) => { if (e.key === 'Enter') e.target.blur(); }} /></label>`;
}

export function Final({ state, close }) {
  const { step, wagers, guesses } = state.jeopardy.final;
  const timer = useTimer(FINAL.seconds);
  const result = finalResult(state);
  const go = (next) => {
    timer.stop();
    dispatch('fStep', { step: next });
    if (next === 'answer') fireworks.salute(12, ['#ffc247', '#ffffff', '#5cc8ff']);
  };
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  return html`<${Screen} label="Final Jeopardy" className="clue final">
    <header>
      <p>Final Jeopardy <b>${FINAL.category}</b></p>
      <div class="actions"><button type="button" class="btn" onClick=${close}>Til brettet</button></div>
    </header>
    <div class="question">
      ${step === 'wager' ? html`
        <p class="clue-text" style="--fit:1.1">Hvor mye tør dere satse?</p>
        <p class="hint">Innsatsen skrives inn før spørsmålet vises. Nærmeste lag vinner sin innsats, de andre mister sin.</p>`
      : html`<p class="clue-text" style="--fit:.82">${FINAL.text}</p>
        ${step === 'question' ? html`<p class="hint">Penn og papir er lov. Mobil og kalkulator er ikke lov.</p>`
          : html`<p class="answer reveal">${fmt(FINAL.answer)}</p>`}`}
    </div>
    <div class="controls">
      ${step === 'wager' && html`<button type="button" class="btn" onClick=${() => go('question')}>Vis spørsmålet</button>`}
      ${step === 'question' && html`
        <${Timer} timer=${timer} seconds=${FINAL.seconds} />
        <button type="button" class="btn quiet" onClick=${() => go('wager')}>Tilbake til innsatsen</button>
        <button type="button" class="btn" onClick=${() => go('answer')}>Vis fasit</button>`}
      ${step === 'answer' && html`<button type="button" class="btn quiet" onClick=${() => go('question')}>Rett svarene</button>`}
    </div>
    <${Rail} teams=${state.teams} className="fields">${(team) => {
      const r = result[team.id];
      const max = Math.max(0, boardScore(state, team.id));
      if (!r.in) return html`<p class="cell idle"><span class="cell-label">Står over, har ingen poeng å satse</span></p>`;
      if (step === 'wager') return html`<${NumberField} hidden label=${`Innsats, høyst ${fmt(max)} poeng`} value=${wagers[team.id]} onSave=${(amount) => dispatch('fWager', { team: team.id, amount })} />`;
      if (step === 'question') return html`<${NumberField} label="Svar i minutter" value=${guesses[team.id]} onSave=${(value) => dispatch('fGuess', { team: team.id, value })} />`;
      return html`<p class=${cx('cell', r.won && 'on', !r.won && r.delta < 0 && 'minus')}>
        <span class="cell-label">${r.distance == null ? 'Svarte ikke' : r.distance === 0 ? 'Helt riktig' : `Bommet med ${fmt(r.distance)}`}</span>
        <span class="cell-value">${signed(r.delta)}</span></p>`;
    }}<//>
  <//>`;
}
