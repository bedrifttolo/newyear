// Spillreglene. Samme fil kjører på serveren og i nettleseren.
// Poengsummen lagres aldri som et tall: den regnes ut fra det som er registrert,
// så en rettelse i runde 1 kan ikke gi feil sum i runde 6.
import { TEAMS, TASKS, BID_TASK, STATEMENTS, CATEGORIES, FINAL } from './content.js';

export const TEAM_IDS = ['a', 'b', 'c'];
export const TOP_VALUE = 5;

export const CLUES = new Map();
for (const cat of CATEGORIES) {
  for (const clue of cat.clues) {
    const id = `${cat.id}-${clue.value}`;
    CLUES.set(id, { ...clue, id, category: cat.name, categoryId: cat.id, kind: cat.kind });
  }
}

const perTeam = (value) => Object.fromEntries(TEAM_IDS.map((t) => [t, typeof value === 'function' ? value() : value]));

/** To skjulte dobler: aldri i samme kategori og aldri på den øverste raden, slik som på TV. */
export function pickDoubles(random = Math.random) {
  const weight = { 2: 1, 3: 3, 4: 4, 5: 3 };
  const pool = [...CLUES.values()].filter((c) => c.kind !== 'majority' && weight[c.value]);
  const draw = (list) => {
    let r = random() * list.reduce((sum, c) => sum + weight[c.value], 0);
    return list.find((c) => (r -= weight[c.value]) < 0) ?? list.at(-1);
  };
  const first = draw(pool);
  const second = draw(pool.filter((c) => c.categoryId !== first.categoryId));
  return [first.id, second.id];
}

const freshScores = (doubles) => ({
  adjust: perTeam(0),
  minutes: [null, null, null],
  tasks: TASKS.map(() => ({ open: false, winners: [] })),
  bid: { team: null, count: 10, result: null },
  jeopardy: { picker: 'a', deduct: true, doubles, cells: {}, final: { step: 'wager', wagers: {}, guesses: {} } },
  statementPlay: {},
  cage: perTeam(() => ({ caught: 0, lost: 0 })),
  secret: {},
});

export function newGame(doubles = pickDoubles()) {
  return {
    v: 2,
    teams: TEAMS.map((t) => ({ ...t, people: t.people.map((name, i) => ({ id: `${t.id}${i + 1}`, name })) })),
    taskText: TASKS.map((t) => ({ ...t })),
    statements: STATEMENTS.map((s, i) => ({ id: `p${i + 1}`, ...s })),
    ...freshScores(doubles),
  };
}

// ---------- utregning ----------

export function jeopardyMark(state, clueId, team) {
  const clue = CLUES.get(clueId);
  const cell = state.jeopardy.cells[clueId];
  if (!clue || !cell) return null;
  if (cell.wager && cell.wager.team !== team) return null;
  if (clue.kind === 'majority') {
    if (!cell.majority) return null;
    if (cell.majority === 'tie') return 'right';
    const guess = cell.guesses?.[team];
    return guess ? (guess === cell.majority ? 'right' : 'wrong') : null;
  }
  return cell.marks?.[team] ?? null;
}

export function clueScore(state, clueId, team) {
  const mark = jeopardyMark(state, clueId, team);
  if (!mark) return 0;
  const cell = state.jeopardy.cells[clueId];
  const value = cell.wager ? cell.wager.amount : CLUES.get(clueId).value;
  if (mark === 'right') return value;
  if (mark === 'half') return value / 2;
  return cell.wager || state.jeopardy.deduct ? -value : 0;
}

/** Jeopardy-poeng på brettet, uten finalen. */
export function boardScore(state, team) {
  let sum = 0;
  for (const id of Object.keys(state.jeopardy.cells)) sum += clueScore(state, id, team);
  return sum;
}

/** Finalen: nærmest vinner innsatsen sin, de andre mister sin. Lik avstand gir flere vinnere. */
export function finalResult(state) {
  const { step, wagers, guesses } = state.jeopardy.final;
  const out = perTeam(() => ({ in: false, wager: 0, distance: null, won: false, delta: 0 }));
  const max = perTeam(0);
  for (const t of TEAM_IDS) {
    max[t] = Math.max(0, boardScore(state, t));
    out[t].in = max[t] > 0;
    out[t].wager = out[t].in ? Math.min(wagers[t] ?? 0, max[t]) : 0;
    if (out[t].in && guesses[t] != null) out[t].distance = Math.abs(guesses[t] - FINAL.answer);
  }
  const distances = TEAM_IDS.map((t) => out[t].distance).filter((d) => d != null);
  if (step === 'answer' && distances.length) {
    const best = Math.min(...distances);
    for (const t of TEAM_IDS) {
      if (!out[t].in) continue;
      out[t].won = out[t].distance === best;
      out[t].delta = out[t].won ? out[t].wager : -out[t].wager;
    }
  }
  return out;
}

export const PARTS = [
  ['minutes', '6 minutes'],
  ['tasks', 'Send frem en person'],
  ['jeopardy', 'Jeopardy'],
  ['statements', 'Nyttårsbørsen'],
  ['cage', 'Cage'],
  ['secret', 'Hemmelige oppdrag'],
  ['adjust', 'Justert for hånd'],
];

export function scores(state) {
  const final = finalResult(state);
  const out = {};
  for (const team of state.teams) {
    const t = team.id;
    const parts = {
      minutes: state.minutes.reduce((sum, loser) => sum + (loser ? (loser === t ? -1 : 1) : 0), 0),
      tasks: state.tasks.filter((task) => task.winners.includes(t)).length,
      jeopardy: boardScore(state, t) + final[t].delta,
      statements: 0,
      cage: state.cage[t].caught - state.cage[t].lost,
      secret: team.people.filter((p) => state.secret[p.id]).length,
      adjust: state.adjust[t],
    };
    if (state.bid.team && state.bid.result === 'made') parts.tasks += state.bid.team === t ? 3 : 0;
    if (state.bid.team && state.bid.result === 'failed') parts.tasks += state.bid.team === t ? 0 : 2;
    for (const s of state.statements) {
      const mark = state.statementPlay[s.id]?.marks?.[t];
      parts.statements += mark === 'right' ? 1 : mark === 'wrong' ? -1 : 0;
    }
    out[t] = { parts, total: Object.values(parts).reduce((x, y) => x + y, 0) };
  }
  return out;
}

export function wagerLimits(state, clueId, team) {
  const value = CLUES.get(clueId).value;
  // TV-regelen er hele summen eller høyeste verdi på brettet. Dobbel verdi er alltid lov,
  // siden husreglene kaller rutene «doble poengsummer».
  return { min: 1, max: Math.max(boardScore(state, team), TOP_VALUE, value * 2), double: value * 2 };
}

// ---------- handlinger ----------

const fail = (message) => { throw new Error(message); };
const oneOf = (value, list) => (list.includes(value) ? value : fail(`Ugyldig verdi: ${value}`));
const int = (value, min, max) => (Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fail('Ikke et tall'));
// Halvt svar på «Hvem samplet denne?» gir halve poeng, så innsatser kan også være halve
const half = (value, min, max) => (Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value * 2) / 2)) : fail('Ikke et tall'));
const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : fail('Ikke tekst'));
const ident = (value) => (typeof value === 'string' && /^[a-z0-9]{1,24}$/.test(value) ? value : fail('Ugyldig id'));
const team = (value) => oneOf(value, TEAM_IDS);
const put = (object, key, value) => { if (value == null) delete object[key]; else object[key] = value; };

function cellOf(state, clueId) {
  if (!CLUES.has(clueId)) fail(`Ukjent rute: ${clueId}`);
  return (state.jeopardy.cells[clueId] ??= {});
}
function playOf(state, id) {
  if (!state.statements.some((s) => s.id === id)) fail(`Ukjent påstand: ${id}`);
  return (state.statementPlay[id] ??= {});
}

const ACTIONS = {
  adjust(s, a) { s.adjust[team(a.team)] += int(a.delta, -1000, 1000); },
  setTotal(s, a) {
    const wanted = Number.isFinite(a.value) ? Math.round(a.value * 2) / 2 : fail('Ikke et tall');
    s.adjust[team(a.team)] += Math.max(-1000, Math.min(1000, wanted)) - scores(s)[a.team].total;
  },

  minutes(s, a) { s.minutes[oneOf(a.round, [0, 1, 2])] = a.loser == null ? null : team(a.loser); },

  flip(s, a) { s.tasks[oneOf(a.task, [0, 1, 2])].open = !!a.open; },
  taskWin(s, a) {
    const task = s.tasks[oneOf(a.task, [0, 1])];
    task.winners = TEAM_IDS.filter((t) => (t === team(a.team) ? !!a.won : task.winners.includes(t)));
  },
  bidTeam(s, a) { s.bid.team = a.team == null ? null : team(a.team); if (!s.bid.team) s.bid.result = null; },
  bidCount(s, a) { s.bid.count = int(a.count, 1, 999); },
  bidResult(s, a) {
    if (!s.bid.team) fail('Velg hvem som bød høyest først');
    s.bid.result = a.result == null ? null : oneOf(a.result, ['made', 'failed']);
  },

  jPicker(s, a) { s.jeopardy.picker = team(a.team); },
  jDeduct(s, a) { s.jeopardy.deduct = !!a.on; },
  jShow(s, a) { cellOf(s, a.clue).shown = true; },
  jMark(s, a) {
    const cell = cellOf(s, a.clue);
    put((cell.marks ??= {}), team(a.team), a.mark == null ? null : oneOf(a.mark, ['right', 'half', 'wrong']));
  },
  jGuess(s, a) { put((cellOf(s, a.clue).guesses ??= {}), team(a.team), a.pick == null ? null : oneOf(a.pick, ['a', 'b'])); },
  jMajority(s, a) {
    const cell = cellOf(s, a.clue);
    put(cell, 'majority', a.pick == null ? null : oneOf(a.pick, ['a', 'b', 'tie']));
  },
  jWager(s, a) {
    const cell = cellOf(s, a.clue);
    if (!s.jeopardy.doubles.includes(a.clue)) fail('Ruten er ikke en dobbel');
    const { min, max } = wagerLimits(s, a.clue, team(a.team));
    cell.wager = { team: a.team, amount: half(a.amount, min, max) };
  },
  jClose(s, a) {
    const cell = cellOf(s, a.clue);
    const played = cell.shown || cell.wager || cell.majority || Object.keys(cell.marks ?? {}).length > 0;
    if (!played) { delete s.jeopardy.cells[a.clue]; return; }
    if (cell.used) return;
    cell.used = true;
    s.jeopardy.picker = TEAM_IDS[(TEAM_IDS.indexOf(s.jeopardy.picker) + 1) % TEAM_IDS.length];
  },
  jReopen(s, a) { cellOf(s, a.clue); delete s.jeopardy.cells[a.clue]; },
  fWager(s, a) {
    const max = Math.max(0, boardScore(s, team(a.team)));
    put(s.jeopardy.final.wagers, a.team, a.amount == null ? null : half(a.amount, 0, max));
  },
  fGuess(s, a) { put(s.jeopardy.final.guesses, team(a.team), a.value == null ? null : int(a.value, 0, 1e12)); },
  fStep(s, a) { s.jeopardy.final.step = oneOf(a.step, ['wager', 'question', 'answer']); },

  sShow(s, a) { playOf(s, a.id).shown = true; },
  sAnswer(s, a) { Object.assign(playOf(s, a.id), { shown: true, answered: true }); },
  sHide(s, a) { playOf(s, a.id); delete s.statementPlay[a.id]; },
  sMark(s, a) {
    const play = playOf(s, a.id);
    put((play.marks ??= {}), team(a.team), a.mark == null ? null : oneOf(a.mark, ['right', 'wrong']));
  },

  cage(s, a) { s.cage[team(a.team)][oneOf(a.field, ['caught', 'lost'])] = int(a.count, 0, 99); },

  secret(s, a) {
    if (!s.teams.some((t) => t.people.some((p) => p.id === a.person))) fail('Ukjent person');
    put(s.secret, a.person, a.done ? true : null);
  },

  editTeam(s, a) {
    const target = s.teams.find((t) => t.id === team(a.team));
    if (!Array.isArray(a.people) || a.people.length > 30) fail('Ugyldig liste');
    target.name = text(a.name, 24) || target.name;
    target.people = a.people.map((p) => ({ id: ident(p.id), name: text(p.name, 24) })).filter((p) => p.name);
    const alive = new Set(s.teams.flatMap((t) => t.people.map((p) => p.id)));
    if (alive.size !== s.teams.reduce((n, t) => n + t.people.length, 0)) fail('Samme person to ganger');
    for (const id of Object.keys(s.secret)) if (!alive.has(id)) delete s.secret[id];
  },
  editTasks(s, a) {
    if (!Array.isArray(a.tasks) || a.tasks.length !== TASKS.length) fail('Ugyldig liste');
    s.taskText = a.tasks.map((t) => ({ title: text(t.title, 80), text: text(t.text, 600) }));
  },
  editStatements(s, a) {
    if (!Array.isArray(a.statements) || a.statements.length > 40) fail('Ugyldig liste');
    s.statements = a.statements.map((p) => ({ id: ident(p.id), text: text(p.text, 300), answer: text(p.answer, 60) }));
    const alive = new Set(s.statements.map((p) => p.id));
    if (alive.size !== s.statements.length) fail('Samme påstand to ganger');
    for (const id of Object.keys(s.statementPlay)) if (!alive.has(id)) delete s.statementPlay[id];
  },

  /** Nullstiller poeng og brett, men beholder lag, oppgaver og påstander. */
  reset(s, a) {
    if (!Array.isArray(a.doubles) || a.doubles.length !== 2 || !a.doubles.every((id) => CLUES.has(id))) fail('Ugyldige dobler');
    Object.assign(s, freshScores([...a.doubles]));
    s.round = (s.round ?? 0) + 1; // forteller alle skjermer at en ny runde har startet
  },
};

export const EDITS = new Set(['editTeam', 'editTasks', 'editStatements', 'reset']);

export function reduce(state, action) {
  if (!action || !Object.hasOwn(ACTIONS, action.type)) fail(`Ukjent handling: ${action?.type}`);
  const next = structuredClone(state);
  ACTIONS[action.type](next, action);
  return next;
}

/** Kort tekst til angreknappen, for eksempel «Lag 1 +1, Lag 2 −1». Tom tekst = ingenting å angre. */
export function describe(before, after, action) {
  if (action.type === 'reset') return 'nullstilling';
  if (EDITS.has(action.type)) return 'redigering';
  const [x, y] = [scores(before), scores(after)];
  return after.teams
    .map((t) => [t.name, y[t.id].total - x[t.id].total])
    .filter(([, d]) => d)
    .map(([name, d]) => `${name} ${d > 0 ? '+' : '−'}${String(Math.abs(d)).replace('.', ',')}`)
    .join(', ');
}

/** Er det noe å nullstille? */
export function started(state) {
  const fresh = freshScores(state.jeopardy.doubles);
  return Object.keys(fresh).some((key) => JSON.stringify(state[key]) !== JSON.stringify(fresh[key]));
}

export const playableStatements = (state) => state.statements.filter((s) => s.text && s.answer);
export { BID_TASK };
