import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Storage } from '../server/storage.js';
import { GameStore } from '../server/game-store.js';
import { newGame, scores } from '../shared/game.js';

const tempDir = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nyttar-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const total = (store, team) => scores(store.doc.state)[team].total;

test('poengene overlever en omstart', (t) => {
  const dir = tempDir(t);
  new GameStore(new Storage(dir)).apply('1', { type: 'adjust', team: 'a', delta: 4 });
  const again = new GameStore(new Storage(dir));
  assert.equal(total(again, 'a'), 4);
  assert.equal(again.view().undo, 'Lag 1 +4');
});

test('samme melding to ganger teller én gang, også etter omstart', (t) => {
  const dir = tempDir(t);
  const action = { type: 'adjust', team: 'a', delta: 1 };
  const store = new GameStore(new Storage(dir));
  store.apply('x', action);
  store.apply('x', action);
  assert.equal(total(store, 'a'), 1);
  const again = new GameStore(new Storage(dir));
  again.apply('x', action);
  assert.equal(total(again, 'a'), 1);
});

test('angre går ett poengsteg tilbake', (t) => {
  const store = new GameStore(new Storage(tempDir(t)));
  store.apply('1', { type: 'adjust', team: 'a', delta: 1 });
  store.apply('2', { type: 'adjust', team: 'b', delta: 3 });
  store.apply('3', { type: 'undo' });
  assert.deepEqual([total(store, 'a'), total(store, 'b')], [1, 0]);
  store.apply('4', { type: 'undo' });
  store.apply('5', { type: 'undo' });
  assert.equal(total(store, 'a'), 0);
});

test('ødelagt fil: forrige lagring brukes, og den ødelagte beholdes', (t) => {
  const dir = tempDir(t);
  const store = new GameStore(new Storage(dir));
  store.apply('1', { type: 'adjust', team: 'a', delta: 2 });
  store.apply('2', { type: 'adjust', team: 'a', delta: 2 });
  fs.writeFileSync(path.join(dir, 'spill.json'), '{"rev": 3, "sta');
  t.mock.method(console, 'error', () => {});
  const again = new GameStore(new Storage(dir));
  assert.equal(total(again, 'a'), 2);
  assert.ok(fs.readdirSync(dir).some((f) => f.includes('odelagt')));
});

test('feil ved lagring gir ikke falsk bekreftelse', (t) => {
  const storage = new Storage(tempDir(t));
  const store = new GameStore(storage);
  storage.save = () => { throw new Error('disk full'); };
  assert.throws(() => store.apply('1', { type: 'adjust', team: 'a', delta: 1 }), { status: 500 });
  assert.equal(total(store, 'a'), 0);
});

test('et spill lagret med 100 til 500 beholder poengene når verdiene blir 1 til 5', (t) => {
  const dir = tempDir(t);
  const state = newGame();
  state.v = 1;
  state.adjust.a = 1;
  state.taskText[0].text = state.taskText[0].text.replaceAll('vodka', 'sitronsaft');
  state.jeopardy.doubles = ['lyd-500', 'film-400'];
  state.jeopardy.cells = { 'aar-300': { marks: { a: 'right', b: 'wrong' }, used: true }, 'lyd-500': { wager: { team: 'c', amount: 700 }, marks: { c: 'right' }, used: true }, 'sample-300': { wager: { team: 'a', amount: 600 }, used: true } };
  state.jeopardy.final.wagers = { a: 200 };
  fs.writeFileSync(path.join(dir, 'spill.json'), JSON.stringify({ rev: 9, state, undo: [{ label: 'x', state }], seen: [] }));
  const store = new GameStore(new Storage(dir));
  assert.deepEqual(['a', 'b', 'c'].map((team) => total(store, team)), [4, -3, 5]);
  assert.equal('doubles' in store.doc.state.jeopardy, false);
  assert.deepEqual(store.doc.state.jeopardy.cells['lyd-5'], { marks: { c: 'right' }, used: true });
  assert.equal(store.doc.state.jeopardy.cells['sample-3'], undefined, 'bare innsats, aldri spilt: tilbake på brettet');
  assert.equal(store.doc.state.jeopardy.final.wagers.a, 2);
  assert.match(store.doc.state.taskText[0].text, /vodka/);
  store.apply('1', { type: 'undo' });
  assert.equal(store.doc.state.v, 3);
  assert.equal(total(store, 'a'), 4);
});
