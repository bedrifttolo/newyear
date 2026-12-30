// Rulling. På stor skjerm festes hver scene til skjermen, smeller inn når den er på plass,
// og ruller mykt ut igjen. På mobil er det vanlig rulling, men tingene smeller inn der også.
import Lenis from '/vendor/lenis.js';

const PLACE = 'nyttarsleker.scene';
const pinned = matchMedia('(min-width: 900px) and (min-height: 600px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let lenis;
let scenes = [];
let current = null;
let onEnter = () => {};

const top = (el) => el.getBoundingClientRect().top + scrollY;

function update() {
  const line = innerHeight * (pinned.matches ? 0.12 : 0.72);
  let active = scenes[0];
  for (const scene of scenes) {
    const on = scene.getBoundingClientRect().top <= line;
    if (on) active = scene;
    // På mobil blir en scene stående når den først har kommet
    if (on || pinned.matches) scene.toggleAttribute('data-on', on);
  }
  if (active === current) return;
  current = active;
  document.body.dataset.scene = active.id;
  try { localStorage.setItem(PLACE, active.id); } catch { /* privat vindu */ }
  // Vent litt, så et hopp fra spill 1 til 6 ikke fyrer av alt på veien
  setTimeout(() => { if (current === active) onEnter(active.id); }, 140);
}

/** Stopp aldri med to halve scener på skjermen. */
let direction = 1;
let lastInput = 0;
let moving = false; // siden ruller av seg selv, og skal få fullføre
let idle;

function glide(target, options) {
  moving = true;
  lenis.scrollTo(target, { ...options, onComplete: () => { moving = false; } });
}

function settle() {
  if (moving || !pinned.matches || lenis.isStopped) return;
  const pos = scrollY;
  for (let i = 0; i < scenes.length - 1; i++) {
    const end = top(scenes[i]) + scenes[i].offsetHeight - innerHeight;
    const next = top(scenes[i + 1]);
    if (pos <= end + 2 || pos >= next - 2) continue;
    const share = (pos - end) / (next - end);
    glide(share > (direction > 0 ? 0.25 : 0.75) ? next : end, { duration: 0.6 });
    return;
  }
}

/**
 * Ett sveip flytter høyst til nabospillet, uansett hvor hardt man sveiper.
 * Styreflaten sender rulling lenge etter at fingrene er borte, så et sveip varer til det
 * har vært stille en stund og siden er framme, eller til farten tydelig øker igjen.
 */
let swipe = null;

function reach() {
  const at = lenis.targetScroll;
  let i = scenes.length - 1;
  while (i > 0 && top(scenes[i]) > at + 2) i--;
  const start = top(scenes[i]);
  const end = start + scenes[i].offsetHeight - innerHeight;
  return {
    low: at > end + 2 || !scenes[i - 1] ? start : top(scenes[i - 1]),
    high: scenes[i + 1] ? top(scenes[i + 1]) : start,
  };
}

function oneAtATime(data) {
  const { event, deltaY } = data;
  if (!event.type.includes('wheel') || !deltaY || event.ctrlKey || !pinned.matches || lenis.isStopped) return true;
  const now = performance.now();
  const wait = swipe ? now - swipe.at : Infinity;
  const speed = Math.abs(deltaY) / Math.min(Math.max(wait, 8), 200);
  const arrived = Math.abs(lenis.targetScroll - scrollY) < 30;
  if (swipe && arrived) {
    swipe.rising = speed > swipe.ebb * 3 + 0.8 ? swipe.rising + 1 : 0;
    if (!swipe.rising) swipe.ebb = Math.min(swipe.ebb, speed);
  }
  if (!swipe || (arrived && (wait > 200 || swipe.rising > 1))) swipe = { ...reach(), ebb: Infinity, rising: 0 };
  swipe.at = now;
  const goal = Math.min(Math.max(lenis.targetScroll + deltaY, swipe.low), swipe.high);
  data.deltaY = goal - lenis.targetScroll;
  if (data.deltaY) return true;
  event.preventDefault();
  return false;
}

export function goTo(id, options = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  swipe = { low: top(el), high: top(el), at: performance.now(), ebb: Infinity, rising: 0 };
  glide(el, { duration: calm.matches ? 0 : 1.1, force: true, ...options });
}

export function step(delta) {
  const next = scenes[scenes.indexOf(current) + delta];
  if (next) goTo(next.id);
}

export function lockScroll(on) { if (on) lenis?.stop(); else lenis?.start(); }

export function startScenes(enter) {
  onEnter = enter;
  scenes = [...document.querySelectorAll('.scene')];
  history.scrollRestoration = 'manual';
  lenis = new Lenis({ autoRaf: true, lerp: calm.matches ? 1 : 0.11, virtualScroll: oneAtATime });
  lenis.on('virtual-scroll', () => { lastInput = performance.now(); moving = false; });
  lenis.on('scroll', () => {
    if (lenis.direction) direction = lenis.direction;
    update();
    clearTimeout(idle);
    idle = setTimeout(settle, 170);
    if (Math.abs(lenis.velocity) < 5 && performance.now() - lastInput > 130) settle();
  });
  addEventListener('resize', update);
  const saved = localStorage.getItem(PLACE);
  if (saved) goTo(saved, { immediate: true });
  update();
}
