/* Guerra en el cielo: motor de la presentación (navegación, transiciones, partículas y sonido). */
(() => {
  'use strict';
  const W = 1920, H = 1080;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const stage = $('#stage'), wrap = $('#slides'), layer = $('#fxlayer');
  const slides = $$('.slide', wrap);
  let idx = 0, busy = false, started = false, scale = 1;
  const steps = new Map(); // slide -> current step

  /* ---------- escala del escenario 1920x1080 ---------- */
  function fit() {
    scale = Math.min(innerWidth / W, innerHeight / H);
    stage.style.transform = `translate(-50%,-50%) scale(${scale})`;
  }
  addEventListener('resize', fit);
  fit();
  function center(el) {
    const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - s.left) / scale, y: (r.top + r.height / 2 - s.top) / scale };
  }

  /* ---------- sonido sintetizado (sin archivos, sin música) ---------- */
  const sfx = (() => {
    let ac = null, master = null, noise = null, on = true;
    function init() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      master = ac.createGain();
      master.gain.value = 0.5;
      master.connect(comp); comp.connect(ac.destination);
      const len = ac.sampleRate * 2;
      noise = ac.createBuffer(1, len, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const ok = () => ac && on && ac.state === 'running';
    const now = () => ac.currentTime;
    function env(g, t, a, peak, dec) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    }
    function nsrc(t, dur) {
      const s = ac.createBufferSource();
      s.buffer = noise; s.loop = true;
      s.start(t, Math.random() * 1.5); s.stop(t + dur);
      return s;
    }
    function out(node, pan = 0) {
      if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(master); }
      else node.connect(master);
    }
    function shot(t, vol = 0.45, pan = 0) {
      const n = nsrc(t, 0.25), bp = ac.createBiquadFilter(), g = ac.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.7;
      env(g, t, 0.002, vol, 0.08);
      n.connect(bp); bp.connect(g); out(g, pan);
      const o = ac.createOscillator(), g2 = ac.createGain();
      o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
      env(g2, t, 0.002, vol * 0.9, 0.13);
      o.connect(g2); out(g2, pan); o.start(t); o.stop(t + 0.2);
    }
    return {
      init,
      toggle() { on = !on; if (master) master.gain.setTargetAtTime(on ? 0.5 : 0, now(), 0.05); return on; },
      get on() { return on; },
      burst(n = 10, gap = 0.075, pan = 0) {
        if (!ok()) return; const t = now();
        for (let i = 0; i < n; i++) shot(t + i * gap + Math.random() * 0.012, 0.3 + Math.random() * 0.15, pan);
      },
      shot(pan = 0) { if (ok()) shot(now(), 0.5, pan); },
      boom(vol = 1, delay = 0) {
        if (!ok()) return; const t = now() + delay;
        const n = nsrc(t, 3.2), lp = ac.createBiquadFilter(), g = ac.createGain();
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(80, t + 2);
        env(g, t, 0.008, vol, 2.4);
        n.connect(lp); lp.connect(g); out(g);
        const o = ac.createOscillator(), g2 = ac.createGain();
        o.frequency.setValueAtTime(75, t); o.frequency.exponentialRampToValueAtTime(26, t + 1.3);
        env(g2, t, 0.01, vol * 1.1, 1.6);
        o.connect(g2); out(g2); o.start(t); o.stop(t + 1.9);
      },
      whistle(dur = 1.1) {
        if (!ok()) return; const t = now();
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(380, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); out(g); o.start(t); o.stop(t + dur + 0.05);
      },
      engine(dur = 1.5, dir = -1) {
        if (!ok()) return; const t = now();
        const o = ac.createOscillator(), lp = ac.createBiquadFilter(), am = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain(), g = ac.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(92, t); o.frequency.linearRampToValueAtTime(112, t + dur * 0.45); o.frequency.exponentialRampToValueAtTime(58, t + dur);
        lp.type = 'lowpass'; lp.frequency.value = 900;
        lfo.frequency.value = 24; depth.gain.value = 0.45; am.gain.value = 0.55;
        lfo.connect(depth); depth.connect(am.gain);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(lp); lp.connect(am); am.connect(g);
        if (ac.createStereoPanner) {
          const p = ac.createStereoPanner(); p.pan.setValueAtTime(-dir, t); p.pan.linearRampToValueAtTime(dir, t + dur);
          g.connect(p); p.connect(master);
        } else g.connect(master);
        o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
        const n = nsrc(t, dur), bp = ac.createBiquadFilter(), g2 = ac.createGain();
        bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6;
        g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.35, t + dur * 0.45); g2.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        n.connect(bp); bp.connect(g2); out(g2);
      },
      // zumbido de avión suave y largo (travesía de Sikorski); devuelve una función para cortarlo
      drone(dur = 6, delay = 0, pan0 = 0.5, pan1 = -0.5) {
        if (!ok()) return null;
        const t = now() + delay, end = t + dur, fall = end - 1.6;
        const o = ac.createOscillator(), lp = ac.createBiquadFilter(), am = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
        const wob = ac.createOscillator(), wobd = ac.createGain(), g = ac.createGain(), kill = ac.createGain();
        // motor de pistón como engine(): diente de sierra con los golpes de los cilindros (AM) y un ligero vaivén
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(90, t); o.frequency.setValueAtTime(90, fall); o.frequency.linearRampToValueAtTime(72, end);
        wob.frequency.value = 0.4; wobd.gain.value = 3; wob.connect(wobd); wobd.connect(o.frequency);
        lfo.frequency.setValueAtTime(24, t); lfo.frequency.setValueAtTime(24, fall); lfo.frequency.linearRampToValueAtTime(19, end);
        depth.gain.value = 0.45; am.gain.value = 0.55;
        lfo.connect(depth); depth.connect(am.gain);
        lp.type = 'lowpass'; lp.frequency.value = 800;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 1.5);
        g.gain.setValueAtTime(0.05, fall); g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(lp); lp.connect(am); am.connect(g); g.connect(kill);
        // aire de la hélice
        const n = nsrc(t, dur + 0.1), bp = ac.createBiquadFilter(), g2 = ac.createGain();
        bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.7;
        g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.03, t + 1.5);
        g2.gain.setValueAtTime(0.03, fall); g2.gain.exponentialRampToValueAtTime(0.0001, end);
        n.connect(bp); bp.connect(g2); g2.connect(kill);
        if (ac.createStereoPanner) {
          const p = ac.createStereoPanner(); p.pan.setValueAtTime(pan0, t); p.pan.linearRampToValueAtTime(pan1, end);
          kill.connect(p); p.connect(master);
        } else kill.connect(master);
        [o, lfo, wob].forEach((x) => { x.start(t); x.stop(end + 0.05); });
        return () => {
          const k = now();
          kill.gain.setTargetAtTime(0, k, 0.08);
          [o, lfo, wob, n].forEach((x) => { try { x.stop(k + 0.5); } catch (_) { /* ya parado */ } });
        };
      },
      // silbido de algo que corta el aire al caer (bomba, misil, vórtice de juguete)
      falling(dur = 2) {
        if (!ok()) return; const t = now(), end = t + dur;
        const o = ac.createOscillator(), am = ac.createGain(), trem = ac.createOscillator(), td = ac.createGain(), g = ac.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(1700, t); o.frequency.exponentialRampToValueAtTime(480, end);
        trem.frequency.setValueAtTime(32, t); trem.frequency.linearRampToValueAtTime(18, end);
        td.gain.value = 0.35; am.gain.value = 0.65;
        trem.connect(td); td.connect(am.gain);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 0.3);
        g.gain.exponentialRampToValueAtTime(0.2, end - 0.05); g.gain.linearRampToValueAtTime(0.0001, end);
        o.connect(am); am.connect(g); out(g);
        const n = nsrc(t, dur), bp = ac.createBiquadFilter(), g2 = ac.createGain();
        bp.type = 'bandpass'; bp.Q.value = 2.5;
        bp.frequency.setValueAtTime(2600, t); bp.frequency.exponentialRampToValueAtTime(650, end);
        g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.18, t + 0.35);
        g2.gain.exponentialRampToValueAtTime(0.42, end - 0.05); g2.gain.linearRampToValueAtTime(0.0001, end);
        n.connect(bp); bp.connect(g2); out(g2);
        [o, trem].forEach((x) => { x.start(t); x.stop(end + 0.05); });
      },
      whoosh(dur = 0.9) {
        if (!ok()) return; const t = now();
        const n = nsrc(t, dur), bp = ac.createBiquadFilter(), g = ac.createGain();
        bp.type = 'bandpass'; bp.Q.value = 1.2;
        bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.5); bp.frequency.exponentialRampToValueAtTime(400, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        n.connect(bp); bp.connect(g); out(g);
      },
      crackle(dur = 1.2, count = 70) {
        if (!ok()) return; const t0 = now();
        for (let i = 0; i < count; i++) {
          const t = t0 + Math.random() * dur, n = nsrc(t, 0.03), hp = ac.createBiquadFilter(), g = ac.createGain();
          hp.type = 'highpass'; hp.frequency.value = 1500 + Math.random() * 3000;
          env(g, t, 0.001, 0.08 + Math.random() * 0.2, 0.015 + Math.random() * 0.03);
          n.connect(hp); hp.connect(g); out(g, rand(-0.6, 0.6));
        }
      },
      rip() {
        if (!ok()) return; const t0 = now();
        for (let i = 0; i < 26; i++) {
          const t = t0 + i * 0.022 + Math.random() * 0.01, n = nsrc(t, 0.05), bp = ac.createBiquadFilter(), g = ac.createGain();
          bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 2500; bp.Q.value = 1.5;
          env(g, t, 0.002, 0.25 + Math.random() * 0.2, 0.03);
          n.connect(bp); bp.connect(g); out(g, -0.5 + i / 26);
        }
      },
      rotor(dur = 1.6) {
        if (!ok()) return; const t = now();
        const n = nsrc(t, dur), lp = ac.createBiquadFilter(), am = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain(), g = ac.createGain();
        lp.type = 'lowpass'; lp.frequency.value = 420;
        lfo.frequency.setValueAtTime(6, t); lfo.frequency.linearRampToValueAtTime(16, t + dur);
        depth.gain.value = 0.9; am.gain.value = 0.2;
        lfo.connect(depth); depth.connect(am.gain);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        n.connect(lp); lp.connect(am); am.connect(g); out(g);
        lfo.start(t); lfo.stop(t + dur);
      },
      dive(dur = 1.1) {
        if (!ok()) return; const t = now();
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(180, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); out(g); o.start(t); o.stop(t + dur + 0.05);
        this.whoosh(dur);
      },
      type() {
        if (!ok()) return; const t = now();
        const n = nsrc(t, 0.04), bp = ac.createBiquadFilter(), g = ac.createGain();
        bp.type = 'bandpass'; bp.frequency.value = 2600 + Math.random() * 900; bp.Q.value = 2;
        env(g, t, 0.001, 0.22, 0.03);
        n.connect(bp); bp.connect(g); out(g);
      },
      siren(dur = 2.4) {
        if (!ok()) return; const t = now();
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.setValueAtTime(420, t); o.frequency.linearRampToValueAtTime(880, t + dur * 0.45); o.frequency.linearRampToValueAtTime(380, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); out(g); o.start(t); o.stop(t + dur + 0.05);
      },
    };
  })();

  /* ---------- partículas en canvas ---------- */
  const fx = (() => {
    const cv = $('#fx'), ctx = cv.getContext('2d');
    const RES = 0.5;
    cv.width = W * RES; cv.height = H * RES;
    const P = [], SP = {};
    let ambient = [], last = performance.now(), acc = {};
    function sprite(name, stops) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      stops.forEach(([o, col]) => gr.addColorStop(o, col));
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      SP[name] = c;
    }
    sprite('fire', [[0, 'rgba(255,244,210,1)'], [0.22, 'rgba(255,176,64,.9)'], [0.6, 'rgba(205,62,18,.45)'], [1, 'rgba(120,20,0,0)']]);
    sprite('smoke', [[0, 'rgba(48,46,43,.62)'], [0.5, 'rgba(42,40,38,.34)'], [1, 'rgba(36,36,36,0)']]);
    sprite('fog', [[0, 'rgba(176,170,160,.42)'], [0.6, 'rgba(150,145,136,.18)'], [1, 'rgba(130,130,130,0)']]);
    sprite('glow', [[0, 'rgba(255,236,190,1)'], [0.3, 'rgba(255,165,60,.6)'], [1, 'rgba(255,100,0,0)']]);
    sprite('snow', [[0, 'rgba(255,255,255,.95)'], [0.5, 'rgba(240,246,255,.45)'], [1, 'rgba(255,255,255,0)']]);
    sprite('red', [[0, 'rgba(255,130,100,1)'], [0.4, 'rgba(225,34,24,.6)'], [1, 'rgba(150,0,0,0)']]);
    const ADD = { fire: 1, glow: 1, red: 1, spark: 1, tracer: 1, ring: 1 };
    function add(p) {
      if (P.length > 1100) return;
      P.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, life: 1, age: 0, size: 10, grow: 0, alpha: 1, rot: 0, vr: 0, t: 'fire', fadeIn: 0 }, p));
    }
    function radial(x, y, n, o) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), v = rand(o.v[0], o.v[1]);
        add({ x: x + rand(-o.j || 0, o.j || 0), y: y + rand(-o.j || 0, o.j || 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v * (o.squash || 1),
          ay: o.ay || 0, drag: o.drag || 0, life: rand(o.life[0], o.life[1]), size: rand(o.size[0], o.size[1]), grow: o.grow || 0,
          t: o.t, alpha: o.alpha ?? 1, vr: rand(-8, 8), fadeIn: o.fadeIn || 0 });
      }
    }
    const api = {
      explosion(x, y, k = 1) {
        add({ x, y, t: 'ring', size: 20, grow: 1500 * k, life: 0.55 });
        add({ x, y, t: 'glow', size: 700 * k, grow: 300, life: 0.35 });
        radial(x, y, 46 * k, { t: 'fire', v: [80, 760 * k], drag: 2.6, life: [0.45, 1.15], size: [70 * k, 170 * k], grow: 130 });
        radial(x, y, 34 * k, { t: 'smoke', v: [40, 300 * k], drag: 1.8, ay: -45, life: [1.6, 3.2], size: [140 * k, 300 * k], grow: 90, fadeIn: 0.15 });
        radial(x, y, 60 * k, { t: 'spark', v: [400, 1500 * k], ay: 700, drag: 0.6, life: [0.4, 1.1], size: [2, 3] });
        radial(x, y, 26 * k, { t: 'debris', v: [300, 950 * k], ay: 1500, drag: 0.3, life: [1, 1.7], size: [6, 18] });
      },
      muzzle(x, y, dir = 0) {
        add({ x, y, t: 'glow', size: 140, life: 0.08 });
        for (let i = 0; i < 8; i++) {
          const a = dir + rand(-0.5, 0.5), v = rand(500, 1300);
          add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 'spark', life: rand(0.1, 0.3), size: 2, drag: 2 });
        }
      },
      impact(x, y) {
        add({ x, y, t: 'glow', size: 120, life: 0.12 });
        radial(x, y, 14, { t: 'spark', v: [200, 900], ay: 900, life: [0.2, 0.6], size: [2, 2] });
        radial(x, y, 3, { t: 'smoke', v: [10, 60], ay: -20, life: [0.8, 1.6], size: [50, 90], grow: 60, fadeIn: 0.1 });
        radial(x, y, 5, { t: 'debris', v: [150, 450], ay: 1400, life: [0.5, 1], size: [3, 7] });
      },
      flak(x, y) {
        add({ x, y, t: 'glow', size: 160, life: 0.12 });
        radial(x, y, 5, { t: 'smoke', v: [5, 40], life: [2, 3.4], size: [60, 110], grow: 45, fadeIn: 0.05, alpha: 1.2 });
        radial(x, y, 8, { t: 'spark', v: [150, 500], ay: 300, life: [0.2, 0.5], size: [2, 2] });
      },
      trail(x, y) { add({ x, y, vx: rand(-20, 20), vy: rand(-20, 20), t: 'fog', size: rand(40, 70), grow: 70, life: rand(0.8, 1.4), fadeIn: 0.1 }); },
      smokeWall() {
        for (let i = 0; i < 150; i++) {
          add({ x: rand(-100, W + 100), y: rand(-100, H + 100), vx: rand(-40, 40), vy: rand(-30, 10), t: i % 3 ? 'smoke' : 'fog', size: rand(300, 620), grow: 60, life: rand(2.2, 3), fadeIn: 0.28, alpha: 1.5 });
        }
      },
      clouds(dir = 1) {
        for (let i = 0; i < 40; i++) {
          add({ x: dir > 0 ? rand(-600, 0) : rand(W, W + 600), y: rand(0, H), vx: dir * rand(1800, 3200), t: 'fog', size: rand(200, 420), life: rand(0.8, 1.2), fadeIn: 0.15, alpha: 1.3 });
        }
      },
      tracers(x, y, ang, n = 6) {
        for (let i = 0; i < n; i++) {
          const v = rand(1500, 1900), a = ang + rand(-0.03, 0.03);
          add({ x: x - Math.cos(a) * i * 40, y: y - Math.sin(a) * i * 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 'tracer', life: 0.9, size: 3 });
        }
      },
      embersAt(x, y, n = 20) { radial(x, y, n, { t: 'glow', v: [30, 220], ay: -80, drag: 0.8, life: [0.8, 2], size: [8, 20] }); },
      ring(x, y, color) { add({ x, y, t: 'ring', size: 10, grow: 2600, life: 0.7, color }); },
      streak(x, y, vy = 0) { add({ x: x + rand(-6, 6), y, vx: rand(-25, 25), vy: vy * rand(0.85, 1.1), t: 'fog', size: rand(28, 52), grow: 110, life: rand(0.7, 1.1), fadeIn: 0.05, alpha: 1.3 }); },
      rush(n = 10) { for (let i = 0; i < n; i++) add({ x: rand(-100, W + 100), y: H + rand(60, 500), vy: -rand(1900, 2700), t: 'fog', size: rand(220, 420), life: 1.1, fadeIn: 0.1, alpha: 1.1 }); },
      setAmbient(list) { ambient = (list || '').split(/\s+/).filter(Boolean); acc = {}; },
      clear() { P.length = 0; },
    };
    // generadores ambientales (partículas por segundo)
    const AMB = {
      embers(dt) { spawn('embers', 22, dt, () => add({ x: rand(0, W), y: H + 20, vx: rand(-20, 20), vy: rand(-140, -50), ax: rand(-30, 30), t: 'glow', size: rand(6, 16), life: rand(4, 7), fadeIn: 0.1, alpha: 0.85 })); },
      redembers(dt) { spawn('redembers', 26, dt, () => add({ x: rand(0, W), y: H + 20, vx: rand(-30, 30), vy: rand(-160, -60), ax: rand(-30, 30), t: 'red', size: rand(8, 20), life: rand(4, 7), fadeIn: 0.1, alpha: 0.9 })); },
      snow(dt) { spawn('snow', 70, dt, () => add({ x: rand(-100, W + 100), y: -20, vx: rand(-60, 20), vy: rand(60, 150), ax: rand(-10, 10), t: 'snow', size: rand(4, 13), life: 12, alpha: rand(0.5, 1) })); },
      smoke(dt) { spawn('smoke', 3, dt, () => add({ x: rand(-200, W), y: H + 100, vx: rand(20, 60), vy: rand(-40, -15), t: 'fog', size: rand(400, 700), grow: 30, life: rand(9, 13), fadeIn: 0.2, alpha: 0.55 })); },
      flak(dt) { spawn('flak', 0.9, dt, () => api.flak(rand(150, W - 150), rand(80, H * 0.45))); },
      dogfight(dt) { spawn('dogfight', 0.6, dt, () => { const x = rand(200, W - 200), y = rand(120, 520); api.tracers(x, y, rand(-0.4, 0.4) + (Math.random() < 0.5 ? Math.PI : 0), 5); }); },
    };
    function spawn(key, rate, dt, f) {
      acc[key] = (acc[key] || 0) + rate * dt;
      while (acc[key] >= 1) { acc[key] -= 1; f(); }
    }
    function frame(t) {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      for (const a of ambient) if (AMB[a]) AMB[a](dt);
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.age += dt;
        if (p.age >= p.life || p.y > H + 400 || p.x < -900 || p.x > W + 900) { P.splice(i, 1); continue; }
        p.vx += p.ax * dt; p.vy += p.ay * dt;
        if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        const k = p.age / p.life;
        let a = p.fadeIn && k < p.fadeIn ? k / p.fadeIn : 1 - (k - (p.fadeIn || 0)) / (1 - (p.fadeIn || 0));
        a = Math.max(0, Math.min(1, a * p.alpha));
        ctx.globalCompositeOperation = ADD[p.t] ? 'lighter' : 'source-over';
        ctx.globalAlpha = a;
        const s = p.size + p.grow * p.age;
        if (SP[p.t]) {
          if (p.t === 'snow') { ctx.drawImage(SP.snow, p.x + Math.sin(p.age * 2 + p.size) * 12 - s / 2, p.y - s / 2, s, s); }
          else ctx.drawImage(SP[p.t], p.x - s / 2, p.y - s / 2, s, s);
        } else if (p.t === 'spark' || p.t === 'tracer') {
          const len = p.t === 'tracer' ? 0.05 : 0.025;
          ctx.strokeStyle = p.t === 'tracer' ? '#ffe79a' : '#ffd38a';
          ctx.lineWidth = p.t === 'tracer' ? 4 : 2.5;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * len, p.y - p.vy * len); ctx.stroke();
        } else if (p.t === 'debris') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#1a1612'; ctx.fillRect(-s / 2, -s / 3, s, s * 0.66); ctx.restore();
        } else if (p.t === 'ring') {
          ctx.strokeStyle = p.color || 'rgba(255,238,210,1)'; ctx.lineWidth = 26 * (1 - k) + 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return api;
  })();

  /* ---------- utilidades de animación ---------- */
  const flashEl = $('#flash');
  function flash(color = '#fff', a = 0.9, d = 0.5) { gsap.fromTo(flashEl, { background: color, opacity: a }, { opacity: 0, duration: d, ease: 'power2.out' }); }
  function shake(power = 26, dur = 0.6) {
    const tl = gsap.timeline();
    const n = Math.round(dur / 0.045);
    for (let i = 0; i < n; i++) { const k = 1 - i / n; tl.to(stage, { x: rand(-power, power) * k * scale, y: rand(-power, power) * k * scale, duration: 0.045, ease: 'none' }); }
    tl.to(stage, { x: 0, y: 0, duration: 0.05 });
    return tl;
  }
  const FROM = {
    left: { x: -300, opacity: 0 }, right: { x: 300, opacity: 0 }, top: { y: -260, opacity: 0 }, bottom: { y: 260, opacity: 0 },
    zoom: { scale: 1.7, opacity: 0, filter: 'blur(14px)' }, shrink: { scale: 0.3, opacity: 0 }, spin: { rotation: -30, scale: 0.5, opacity: 0 },
    drop: { y: -900, rotation: () => rand(-14, 14) }, fade: { opacity: 0 }, skew: { x: -500, skewX: 35, opacity: 0 },
    flip: { rotationY: 95, opacity: 0, transformPerspective: 900 }, tilt: { rotationX: -80, y: 80, opacity: 0, transformPerspective: 900 },
    farleft: { x: -1400, rotation: -12 }, farright: { x: 1400, rotation: 12 },
  };
  const MIXED = ['left', 'top', 'right', 'zoom', 'bottom', 'spin', 'skew', 'flip', 'tilt'];
  const curStep = (s) => steps.get(s) || 0;
  function visibleEls(slide) { return $$('.a', slide).filter((e) => !e.dataset.step || +e.dataset.step <= curStep(slide)); }
  function prepare(slide) {
    steps.set(slide, 0);
    $$('[data-step]', slide).forEach((e) => e.classList.add('pending'));
  }
  function enter(slide, style = 'mixed', delay = 0) {
    const els = visibleEls(slide);
    gsap.set(els, { clearProps: 'opacity' });
    const tl = gsap.timeline({ delay });
    els.forEach((el, i) => {
      const s = el.dataset.from || (style === 'mixed' ? MIXED[i % MIXED.length] : style);
      const vars = Object.assign({}, FROM[s] || FROM.fade);
      const ease = s === 'drop' ? 'bounce.out' : s.startsWith('far') ? 'expo.out' : 'power3.out';
      tl.from(el, Object.assign(vars, { duration: s === 'drop' ? 1.1 : 0.85, ease, clearProps: 'transform,opacity,filter' }), i * 0.085 + (+el.dataset.delay || 0));
    });
    hook(slide, 'enter');
    return tl;
  }
  function activate(slide) {
    slides.forEach((s) => s.classList.toggle('active', s === slide));
    fx.setAmbient(slide.dataset.fx || '');
    $('#bar').style.width = (100 * slides.indexOf(slide) / (slides.length - 1)) + '%';
    $('#count').textContent = String(slides.indexOf(slide) + 1).padStart(2, '0') + ' / ' + slides.length;
    history.replaceState(null, '', '#' + (slides.indexOf(slide) + 1));
  }
  function reset(slide) {
    gsap.killTweensOf(slide);
    const all = [slide, ...$$('*', slide)];
    gsap.killTweensOf(all);
    gsap.set(all, { clearProps: 'transform,transformOrigin,opacity,filter,clipPath,visibility' });
    slide.style.removeProperty('-webkit-mask-image'); slide.style.removeProperty('mask-image'); slide.style.zIndex = '';
    $$('.hole', slide).forEach((h) => h.remove());
    hook(slide, 'leave');
  }
  function under(cur, next) { next.classList.add('active'); next.style.zIndex = 1; cur.style.zIndex = 2; gsap.set(visibleEls(next), { opacity: 0 }); }
  function clone(slide) {
    const c = slide.cloneNode(true);
    c.removeAttribute('id'); c.classList.add('active', 'clone');
    $$('canvas', c).forEach((x) => x.remove());
    layer.appendChild(c);
    return c;
  }

  /* ---------- siluetas ---------- */
  function plane(kind = 'biplane', w = 900) {
    const d = document.createElement('div');
    d.className = 'flyer';
    d.innerHTML = `<svg viewBox="0 0 400 170" width="${w}"><use href="#sil-${kind}"/></svg>`;
    layer.appendChild(d);
    return d;
  }

  /* ---------- transiciones ---------- */
  const T = {};
  T.fade = (cur, next) => {
    const tl = gsap.timeline();
    tl.to(cur, { opacity: 0, duration: 0.35 });
    tl.add(() => { reset(cur); activate(next); enter(next, 'fade'); });
    return tl;
  };
  T.back = (cur, next) => {
    const tl = gsap.timeline();
    tl.to(cur, { x: 200, opacity: 0, duration: 0.3, ease: 'power2.in' });
    tl.add(() => {
      reset(cur); activate(next);
      $$('[data-step]', next).forEach((e) => e.classList.remove('pending'));
      $$('[data-hide-step]', next).forEach((e) => { e.style.visibility = 'hidden'; });
      steps.set(next, 99); hook(next, 'enter', true);
    });
    tl.from(next, { x: -200, opacity: 0, duration: 0.35, ease: 'power2.out', clearProps: 'transform,opacity' });
    return tl;
  };
  T.blast = (cur, next) => {
    const c = { x: rand(760, 1160), y: rand(480, 640) };
    const tl = gsap.timeline();
    sfx.boom(1); fx.explosion(c.x, c.y, 1.25); flash('#fff7e0', 0.95, 0.6); shake(34, 0.8);
    visibleEls(cur).forEach((el) => {
      const p = center(el), dx = p.x - c.x, dy = p.y - c.y, L = Math.hypot(dx, dy) || 1;
      tl.to(el, { x: (dx / L) * rand(1100, 1700), y: (dy / L) * rand(900, 1400) - 200, rotation: rand(-200, 200), scale: rand(0.5, 1.3), opacity: 0, duration: rand(0.7, 1.05), ease: 'power3.out' }, 0);
    });
    tl.to($$('.bg', cur), { scale: 1.35, opacity: 0, duration: 0.7, ease: 'power2.out' }, 0);
    tl.add(() => { reset(cur); activate(next); }, 0.62);
    tl.add(() => { enter(next, 'drop'); shake(12, 0.4); }, 0.66);
    return tl;
  };
  T.strafe = (cur, next) => {
    under(cur, next);
    const tl = gsap.timeline();
    const fromLeft = Math.random() < 0.5, n = 15;
    sfx.burst(n, 0.07, fromLeft ? -0.6 : 0.6);
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), x = fromLeft ? 160 + k * 1600 : 1760 - k * 1600, y = 330 + Math.sin(k * 5.2) * 160 + k * 220 + rand(-40, 40);
      tl.add(() => {
        const h = document.createElement('i');
        h.className = 'hole'; h.style.left = x + 'px'; h.style.top = y + 'px'; h.style.transform = `translate(-50%,-50%) rotate(${rand(0, 360)}deg) scale(${rand(0.7, 1.2)})`;
        cur.appendChild(h); fx.impact(x, y);
      }, i * 0.07);
    }
    tl.add(() => shake(10, 0.3), n * 0.07);
    tl.set(cur, { transformOrigin: fromLeft ? '0% 100%' : '100% 100%' }, n * 0.07);
    tl.to(cur, { rotation: fromLeft ? 9 : -9, duration: 0.25, ease: 'power1.in' }, n * 0.07 + 0.05);
    tl.to(cur, { y: 1500, rotation: fromLeft ? 38 : -38, duration: 0.8, ease: 'power2.in' }, '>-0.02');
    tl.add(() => { reset(cur); activate(next); enter(next, fromLeft ? 'farright' : 'farleft'); }, '>-0.45');
    return tl;
  };
  T.flyby = (cur, next) => {
    under(cur, next);
    const dir = next.dataset.dir === 'right' ? 1 : -1; // hacia donde vuela
    const pl = plane('biplane', 1000);
    if (dir > 0) pl.firstChild.style.transform = 'scaleX(-1)';
    const tl = gsap.timeline();
    sfx.engine(1.5, dir);
    const x0 = dir < 0 ? W + 80 : -1080, x1 = dir < 0 ? -1200 : W + 200;
    gsap.set(pl, { x: x0, y: 300, rotation: dir * -4 });
    const st = { p: 0 };
    tl.to(st, {
      p: 1, duration: 1.25, ease: 'power1.inOut',
      onUpdate() {
        const x = x0 + (x1 - x0) * st.p, y = 300 + Math.sin(st.p * Math.PI) * -60;
        gsap.set(pl, { x, y, rotation: dir * (-4 + st.p * 8) });
        const tail = dir < 0 ? x + 900 : x + 100; // borde de la estela
        const cut = Math.max(0, Math.min(W, tail));
        cur.style.clipPath = dir < 0 ? `inset(0 ${W - cut}px 0 0)` : `inset(0 0 0 ${cut}px)`;
        if (Math.random() < 0.8) fx.trail(dir < 0 ? x + 880 : x + 120, y + 150 + rand(-30, 30));
      },
    });
    tl.add(() => enter(next, dir < 0 ? 'left' : 'right'), 0.3);
    tl.add(() => { pl.remove(); reset(cur); activate(next); });
    return tl;
  };
  T.roll = (cur, next) => {
    const tl = gsap.timeline();
    sfx.whoosh(1.2); fx.clouds(Math.random() < 0.5 ? 1 : -1);
    tl.to(wrap, { rotation: 180, scale: 0.45, filter: 'blur(10px)', duration: 0.55, ease: 'power2.in' });
    tl.add(() => { reset(cur); activate(next); });
    tl.to(wrap, { rotation: 360, scale: 1, filter: 'blur(0px)', duration: 0.65, ease: 'power2.out' });
    tl.add(() => gsap.set(wrap, { clearProps: 'all' }));
    tl.add(() => enter(next, 'mixed'), 0.65);
    return tl;
  };
  T.scope = (cur, next) => {
    const t = { x: rand(700, 1220), y: rand(400, 680) };
    const sc = document.createElement('div');
    sc.className = 'scope';
    sc.innerHTML = '<svg viewBox="-200 -200 400 400" width="400" height="400"><circle r="150" fill="none" stroke="#e8d9a8" stroke-width="4"/><circle r="100" fill="none" stroke="#e8d9a8" stroke-width="2" stroke-dasharray="8 10"/><path d="M-200 0H-40M40 0H200M0 -200V-40M0 40V200" stroke="#e8d9a8" stroke-width="4"/><circle r="6" fill="#d7261e"/></svg>';
    layer.appendChild(sc);
    gsap.set(sc, { x: W / 2 - 200, y: H / 2 - 200, scale: 3, opacity: 0 });
    const tl = gsap.timeline();
    sfx.whoosh(0.6);
    tl.to(sc, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' });
    tl.to(sc, { x: t.x - 200, y: t.y - 200, duration: 0.45, ease: 'power2.inOut' });
    tl.add(() => { sfx.shot(); fx.muzzle(t.x, t.y); flash('#fff', 0.6, 0.25); });
    tl.set(cur, { transformOrigin: `${t.x}px ${t.y}px` });
    tl.to(cur, { scale: 4, opacity: 0, duration: 0.55, ease: 'power3.in' });
    tl.add(() => { reset(cur); activate(next); gsap.set(next, { clipPath: `circle(0px at ${t.x}px ${t.y}px)` }); });
    tl.to(next, { clipPath: `circle(1400px at ${t.x}px ${t.y}px)`, duration: 0.7, ease: 'power2.out', clearProps: 'clipPath' });
    tl.to(sc, { scale: 6, opacity: 0, duration: 0.6, ease: 'power2.in' }, '<');
    tl.add(() => sc.remove());
    tl.add(() => enter(next, 'zoom'), '<-0.5');
    return tl;
  };
  T.burn = (cur, next) => {
    under(cur, next);
    const bx = rand(500, 1400), by = rand(350, 750);
    const ring = document.createElement('div');
    ring.className = 'burnring';
    layer.appendChild(ring);
    const st = { r: 0 };
    sfx.crackle(1.4, 90);
    const tl = gsap.timeline();
    tl.to(st, {
      r: 2300, duration: 1.5, ease: 'power2.in',
      onUpdate() {
        const m = `radial-gradient(circle at ${bx}px ${by}px, transparent ${st.r}px, #000 ${st.r + 70}px)`;
        cur.style.webkitMaskImage = m; cur.style.maskImage = m;
        gsap.set(ring, { x: bx, y: by, xPercent: -50, yPercent: -50, width: st.r * 2 + 90, height: st.r * 2 + 90 });
        if (st.r > 20) for (let i = 0; i < 4; i++) { const a = rand(0, Math.PI * 2); fx.embersAt(bx + Math.cos(a) * st.r, by + Math.sin(a) * st.r, 2); }
      },
    });
    tl.add(() => enter(next, 'mixed'), 0.5);
    tl.add(() => { ring.remove(); reset(cur); activate(next); });
    return tl;
  };
  function shards(cols, rows, cx, cy) {
    const pts = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const edge = i === 0 || j === 0 || i === cols || j === rows;
      pts.push([i * W / cols + (edge ? 0 : rand(-90, 90)), j * H / rows + (edge ? 0 : rand(-80, 80))]);
    }
    const P = (i, j) => pts[j * (cols + 1) + i], out = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      if ((i + j) % 2) { out.push([a, b, c], [a, c, d]); } else { out.push([a, b, d], [b, c, d]); }
    }
    return out;
  }
  T.shatter = (cur, next) => {
    under(cur, next);
    const cx = rand(800, 1120), cy = rand(450, 630);
    const polys = shards(5, 3, cx, cy);
    sfx.boom(0.6); sfx.crackle(0.5, 40); fx.impact(cx, cy); flash('#fff', 0.5, 0.3);
    const tl = gsap.timeline();
    const parts = polys.map((poly) => {
      const c = clone(cur);
      c.style.clipPath = `polygon(${poly.map((p) => `${p[0]}px ${p[1]}px`).join(',')})`;
      const mx = (poly[0][0] + poly[1][0] + poly[2][0]) / 3, my = (poly[0][1] + poly[1][1] + poly[2][1]) / 3;
      c.style.transformOrigin = `${mx}px ${my}px`;
      return { c, mx, my };
    });
    cur.style.visibility = 'hidden';
    parts.forEach(({ c, mx, my }) => {
      const dx = mx - cx, dy = my - cy, L = Math.hypot(dx, dy) || 1;
      tl.to(c, { x: (dx / L) * rand(500, 1300), y: (dy / L) * rand(400, 1000) + 300, z: rand(200, 900), rotationX: rand(-180, 180), rotationY: rand(-180, 180), rotation: rand(-90, 90), opacity: 0, duration: rand(0.9, 1.3), ease: 'power2.in', transformPerspective: 1400 }, rand(0, 0.12));
    });
    tl.add(() => enter(next, 'shrink'), 0.35);
    tl.add(() => { parts.forEach(({ c }) => c.remove()); reset(cur); activate(next); });
    return tl;
  };
  T.tear = (cur, next) => {
    under(cur, next);
    const pts = [];
    for (let y = 0; y <= H; y += 60) pts.push([W / 2 + rand(-70, 70), y]);
    pts[pts.length - 1][1] = H;
    const L = clone(cur), R = clone(cur);
    L.style.clipPath = `polygon(0 0, ${pts.map((p) => `${p[0]}px ${p[1]}px`).join(',')}, 0 ${H}px)`;
    R.style.clipPath = `polygon(${W}px 0, ${pts.map((p) => `${p[0]}px ${p[1]}px`).join(',')}, ${W}px ${H}px)`;
    cur.style.visibility = 'hidden';
    sfx.rip();
    const tl = gsap.timeline();
    tl.to(L, { x: -40, rotation: -2, duration: 0.18, ease: 'power1.out' }, 0);
    tl.to(R, { x: 40, rotation: 2, duration: 0.18, ease: 'power1.out' }, 0);
    tl.to(L, { x: -1250, rotation: -14, duration: 0.85, ease: 'power3.in' }, 0.2);
    tl.to(R, { x: 1250, rotation: 14, duration: 0.85, ease: 'power3.in' }, 0.2);
    tl.add(() => { flash('#d7261e', 0.55, 0.7); enter(next, 'zoom'); }, 0.55);
    tl.add(() => { L.remove(); R.remove(); reset(cur); activate(next); });
    return tl;
  };
  T.drop = (cur, next) => {
    const tl = gsap.timeline();
    sfx.whistle(1.0);
    const els = visibleEls(cur);
    els.forEach((el, i) => {
      tl.to(el, { y: 1400, rotation: rand(-50, 50), duration: 0.75, ease: 'power2.in' }, 0.25 + i * 0.06);
    });
    tl.to($$('.bg', cur), { y: 300, opacity: 0, duration: 1 }, 0.3);
    [0.95, 1.2, 1.45].forEach((t, i) => tl.add(() => { sfx.boom(0.8 - i * 0.15); fx.explosion(rand(300, 1620), rand(820, 980), 0.8); shake(22, 0.45); }, t));
    tl.add(() => { reset(cur); activate(next); enter(next, 'drop'); }, 1.25);
    return tl;
  };
  T.smoke = (cur, next) => {
    const tl = gsap.timeline();
    sfx.whoosh(1.4); fx.smokeWall();
    tl.to(cur, { opacity: 0, filter: 'blur(14px)', duration: 0.9, ease: 'power2.in' }, 0.1);
    tl.add(() => { reset(cur); activate(next); enter(next, 'zoom', 0.45); });
    return tl;
  };
  T.spin = (cur, next) => {
    under(cur, next);
    const pr = document.createElement('div');
    pr.className = 'prop';
    pr.innerHTML = '<svg viewBox="-300 -300 600 600" width="900" height="900"><use href="#sil-prop"/></svg>';
    layer.appendChild(pr);
    gsap.set(pr, { x: W / 2 - 450, y: H / 2 - 450, scale: 0.2, opacity: 0 });
    const st = { a: 0 };
    sfx.rotor(1.6);
    const tl = gsap.timeline();
    tl.to(pr, { opacity: 1, scale: 1.4, duration: 0.4, ease: 'power2.out' }, 0);
    tl.to(pr, { rotation: 1440, duration: 1.4, ease: 'power1.in' }, 0);
    tl.to(st, {
      a: 360, duration: 1.1, ease: 'power2.inOut',
      onUpdate() { const m = `conic-gradient(from 0deg at 50% 50%, transparent ${st.a}deg, #000 ${st.a + 0.5}deg)`; cur.style.webkitMaskImage = m; cur.style.maskImage = m; },
    }, 0.2);
    tl.to(pr, { scale: 3.5, opacity: 0, duration: 0.4, ease: 'power2.in' }, 1.1);
    tl.add(() => enter(next, 'spin'), 0.7);
    tl.add(() => { pr.remove(); reset(cur); activate(next); });
    return tl;
  };
  T.dive = (cur, next) => {
    const tl = gsap.timeline();
    sfx.dive(1.1);
    tl.to(cur, { scale: 0.15, rotation: -35, y: 700, x: 300, opacity: 0, duration: 0.8, ease: 'power3.in' }, 0);
    tl.add(() => { reset(cur); activate(next); gsap.set(next, { scale: 3.2, opacity: 0, rotation: 12 }); enter(next, 'fade', 0.15); }, 0.7);
    tl.to(next, { scale: 1, opacity: 1, rotation: 0, duration: 0.7, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.72);
    tl.add(() => { fx.explosion(W / 2 + 300, H - 40, 0.7); sfx.boom(0.7); shake(18, 0.5); }, 0.78);
    return tl;
  };
  T.redsplash = (cur, next) => {
    const sp = document.createElement('div');
    sp.className = 'splash';
    sp.innerHTML = '<svg viewBox="-100 -100 200 200" width="2600" height="2600"><path fill="#b3140f" d="M0-80C22-82 30-60 48-62S86-40 74-18 92 22 70 38 60 84 30 76-6 96-28 80-74 74-74 46-96 8-80-12-78-58-50-64-22-78 0-80Z"/></svg>';
    layer.appendChild(sp);
    gsap.set(sp, { x: W / 2 - 1300, y: H / 2 - 1300, scale: 0, rotation: rand(-40, 40) });
    sfx.boom(0.9); sfx.burst(6, 0.06);
    const tl = gsap.timeline();
    tl.to(sp, { scale: 1.1, duration: 0.6, ease: 'expo.out' });
    tl.add(() => { reset(cur); activate(next); });
    tl.to(sp, { scale: 2, opacity: 0, duration: 0.7, ease: 'power2.in' });
    tl.add(() => enter(next, 'zoom'), '<');
    tl.add(() => sp.remove());
    return tl;
  };
  const BOMB = '<svg viewBox="0 0 140 300" width="150" aria-hidden="true"><defs><linearGradient id="nukeg" x1="0" x2="1">' +
    '<stop offset="0" stop-color="#23261b"/><stop offset=".45" stop-color="#6f7352"/><stop offset="1" stop-color="#191b13"/></linearGradient></defs>' +
    '<path d="M30 4 H110 V68 H30 Z M70 4 V68 M30 36 H110" fill="none" stroke="#4a4e38" stroke-width="7"/>' +
    '<path d="M48 64 L56 112 H84 L92 64 Z" fill="#34372a"/>' +
    '<ellipse cx="70" cy="200" rx="64" ry="96" fill="url(#nukeg)"/>' +
    '<path d="M8 196 H132" stroke="rgba(0,0,0,.4)" stroke-width="3"/>' +
    '<ellipse cx="48" cy="168" rx="9" ry="42" fill="rgba(255,255,255,.14)"/>' + trefoil(70, 206, 27) + '</svg>';
  // símbolo de radiactividad (trébol negro sobre amarillo)
  function trefoil(cx, cy, r) {
    const r1 = r * 0.27, r2 = r * 0.86, P = (rr, a) => `${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy - rr * Math.sin(a)).toFixed(2)}`;
    let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f2c200" stroke="#111" stroke-width="2.5"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.17).toFixed(2)}" fill="#111"/>`;
    [30, 150, 270].forEach((c) => {
      const a1 = (c - 30) * Math.PI / 180, a2 = (c + 30) * Math.PI / 180;
      s += `<path d="M${P(r1, a1)} L${P(r2, a1)} A${r2} ${r2} 0 0 0 ${P(r2, a2)} L${P(r1, a2)} A${r1} ${r1} 0 0 1 ${P(r1, a1)} Z" fill="#111"/>`;
    });
    return s;
  }
  // bocanadas de humo con textura (ruido fractal), en varios tonos: del fuego al humo frío
  let puffs = null;
  function makePuffs() {
    const S = 128, TONES = { hot: [255, 236, 178], warm: [244, 156, 72], ember: [176, 86, 40], lit: [206, 184, 162], smoke: [128, 108, 96], dark: [62, 53, 49] };
    const out = {};
    Object.keys(TONES).forEach((k) => { out[k] = []; });
    const OCT = [4, 8, 16, 32], AMP = [0.5, 0.25, 0.15, 0.1];
    for (let v = 0; v < 4; v++) {
      const grids = OCT.map((n) => { const a = new Float32Array((n + 1) * (n + 1)); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; });
      const field = new Float32Array(S * S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        let f = 0;
        for (let o = 0; o < 4; o++) {
          const n = OCT[o], gx = x / S * n, gy = y / S * n, x0 = gx | 0, y0 = gy | 0, w = n + 1, g = grids[o];
          const sx = (gx - x0) * (gx - x0) * (3 - 2 * (gx - x0)), sy = (gy - y0) * (gy - y0) * (3 - 2 * (gy - y0));
          const a = g[y0 * w + x0], b = g[y0 * w + x0 + 1], c = g[(y0 + 1) * w + x0], d = g[(y0 + 1) * w + x0 + 1];
          f += AMP[o] * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
        }
        field[y * S + x] = f;
      }
      for (const k in TONES) {
        const cv = document.createElement('canvas'); cv.width = cv.height = S;
        const g = cv.getContext('2d'), img = g.createImageData(S, S), [r0, g0, b0] = TONES[k];
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const dx = (x - S / 2) / (S / 2), dy = (y - S / 2) / (S / 2), r = Math.sqrt(dx * dx + dy * dy), n = field[y * S + x];
          const edge = Math.max(0, 1 - r);
          const a = Math.max(0, Math.min(1, (Math.pow(edge, 0.85) * (0.3 + 1.05 * n) - 0.16 * (1 - edge)) * 1.3));
          const shade = 0.7 + 0.42 * n - 0.2 * dy; // más claro arriba: luz desde el cielo
          const i = (y * S + x) * 4;
          img.data[i] = Math.min(255, r0 * shade); img.data[i + 1] = Math.min(255, g0 * shade); img.data[i + 2] = Math.min(255, b0 * shade); img.data[i + 3] = a * 255;
        }
        g.putImageData(img, 0, 0);
        out[k].push(cv);
      }
    }
    return out;
  }
  setTimeout(() => { puffs = puffs || makePuffs(); }, 2500);
  // hongo nuclear: simulación de partículas que depende solo del tiempo t (se puede pausar y rebobinar)
  function mushroom(cx, g) {
    const SP = puffs || (puffs = makePuffs()), RES = 0.5;
    const cv = document.createElement('canvas');
    cv.className = 'mushcv'; cv.width = W * RES; cv.height = H * RES;
    const ctx = cv.getContext('2d');
    const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    const capY = (t) => g - 150 - 390 * ease(t / 1.7);
    const capR = (t) => 70 + 240 * ease(t / 1.9);
    const tubeR = (t) => 55 + 100 * ease(t / 1.9);
    const rv = () => (Math.random() * 4) | 0;
    const parts = [];
    for (let i = 0; i < 190; i++) parts.push({ k: 'cap', tb: Math.random() * 0.22, life: 9, th: Math.random() * 6.283, ph: Math.random() * 6.283, w: 0.8 + Math.random() * 0.8, s: 110 + Math.random() * 120, v: rv(), rr: 0.7 + Math.random() * 0.5 });
    for (let i = 0; i < 170; i++) parts.push({ k: 'stem', tb: Math.random() * 2.5, life: 1.7, off: Math.random() * 2 - 1, s: 105 + Math.random() * 90, v: rv(), sp: 380 + Math.random() * 220, wob: Math.random() * 6 });
    for (let i = 0; i < 110; i++) parts.push({ k: 'surge', tb: 0.04 + Math.random() * 0.55, life: 3.2, dir: Math.random() < 0.5 ? -1 : 1, v0: 450 + Math.random() * 1100, s: 100 + Math.random() * 140, v: rv(), lift: 20 + Math.random() * 110 });
    for (let i = 0; i < 70; i++) parts.push({ k: 'fire', tb: Math.random() * 0.18, life: 0.95, a: Math.random() * 6.283, v0: 300 + Math.random() * 650, s: 110 + Math.random() * 130, v: rv() });
    const tone = (temp, shade) => temp > 0.72 ? 'hot' : temp > 0.5 ? 'warm' : temp > 0.3 ? 'ember' : shade;
    function render(t) {
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const cy = capY(t), cr = capR(t), tr = tubeR(t), span = cr + tr, list = [];
      for (const p of parts) {
        const age = t - p.tb;
        if (age < 0 || age > p.life) continue;
        let x, y, z = 0, s = p.s, temp, a, shade = 'smoke';
        if (p.k === 'cap') {
          // anillo que se enrolla: sube por dentro, sale por arriba y baja por fuera
          const ph = p.ph - 1.3 * p.w * age, th = p.th + 0.12 * age, rad = cr + tr * p.rr * Math.cos(ph);
          x = cx + rad * Math.cos(th); z = rad * Math.sin(th);
          const dome = 1 - Math.min(1, Math.pow((x - cx) / span, 2));
          y = cy - tr * p.rr * Math.sin(ph) * 0.8 - 0.2 * tr - tr * 0.45 * dome + z * 0.1;
          s *= 0.45 + 0.65 * ease(t / 1.6);
          temp = Math.max(0, 1 - t / 1.5 - 0.35 * Math.max(0, Math.cos(ph)));
          a = Math.min(1, age / 0.12);
          shade = y < cy - tr * 0.15 ? 'lit' : 'dark';
        } else if (p.k === 'stem') {
          y = g - 40 - p.sp * age;
          const top = cy + tr * 0.55;
          if (y < top) continue;
          x = cx + p.off * (44 + 34 * ease(t / 2) + (g - y) * 0.04) + Math.sin(age * 3 + p.wob) * 10;
          s *= 0.7 + 0.3 * ease(t / 1.5);
          temp = Math.max(0, 0.85 - age * 0.9 - t * 0.25);
          a = Math.min(1, age / 0.2) * Math.min(1, (y - top) / 80);
        } else if (p.k === 'surge') {
          // oleada de polvo que corre por el suelo
          x = cx + p.dir * (60 + p.v0 / 2.2 * (1 - Math.exp(-2.2 * age)));
          y = g - 10 - p.lift * (1 - Math.exp(-1.5 * age));
          s *= 0.6 + 0.8 * Math.min(1, age / 1.5);
          temp = Math.max(0, 0.45 - age * 0.6);
          a = Math.min(1, age / 0.15) * Math.max(0, 1 - age / p.life) * 0.9;
          shade = 'smoke';
        } else {
          const d = p.v0 / 3 * (1 - Math.exp(-3 * age));
          x = cx + Math.cos(p.a) * d; y = g - 60 + Math.sin(p.a) * d * 0.7 - 140 * age;
          s *= 0.6 + age; temp = 1 - age * 0.9; a = Math.max(0, 1 - age / p.life);
        }
        list.push({ x, y, z, s, a, img: SP[tone(temp, shade)][p.v] });
      }
      list.sort((u, v) => u.z - v.z);
      for (const d of list) { ctx.globalAlpha = d.a * 0.85; ctx.drawImage(d.img, d.x - d.s / 2, d.y - d.s / 2, d.s, d.s); }
      // fuego dentro de la nube
      if (t < 2.3) {
        const k = 1 - t / 2.3, gr = ctx.createRadialGradient(cx, cy + tr * 0.3, 0, cx, cy + tr * 0.3, span);
        gr.addColorStop(0, `rgba(255,190,90,${0.5 * k})`); gr.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
      // onda expansiva: anillo en el suelo y cúpula de aire comprimido
      if (t < 1.3) {
        const k = t / 1.3, rx = 60 + 1650 * ease(k);
        ctx.globalAlpha = (1 - k) * 0.85; ctx.strokeStyle = '#fff1d6'; ctx.lineWidth = 12 * (1 - k) + 2;
        ctx.beginPath(); ctx.ellipse(cx, g + 4, rx, rx * 0.075, 0, 0, Math.PI * 2); ctx.stroke();
      }
      if (t < 0.85) {
        const k = t / 0.85;
        ctx.globalAlpha = (1 - k) * 0.55; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 30 * (1 - k) + 2;
        ctx.beginPath(); ctx.arc(cx, g, 40 + 1150 * ease(k), Math.PI, 2 * Math.PI); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    return { el: cv, render };
  }
  // la bomba cae, la cámara la sigue y estalla en un hongo
  T.nuke = (cur, next) => {
    hook(cur, 'leave'); // corta antes los sonidos largos de la diapositiva (p. ej. el avión de Sikorski)
    const G = 860, T0 = 2.05, tl = gsap.timeline();
    const sky = document.createElement('div'), ground = document.createElement('div'), lines = document.createElement('div'), bomb = document.createElement('div');
    sky.className = 'nuke-sky'; ground.className = 'nuke-ground'; lines.className = 'nuke-lines'; bomb.className = 'nuke-bomb';
    let ls = '';
    for (let i = 0; i < 34; i++) { const x = Math.round(rand(40, 1880)), y = Math.round(rand(0, 1080)), l = Math.round(rand(90, 300)); ls += `M${x} ${y}v${l}M${x} ${y + 1080}v${l}`; }
    lines.innerHTML = `<svg width="1920" height="2160" viewBox="0 0 1920 2160"><path d="${ls}" stroke="rgba(235,225,205,.35)" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    bomb.innerHTML = BOMB;
    const mush = mushroom(W / 2, G), m = mush.el, sim = { t: 0 };
    [sky, lines, ground, m, bomb].forEach((e) => layer.appendChild(e));
    sky.style.clipPath = `inset(${H}px 0 0 0)`;
    gsap.set(lines, { opacity: 0 }); gsap.set(ground, { y: H }); gsap.set(m, { autoAlpha: 0 });
    gsap.set(bomb, { x: W / 2 - 75, y: -360 });
    sfx.falling(T0);
    let vy = -40;
    const trail = () => fx.streak(gsap.getProperty(bomb, 'x') + 75, gsap.getProperty(bomb, 'y') + 8, vy);
    gsap.ticker.add(trail);
    // 1 · cae y todo sale despedido
    tl.to(bomb, { y: 230, duration: 0.75, ease: 'power1.in' }, 0);
    visibleEls(cur).forEach((el) => {
      const p = center(el), dir = p.x < W / 2 ? -1 : 1;
      tl.to(el, { x: dir * rand(1100, 1600), y: rand(-420, -160), rotation: dir * rand(20, 70), opacity: 0, filter: 'blur(6px)', duration: 0.55, ease: 'power2.in' },
        0.08 + 0.55 * Math.min(1, Math.max(0, p.y / H)));
    });
    // 2 · la cámara la sigue: el cielo sube y la bomba deja rastro
    tl.to(cur, { y: -H, duration: 0.55, ease: 'power2.in', onUpdate() { sky.style.clipPath = `inset(${Math.max(0, H + gsap.getProperty(cur, 'y'))}px 0 0 0)`; } }, 0.6);
    tl.add(() => { vy = -950; shake(5, 1); }, 0.75);
    tl.to(lines, { opacity: 1, duration: 0.2 }, 0.75);
    tl.fromTo(lines, { y: 0 }, { y: -H, duration: 0.32, ease: 'none', repeat: 3 }, 0.75);
    tl.to(bomb, { y: 260, x: '+=8', rotation: 2, duration: 0.25, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.75);
    [0.8, 1.05, 1.3, 1.55].forEach((t) => tl.add(() => fx.rush(10), t));
    // 3 · aparece el suelo y la bomba llega
    tl.add(() => { vy = -350; }, T0 - 0.32);
    tl.to(lines, { opacity: 0, duration: 0.2 }, T0 - 0.32);
    tl.to(ground, { y: G - 20, duration: 0.32, ease: 'power2.out' }, T0 - 0.32);
    tl.to(bomb, { y: G - 317, x: W / 2 - 75, rotation: 0, duration: 0.32, ease: 'power2.in' }, T0 - 0.32);
    // 4 · explosión y hongo
    tl.add(() => {
      gsap.ticker.remove(trail); bomb.remove();
      sfx.boom(1); sfx.boom(0.85, 0.35); sfx.crackle(1.8, 110);
      flash('#fff4dc', 1, 1.3); shake(44, 1.2);
      fx.embersAt(W / 2, G - 20, 60);
    }, T0);
    tl.set(m, { autoAlpha: 1, filter: 'brightness(2.2) saturate(1.3)' }, T0);
    tl.to(sim, { t: 2.6, duration: 2.6, ease: 'none', onUpdate: () => mush.render(sim.t) }, T0);
    tl.to(m, { filter: 'brightness(1) saturate(1)', duration: 1.1, ease: 'power1.out' }, T0);
    // 5 · el humo se disipa y aparece la diapositiva siguiente
    tl.add(() => { reset(cur); activate(next); enter(next, 'zoom', 0.2); }, T0 + 1.7);
    tl.to([sky, ground], { opacity: 0, duration: 0.8 }, T0 + 1.7);
    tl.to(m, { opacity: 0, filter: 'blur(12px)', duration: 0.9, overwrite: 'auto' }, T0 + 1.7);
    tl.add(() => [sky, ground, lines, m].forEach((e) => e.remove()));
    return tl;
  };

  /* ---------- ganchos de cada diapositiva ---------- */
  const HOOKS = {};
  function hook(slide, ev, arg) { const h = HOOKS[slide.id]; if (h && h[ev]) h[ev](slide, arg); }
  window.DeckHooks = HOOKS;
  window.Deck = { fx, sfx, flash, shake, rand, $, $$ };

  /* ---------- navegación ---------- */
  function go(n, opts = {}) {
    if (busy || n === idx || n < 0 || n >= slides.length) return;
    const cur = slides[idx], next = slides[n];
    const back = n < idx && !opts.jump;
    busy = true;
    prepare(next);
    const name = back ? 'back' : (opts.jump ? 'smoke' : (next.dataset.tr || 'fade'));
    idx = n;
    const token = ++goToken;
    const done = () => { if (token === goToken) busy = false; };
    const tl = (T[name] || T.fade)(cur, next);
    tl.eventCallback('onComplete', done);
    setTimeout(done, 6000); // por si una animación no termina
  }
  let goToken = 0;
  function nextStep() {
    const s = slides[idx], st = curStep(s);
    const pend = $$('[data-step]', s).filter((e) => +e.dataset.step === st + 1);
    if (pend.length) {
      steps.set(s, st + 1);
      pend.forEach((e, i) => {
        e.classList.remove('pending');
        if (e.classList.contains('a')) {
          const vars = Object.assign({}, FROM[e.dataset.from || 'bottom']);
          gsap.from(e, Object.assign(vars, { duration: 0.75, delay: i * 0.08, ease: 'power3.out', clearProps: 'transform,opacity,filter' }));
        }
      });
      $$(`[data-hide-step="${st + 1}"]`, s).forEach((e) => gsap.to(e, { opacity: 0, x: -80, duration: 0.45, ease: 'power2.in' }));
      hook(s, 'step', st + 1);
      return;
    }
    go(idx + 1);
  }
  function prev() { go(idx - 1); }
  function jump(n) { go(n, { jump: true }); }
  window.Deck.jump = (id) => { const n = slides.findIndex((s) => s.id === id); if (n >= 0) jump(n); };

  addEventListener('keydown', (e) => {
    if (!started) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); } return; }
    const k = e.key;
    if (['ArrowRight', 'PageDown', ' ', 'Enter', 'ArrowDown'].includes(k)) { e.preventDefault(); if (!busy) nextStep(); }
    else if (['ArrowLeft', 'PageUp', 'ArrowUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') jump(0);
    else if (k === 'End') jump(slides.length - 1);
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === 's' || k === 'S') { const on = sfx.toggle(); $('#snd').textContent = on ? 'SONIDO: SÍ (S)' : 'SONIDO: NO (S)'; }
  });
  stage.addEventListener('click', (e) => {
    if (!started) return;
    const g = e.target.closest('[data-goto]');
    if (g) { window.Deck.jump(g.dataset.goto); return; }
    if (e.target.closest('a, button, .noclick')) return;
    if (!busy) nextStep();
  });
  stage.addEventListener('contextmenu', (e) => { if (started) { e.preventDefault(); prev(); } });
  let tx = null;
  addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  addEventListener('touchend', (e) => {
    if (tx === null || !started) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (dx < -50) nextStep(); else if (dx > 50) prev();
  });

  /* ---------- pantalla completa ---------- */
  function toggleFull() {
    const d = document;
    if (!d.fullscreenElement && !d.webkitFullscreenElement) {
      const el = d.documentElement;
      (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el);
    } else (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  }
  function syncFullHint() { $('#fullhint').classList.toggle('hide', !!(document.fullscreenElement || document.webkitFullscreenElement)); }
  document.addEventListener('fullscreenchange', syncFullHint);
  document.addEventListener('webkitfullscreenchange', syncFullHint);

  /* ---------- HUD que se oculta solo ---------- */
  let hudTimer = null;
  addEventListener('mousemove', () => {
    document.body.classList.add('mouse');
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => document.body.classList.remove('mouse'), 2200);
  });

  /* ---------- arranque ---------- */
  slides.forEach((s) => { if (s !== slides[0]) s.classList.remove('active'); });
  const startN = Math.max(0, Math.min(slides.length - 1, (parseInt(location.hash.slice(1), 10) || 1) - 1));
  function start() {
    if (started) return;
    started = true;
    sfx.init();
    const el = document.documentElement;
    try { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (r && r.catch) r.catch(() => {}); } catch (_) { /* sin pantalla completa */ }
    const st = $('#start');
    sfx.engine(1.8, 1);
    gsap.to(st.querySelector('.start-inner'), { y: -700, rotation: -6, opacity: 0, duration: 0.9, ease: 'power3.in' });
    gsap.to(st, { opacity: 0, duration: 0.6, delay: 0.6, onComplete: () => st.remove() });
    idx = startN;
    prepare(slides[idx]);
    activate(slides[idx]);
    setTimeout(() => { enter(slides[idx], 'mixed'); if (idx === 0) { sfx.boom(0.8); fx.explosion(W * 0.72, H * 0.3, 0.8); } }, 650);
    syncFullHint();
  }
  $('#start-btn').addEventListener('click', (e) => { e.stopPropagation(); start(); });
  activate(slides[startN]);
  gsap.set(visibleEls(slides[startN]), { opacity: 0 });
  // ?auto=1 arranca sin clic y ?full=1 muestra todos los pasos (solo para revisar capturas)
  const q = new URLSearchParams(location.search);
  if (q.has('auto')) {
    gsap.ticker.lagSmoothing(0);
    start();
    $('#start') && $('#start').remove();
    if (q.has('full')) setTimeout(() => {
      const s = slides[idx];
      for (let n = 1; $$(`[data-step="${n}"]`, s).length; n++) {
        steps.set(s, n);
        $$(`[data-step="${n}"]`, s).forEach((e) => e.classList.remove('pending'));
        $$(`[data-hide-step="${n}"]`, s).forEach((e) => { e.style.visibility = 'hidden'; });
        hook(s, 'step', n);
      }
    }, 1200);
  }
  window.Deck.isBusy = () => busy;
})();
