// Klikk vises med en gang og legges i en kø som overlever både omlasting og at serveren er nede.
// Køen sendes på nytt til serveren har bekreftet at endringen ligger på disk.
import { useEffect, useState } from '/vendor/preact-htm.js';
import { reduce } from '/shared/game.js';

const KEY = 'nyttarsleker.ko';
const listeners = new Set();
let base = null;
let online = true;
let problem = null;
let sending = false;
let snapshot = null;

const readQueue = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
};
let queue = readQueue();

// crypto.randomUUID finnes bare på https og localhost, ikke når mobilen åpner siden via IP-adressen
const uid = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');

function publish() {
  try { localStorage.setItem(KEY, JSON.stringify(queue)); } catch { /* privat vindu */ }
  if (base) {
    let state = base.state;
    for (const { action } of queue) {
      if (action.type === 'undo') continue;
      try { state = reduce(state, action); } catch { /* serveren avgjør */ }
    }
    snapshot = { state, undo: base.undo, online, waiting: queue.length, problem };
  }
  for (const listener of listeners) listener(snapshot);
}

function accept(view) {
  base = view;
  const done = new Set(view.seen);
  queue = queue.filter((item) => !done.has(item.id));
}

async function flush() {
  if (sending) return;
  sending = true;
  while (queue.length) {
    const item = queue[0];
    try {
      const res = await fetch('/api/action', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(item), signal: AbortSignal.timeout(5000),
      });
      if (res.status >= 500) throw new Error((await res.json()).error);
      const body = await res.json();
      queue = queue.filter((q) => q.id !== item.id);
      if (res.ok) {
        if (!base || body.rev >= base.rev) accept(body);
        problem = null;
      } else {
        problem = `Ble ikke registrert: ${body.error}`;
      }
      online = true;
      publish();
    } catch {
      online = false;
      publish();
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  sending = false;
}

export function dispatch(type, fields = {}) {
  problem = null;
  queue = [...queue, { id: uid(), action: { type, ...fields } }];
  publish();
  flush();
}

export function connect() {
  const events = new EventSource('/api/events');
  events.onmessage = (event) => {
    accept(JSON.parse(event.data));
    online = true;
    publish();
  };
  events.onerror = () => {
    online = false;
    publish();
    // Nettleseren prøver selv igjen, unntatt når serveren svarte med en feil
    if (events.readyState === EventSource.CLOSED) setTimeout(connect, 1500);
  };
  flush();
}

export function useGame() {
  const [value, set] = useState(snapshot);
  useEffect(() => { listeners.add(set); set(snapshot); return () => listeners.delete(set); }, []);
  return value;
}
