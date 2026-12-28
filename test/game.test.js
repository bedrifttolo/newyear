import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, reduce, scores, pickDoubles, boardScore, finalResult, describe, started, CLUES, TEAM_IDS } from '../shared/game.js';
import { FINAL } from '../shared/content.js';

const DOUBLES = ['lyd-5', 'film-4'];
const play = (...actions) => actions.reduce(reduce, newGame(DOUBLES));
const totals = (s) => TEAM_IDS.map((t) => scores(s)[t].total);

test('nytt spill: tre lag med seks personer og null poeng', () => {
  const s = newGame();
  assert.deepEqual(s.teams.map((t) => t.people.length), [6, 6, 6]);
  assert.deepEqual(totals(s), [0, 0, 0]);
  assert.equal(CLUES.size, 25);
});

test('6 minutes: taperen får −1, de andre +1, og en rettelse regnes om', () => {
  let s = play({ type: 'minutes', round: 0, loser: 'a' }, { type: 'minutes', round: 1, loser: 'b' });
  assert.deepEqual(totals(s), [0, 0, 2]);
  s = reduce(s, { type: 'minutes', round: 0, loser: 'c' });
  assert.deepEqual(totals(s), [2, 0, 0]);
  s = reduce(s, { type: 'minutes', round: 0, loser: null });
  assert.deepEqual(totals(s), [1, -1, 1]);
});

test('send frem: +1 til vinner, budet gir 3 eller 2 til hver av de andre', () => {
  const s = play({ type: 'taskWin', task: 0, team: 'b', won: true }, { type: 'bidTeam', team: 'a' }, { type: 'bidResult', result: 'made' });
  assert.deepEqual(totals(s), [3, 1, 0]);
  assert.deepEqual(totals(reduce(s, { type: 'bidResult', result: 'failed' })), [0, 3, 2]);
});

test('jeopardy: 1 til 5 poeng, feil trekker like mye, halvt svar gir halve', () => {
  const s = play(
    { type: 'jMark', clue: 'aar-3', team: 'a', mark: 'right' },
    { type: 'jMark', clue: 'aar-3', team: 'b', mark: 'wrong' },
    { type: 'jMark', clue: 'sample-5', team: 'c', mark: 'half' },
  );
  assert.deepEqual(totals(s), [3, -3, 2.5]);
  assert.deepEqual(totals(reduce(s, { type: 'jDeduct', on: false })), [3, 0, 2.5]);
});

test('jeopardy: turen går videre når en rute er spilt, men ikke når den lukkes ubrukt', () => {
  let s = play({ type: 'jClose', clue: 'aar-1' });
  assert.equal(s.jeopardy.picker, 'a');
  assert.deepEqual(s.jeopardy.cells, {});
  s = play({ type: 'jShow', clue: 'aar-1' }, { type: 'jClose', clue: 'aar-1' });
  assert.equal(s.jeopardy.picker, 'b');
  assert.equal(reduce(s, { type: 'jClose', clue: 'aar-1' }).jeopardy.picker, 'b');
});

test('jeopardy: flertallet, og alle får poeng ved likt', () => {
  const s = play(
    { type: 'jGuess', clue: 'flertall-2', team: 'a', pick: 'a' },
    { type: 'jGuess', clue: 'flertall-2', team: 'b', pick: 'b' },
    { type: 'jMajority', clue: 'flertall-2', pick: 'a' },
  );
  assert.deepEqual(totals(s), [2, -2, 0]);
  assert.deepEqual(totals(reduce(s, { type: 'jMajority', clue: 'flertall-2', pick: 'tie' })), [2, 2, 2]);
});

test('dagens dobbel: bare laget som valgte spiller, og innsatsen har tak', () => {
  let s = play({ type: 'jWager', clue: 'lyd-5', team: 'b', amount: 99999 });
  assert.equal(s.jeopardy.cells['lyd-5'].wager.amount, 10);
  s = reduce(s, { type: 'jMark', clue: 'lyd-5', team: 'a', mark: 'right' });
  s = reduce(s, { type: 'jMark', clue: 'lyd-5', team: 'b', mark: 'wrong' });
  assert.deepEqual(totals(s), [0, -10, 0]);
  assert.throws(() => play({ type: 'jWager', clue: 'lyd-1', team: 'a', amount: 1 }));
});

test('doblene ligger i ulike kategorier, aldri på øverste rad eller i flertallet', () => {
  for (let i = 0; i < 2000; i++) {
    const [x, y] = pickDoubles().map((id) => CLUES.get(id));
    assert.notEqual(x.categoryId, y.categoryId);
    for (const c of [x, y]) assert.ok(c.value > 1 && c.kind !== 'majority');
  }
});

test('finalen: nærmest vinner innsatsen, de andre mister sin, null poeng står over', () => {
  let s = play(
    { type: 'jMark', clue: 'aar-5', team: 'a', mark: 'right' },
    { type: 'jMark', clue: 'aar-3', team: 'b', mark: 'right' },
    { type: 'fWager', team: 'a', amount: 4 },
    { type: 'fWager', team: 'b', amount: 50 },
    { type: 'fWager', team: 'c', amount: 1 },
    { type: 'fGuess', team: 'a', value: 14000000 },
    { type: 'fGuess', team: 'b', value: 14300000 },
    { type: 'fGuess', team: 'c', value: FINAL.answer },
  );
  assert.deepEqual(totals(s), [5, 3, 0], 'ingenting skjer før fasiten vises');
  s = reduce(s, { type: 'fStep', step: 'answer' });
  assert.equal(finalResult(s).c.in, false);
  assert.deepEqual(totals(s), [1, 6, 0]);
  assert.equal(boardScore(s, 'b'), 3);
});

test('fasiten i finalen stemmer', () => {
  assert.equal((Date.UTC(2027, 0, 1) - Date.UTC(2000, 0, 1)) / 60000, FINAL.answer);
});

test('børsen, cage, hemmelige oppdrag og justering', () => {
  const s = play(
    { type: 'sMark', id: 'p1', team: 'a', mark: 'right' }, { type: 'sMark', id: 'p1', team: 'b', mark: 'wrong' },
    { type: 'cage', team: 'c', field: 'caught', count: 2 }, { type: 'cage', team: 'c', field: 'lost', count: 1 },
    { type: 'secret', person: 'a1', done: true }, { type: 'secret', person: 'a2', done: true }, { type: 'secret', person: 'a2', done: false },
    { type: 'adjust', team: 'b', delta: 5 },
  );
  assert.deepEqual(totals(s), [2, 4, 1]);
  assert.equal(scores(reduce(s, { type: 'setTotal', team: 'a', value: 7.5 })).a.total, 7.5);
});

test('redigering beholder poeng, nullstilling beholder lagene', () => {
  let s = play({ type: 'secret', person: 'a1', done: true }, { type: 'secret', person: 'a2', done: true });
  s = reduce(s, { type: 'editTeam', team: 'a', name: 'Rakettene', people: [{ id: 'a1', name: 'Tom' }, { id: 'ny1', name: 'Nils' }] });
  assert.equal(scores(s).a.total, 1);
  s = reduce(s, { type: 'reset', doubles: DOUBLES });
  assert.equal(s.teams[0].name, 'Rakettene');
  assert.deepEqual(totals(s), [0, 0, 0]);
});

test('ugyldige handlinger avvises og endrer ikke noe', () => {
  const s = newGame(DOUBLES);
  const copy = structuredClone(s);
  for (const bad of [null, {}, { type: '__proto__' }, { type: 'constructor' }, { type: 'adjust', team: 'x', delta: 1 },
    { type: 'adjust', team: 'a', delta: 'mye' }, { type: 'jMark', clue: 'nope', team: 'a', mark: 'right' }, { type: 'secret', person: '__proto__', done: true }]) {
    assert.throws(() => reduce(s, bad));
  }
  assert.deepEqual(s, copy);
});

test('angreteksten sier hva som endret seg', () => {
  const s = newGame(DOUBLES);
  const a = { type: 'minutes', round: 0, loser: 'a' };
  assert.equal(describe(s, reduce(s, a), a), 'Lag 1 −1, Lag 2 +1, Lag 3 +1');
});

test('innsatsen kan være halve poeng når laget har halve poeng', () => {
  const s = play({ type: 'jMark', clue: 'sample-5', team: 'a', mark: 'half' }, { type: 'fWager', team: 'a', amount: 2.5 });
  assert.equal(s.jeopardy.final.wagers.a, 2.5);
});

test('nullstilling fjerner alt som er spilt, starter en ny runde og kan kjennes igjen', () => {
  assert.equal(started(newGame(DOUBLES)), false);
  for (const action of [{ type: 'flip', task: 1, open: true }, { type: 'sShow', id: 'p1' }, { type: 'adjust', team: 'a', delta: 1 },
    { type: 'jShow', clue: 'aar-1' }, { type: 'cage', team: 'b', field: 'lost', count: 1 }, { type: 'secret', person: 'c2', done: true }]) {
    const s = play(action);
    assert.equal(started(s), true, action.type);
    const clean = reduce(s, { type: 'reset', doubles: ['lyd-3', 'aar-4'] });
    assert.equal(started(clean), false, action.type);
    assert.equal(clean.round, 1);
    assert.deepEqual(clean.jeopardy.doubles, ['lyd-3', 'aar-4']);
  }
});
