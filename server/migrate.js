// Versjon 1 hadde Jeopardy-verdier fra 100 til 500. Nå er de 1 til 5, og de står i navnet på rutene.
// Lagrede spill oversettes ved oppstart, med angresteg og det hele, så ingen poeng går tapt.
import { TASKS } from '../shared/content.js';

const OLD_POKER_TEXT = TASKS[0].text.replaceAll('vodka', 'sitronsaft');
const rename = (id) => id.replace(/-(\d)00$/, '-$1');

function toV2(state) {
  if (state.v !== 1) return state;
  const next = structuredClone(state);
  const { jeopardy } = next;
  jeopardy.doubles = jeopardy.doubles.map(rename);
  jeopardy.cells = Object.fromEntries(Object.entries(jeopardy.cells).map(([id, cell]) => {
    if (cell.wager) cell.wager.amount /= 100;
    return [rename(id), cell];
  }));
  for (const team of Object.keys(jeopardy.final.wagers)) jeopardy.final.wagers[team] /= 100;
  // Bytt bare standardteksten, ikke noe som er skrevet på /vert
  if (next.taskText[0].text === OLD_POKER_TEXT) next.taskText[0].text = TASKS[0].text;
  next.v = 2;
  return next;
}

export const migrate = (doc) => ({ ...doc, state: toV2(doc.state), undo: doc.undo.map((step) => ({ ...step, state: toV2(step.state) })) });
