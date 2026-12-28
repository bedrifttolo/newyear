// Fyrverkeri på canvas. Hver rakett stiger, sprekker som en kule sett forfra, og faller med luftmotstand.
const GOLD = '#ffc247';
export const TEAM_COLORS = { a: '#ff4a35', b: '#3df07a', c: '#5cc8ff' };
export const PARTY = [GOLD, '#ff4a35', '#3df07a', '#5cc8ff', '#ffffff', '#ff7ac8'];

const MAX_SPARKS = 2600;
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const SHELLS = {
  peony: { count: 130, life: [0.9, 1.5], drag: 1.9, gravity: 90, trail: 5, width: 2.2 },
  willow: { count: 90, life: [2.0, 3.0], drag: 1.25, gravity: 105, trail: 16, width: 1.7 },
  ring: { count: 64, life: [0.9, 1.2], drag: 1.7, gravity: 70, trail: 5, width: 2.6 },
  palm: { count: 16, life: [1.3, 1.8], drag: 1.1, gravity: 150, trail: 18, width: 3.4 },
  crackle: { count: 80, life: [0.8, 1.3], drag: 2.0, gravity: 80, trail: 4, width: 1.8, crackle: true },
};

export class Fireworks {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sparks = [];
    this.rockets = [];
    this.flashes = [];
    this.queue = [];
    this.running = false;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    this.scale = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth;
    this.h = innerHeight;
    this.canvas.width = Math.round(this.w * this.scale);
    this.canvas.height = Math.round(this.h * this.scale);
  }

  /** Foran alt når noen vinner, ellers bak teksten. */
  front(on) { this.canvas.classList.toggle('front', on); }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame((now) => this.frame(now));
  }

  later(delay, run) { this.queue.push({ at: performance.now() + delay, run }); this.start(); }

  launch({ x = rand(0.12, 0.88) * this.w, y = rand(0.14, 0.45) * this.h, color = pick(PARTY), type = 'peony', size = 1 } = {}) {
    if (this.calm.matches || document.hidden) return;
    const time = rand(0.65, 0.95);
    const from = this.h + 10;
    this.rockets.push({ x: x + rand(-60, 60), tx: x, y: from, from, to: y, t: 0, time, color, type, size, trail: [] });
    this.start();
  }

  burst(x, y, { color = GOLD, type = 'peony', size = 1 } = {}) {
    if (this.calm.matches || document.hidden) return;
    const shell = SHELLS[type];
    const speed = Math.min(this.w, this.h) * 0.62 * size;
    const count = Math.min(Math.round(shell.count * Math.min(size + 0.2, 1.3)), MAX_SPARKS - this.sparks.length);
    const tilt = rand(-0.5, 0.5);
    const second = Math.random() < 0.35 ? pick(PARTY) : color;
    for (let i = 0; i < count; i++) {
      let vx, vy;
      if (type === 'ring') {
        const a = (i / count) * Math.PI * 2;
        vx = Math.cos(a);
        vy = Math.sin(a) * 0.45;
        [vx, vy] = [vx * Math.cos(tilt) - vy * Math.sin(tilt), vx * Math.sin(tilt) + vy * Math.cos(tilt)];
      } else {
        // Jevnt fordelt på en kuleflate, sett rett forfra
        const z = rand(-1, 1);
        const a = rand(0, Math.PI * 2);
        const r = Math.sqrt(1 - z * z) * rand(0.86, 1.04);
        vx = Math.cos(a) * r;
        vy = Math.sin(a) * r;
      }
      this.spark(x, y, vx * speed, vy * speed, type === 'willow' || type === 'palm' ? GOLD : i % 3 ? color : second, shell, rand(...shell.life));
    }
    this.flashes.push({ x, y, r: speed * 0.75, color, t: 0 });
    this.start();
  }

  spark(x, y, vx, vy, color, shell, life) {
    this.sparks.push({ x, y, vx, vy, color, shell, life, t: 0, trail: [x, y] });
  }

  /** Kort sprut oppover, brukt når et lag får poeng. */
  fountain(x, y, color, power = 1) {
    if (this.calm.matches || document.hidden) return;
    const shell = { drag: 1.1, gravity: 620, trail: 6, width: 2.4 };
    for (let i = 0; i < 46 * power; i++) {
      const a = -Math.PI / 2 + rand(-0.5, 0.5);
      const v = rand(260, 760);
      this.spark(x + rand(-14, 14), y, Math.cos(a) * v, Math.sin(a) * v, i % 4 ? color : '#ffffff', shell, rand(0.6, 1.1));
    }
    this.start();
  }

  /** Noen få gnister som faller, brukt når et lag mister poeng. */
  fizzle(x, y) {
    if (this.calm.matches || document.hidden) return;
    const shell = { drag: 1.5, gravity: 420, trail: 4, width: 1.6 };
    for (let i = 0; i < 14; i++) this.spark(x, y, rand(-110, 110), rand(-170, -30), '#9a9a9a', shell, rand(0.4, 0.7));
    this.start();
  }

  salute(count, colors = PARTY, types = ['peony', 'peony', 'willow', 'ring', 'crackle', 'palm']) {
    for (let i = 0; i < count; i++) {
      this.later(i * rand(110, 210), () => this.launch({ color: pick(colors), type: pick(types), size: rand(0.7, 1.1) }));
    }
  }

  show(ms, colors = PARTY) {
    for (let at = 0; at < ms; at += rand(180, 520)) {
      this.later(at, () => this.launch({ color: pick(colors), type: pick(Object.keys(SHELLS)), size: rand(0.7, 1.25) }));
    }
    this.later(ms, () => this.salute(9, colors));
  }

  stop() { this.queue = []; }

  clear() { this.queue = []; this.rockets = []; this.sparks = []; this.flashes = []; }

  frame(now) {
    const dt = Math.min((now - this.last) / 1000, 1 / 24);
    this.last = now;
    const due = this.queue.filter((q) => q.at <= now);
    this.queue = this.queue.filter((q) => q.at > now);
    for (const q of due) q.run();

    const { ctx } = this;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    this.drawFlashes(dt);
    this.drawRockets(dt);
    this.drawSparks(dt);

    if (this.sparks.length || this.rockets.length || this.flashes.length || this.queue.length) {
      requestAnimationFrame((t) => this.frame(t));
    } else {
      ctx.clearRect(0, 0, this.w, this.h);
      this.running = false;
    }
  }

  drawFlashes(dt) {
    this.flashes = this.flashes.filter((f) => (f.t += dt) < 0.28);
    for (const f of this.flashes) {
      const g = this.ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
      g.addColorStop(0, f.color);
      g.addColorStop(1, 'transparent');
      this.ctx.globalAlpha = 0.34 * (1 - f.t / 0.28) ** 2;
      this.ctx.fillStyle = g;
      this.ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
  }

  drawRockets(dt) {
    this.rockets = this.rockets.filter((r) => {
      r.t += dt;
      const p = Math.min(r.t / r.time, 1);
      const ease = 1 - (1 - p) ** 2.2;
      const x = r.x + (r.tx - r.x) * p + Math.sin(p * 26) * 1.6;
      const y = r.from + (r.to - r.from) * ease;
      r.trail.push(x, y);
      if (r.trail.length > 22) r.trail.splice(0, 2);
      this.streak(r.trail, '#ffd9a0', 2.4, 0.85 * (1 - p * 0.6));
      if (p < 1) return true;
      this.burst(x, y, r);
      return false;
    });
  }

  drawSparks(dt) {
    const born = [];
    this.sparks = this.sparks.filter((s) => {
      s.t += dt;
      const age = s.t / s.life;
      if (age >= 1) {
        if (s.shell.crackle && Math.random() < 0.5) born.push(s);
        return false;
      }
      const slow = Math.exp(-s.shell.drag * dt);
      s.vx *= slow;
      s.vy = s.vy * slow + s.shell.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.trail.push(s.x, s.y);
      if (s.trail.length > s.shell.trail * 2) s.trail.splice(0, 2);
      let alpha = 1 - age ** 2.4;
      if (age > 0.55) alpha *= rand(0.35, 1); // glitrer mot slutten
      this.streak(s.trail, age < 0.09 ? '#ffffff' : s.color, s.shell.width * (1 - age * 0.5), alpha);
      return true;
    });
    for (const s of born) {
      for (let i = 0; i < 4; i++) this.spark(s.x, s.y, rand(-90, 90), rand(-90, 90), '#fff3d6', { drag: 3, gravity: 60, trail: 2, width: 1.4 }, rand(0.12, 0.3));
    }
  }

  /** Strek som er svak bakerst og sterk foran. */
  streak(trail, color, width, alpha) {
    const { ctx } = this;
    const n = trail.length / 2;
    if (n < 2) return;
    ctx.strokeStyle = color;
    const mid = Math.floor(n / 2);
    for (const [from, to, a, w] of [[0, mid, 0.28, 0.7], [mid, n - 1, 1, 1]]) {
      if (to <= from) continue;
      ctx.globalAlpha = alpha * a;
      ctx.lineWidth = width * w;
      ctx.beginPath();
      ctx.moveTo(trail[from * 2], trail[from * 2 + 1]);
      for (let i = from + 1; i <= to; i++) ctx.lineTo(trail[i * 2], trail[i * 2 + 1]);
      ctx.stroke();
    }
  }
}

export const fireworks = new Fireworks(document.getElementById('fireworks'));
