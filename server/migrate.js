// Oversetter lagrede spill fra eldre versjoner ved oppstart, med angresteg og det hele.
// 1 → 2: Jeopardy-verdiene gikk fra 100–500 til 1–5, og de står i navnet på rutene.
// 2 → 3: Dagens dobbel er fjernet. Ruter der det bare var satset, legges tilbake på brettet.
import { TASKS } from '../shared/content.js';

const OLD_POKER_TEXT = TASKS[0].text.replaceAll('vodka', 'sitronsaft');
const rename = (id) => id.replace(/-(\d)00$/, '-$1');

function toV2(state) {
  const { jeopardy } = state;
  jeopardy.cells = Object.fromEntries(Object.entries(jeopardy.cells).map(([id, cell]) => [rename(id), cell]));
  for (const team of Object.keys(jeopardy.final.wagers)) jeopardy.final.wagers[team] /= 100;
  // Bytt bare standardteksten, ikke noe som er skrevet på /vert
  if (state.taskText[0].text === OLD_POKER_TEXT) state.taskText[0].text = TASKS[0].text;
  state.v = 2;
}

function toV3(state) {
  const { jeopardy } = state;
  delete jeopardy.doubles;
  for (const [id, cell] of Object.entries(jeopardy.cells)) {
    if (!cell.wager) continue;
    delete cell.wager;
    if (!cell.shown && !Object.keys(cell.marks ?? {}).length) delete jeopardy.cells[id];
  }
  state.v = 3;
}

function upgrade(old) {
  const state = structuredClone(old);
  if (state.v === 1) toV2(state);
  if (state.v === 2) toV3(state);
  return state;
}

export const migrate = (doc) => ({ ...doc, state: upgrade(doc.state), undo: doc.undo.map((step) => ({ ...step, state: upgrade(step.state) })) });
