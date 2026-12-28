import { newGame, reduce, describe } from '../shared/game.js';

const UNDO_STEPS = 100;
const SEEN_IDS = 300;

/** Holder spillet i minnet, og svarer aldri «ok» før endringen ligger på disk. */
export class GameStore {
  constructor(storage) {
    this.storage = storage;
    this.doc = storage.load();
    if (!this.doc) {
      this.doc = { rev: 1, state: newGame(), undo: [], seen: [] };
      storage.save(this.doc);
    }
  }

  view() {
    const { rev, state, undo, seen } = this.doc;
    return { rev, state, seen: seen.slice(-80), undo: undo.at(-1)?.label ?? null };
  }

  /** Samme id to ganger gir én endring, så nettleseren trygt kan sende på nytt. */
  apply(id, action) {
    if (typeof id !== 'string' || !id || id.length > 64) throw new Error('Mangler id');
    if (this.doc.seen.includes(id)) return this.view();
    let { state, undo } = this.doc;
    if (action?.type === 'undo') {
      if (undo.length) {
        state = undo.at(-1).state;
        undo = undo.slice(0, -1);
      }
    } else {
      const next = reduce(state, action);
      const label = describe(state, next, action);
      if (label) undo = [...undo, { label, state }].slice(-UNDO_STEPS);
      state = next;
    }
    const doc = { rev: this.doc.rev + 1, state, undo, seen: [...this.doc.seen, id].slice(-SEEN_IDS) };
    try {
      this.storage.save(doc);
    } catch (error) {
      throw Object.assign(new Error(`Fikk ikke lagret: ${error.message}`), { status: 500 });
    }
    this.doc = doc;
    return this.view();
  }
}
