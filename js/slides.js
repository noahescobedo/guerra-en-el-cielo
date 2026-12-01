/* Animaciones propias de cada diapositiva (ganchos enter / step / leave). */
(() => {
  'use strict';
  const H = window.DeckHooks, D = window.Deck, fx = D.fx, sfx = D.sfx, rand = D.rand;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  // Norma de la RAE: sin separador en 4 cifras; espacio fino a partir de 5.
  const fmt = (n) => { const s = String(Math.round(n)); return s.length > 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : s; };

  function counters(slide, instant) {
    $$('.count', slide).forEach((el) => {
      const to = +el.dataset.to;
      if (instant) { el.textContent = fmt(to); return; }
      const o = { v: 0 };
      el.textContent = '0';
      gsap.to(o, { v: to, duration: 1.8, delay: 0.5, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(o.v); } });
    });
  }
  function bars(box, instant) {
    $$('.barrow', box).forEach((r, i) => {
      const f = $('.fill', r), w = (100 * +r.dataset.v / +r.dataset.max) + '%';
      if (instant) { f.style.width = w; return; }
      gsap.fromTo(f, { width: '0%' }, { width: w, duration: 1.2, delay: 0.5 + i * 0.12, ease: 'power3.out' });
    });
  }

  /* ---------- mapas ---------- */
  const NAMES = { paris: 'París', londres: 'Londres', berlin: 'Berlín', petrogrado: 'Petrogrado', moscu: 'Moscú', kiev: 'Kiev',
    murmansk: 'Múrmansk', arcangel: 'Arcángel', brest: 'Brest-Litovsk', lipetsk: 'Lípetsk', nordholz: 'Nordholz', gante: 'Gante',
    inglaterra: 'Inglaterra', nuevayork: 'Nueva York', lehavre: 'El Havre', viena: 'Viena', roma: 'Roma', jablonna: 'Jabłonna' };
  function buildMap(el) {
    const m = window.MAPS && window.MAPS[el.dataset.map];
    if (!m) return;
    const cities = (el.dataset.cities || '').split(',').filter(Boolean);
    const routes = (el.dataset.routes || '').split(',').filter(Boolean);
    const left = (el.dataset.left || '').split(',');
    const CW = +el.dataset.w || 1920, CH = +el.dataset.h || 1080;
    let vb = `0 0 ${m.w} ${m.h}`, k = 1;
    if (el.dataset.focus) {
      const pts = el.dataset.focus.split(',').map((c) => m.pts[c]);
      const [rx, ry, rw, rh] = (el.dataset.region || `0,0,${CW},${CH}`).split(',').map(Number);
      const pad = 90;
      const x0 = Math.min(...pts.map((p) => p[0])) - pad, x1 = Math.max(...pts.map((p) => p[0])) + pad;
      const y0 = Math.min(...pts.map((p) => p[1])) - pad, y1 = Math.max(...pts.map((p) => p[1])) + pad;
      const s = Math.min(rw / (x1 - x0), rh / (y1 - y0));
      const X0 = rx + (rw - (x1 - x0) * s) / 2, Y0 = ry + (rh - (y1 - y0) * s) / 2;
      vb = `${x0 - X0 / s} ${y0 - Y0 / s} ${CW / s} ${CH / s}`;
      k = 1 / s;
    }
    const fs = 30 * k, r = 9 * k;
    let h = `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice" style="--k:${k}"><rect class="sea" x="-4000" y="-4000" width="10000" height="10000"/>`;
    h += `<path class="grat" d="${m.grat}" style="stroke-width:${k}"/><path class="land" d="${m.land}" style="stroke-width:${1.4 * k}"/>`;
    routes.forEach((rt) => {
      h += `<path class="route" d="${m.routes[rt]}" style="stroke-width:${4 * k};stroke-dasharray:${14 * k} ${10 * k};opacity:.35"/>`;
      h += `<path class="route live" data-route="${rt}" d="${m.routes[rt]}" style="stroke-width:${5 * k};stroke-dasharray:0 100000"/>`;
    });
    cities.forEach((c) => {
      const p = m.pts[c];
      if (!p) return;
      const L = left.includes(c);
      h += `<g class="city"><circle cx="${p[0]}" cy="${p[1]}" r="${r}" style="stroke-width:${2 * k}"/><circle class="pulse" cx="${p[0]}" cy="${p[1]}" r="${r}" style="stroke-width:${3 * k}"/>` +
        `<text x="${p[0] + (L ? -16 : 16) * k}" y="${p[1] + 10 * k}" text-anchor="${L ? 'end' : 'start'}" style="font-size:${fs}px;stroke-width:${6 * k}px">${NAMES[c] || c}</text></g>`;
    });
    h += `<circle class="runner" r="${12 * k}" cx="-999" cy="-999" fill="#ffe08a" style="filter:drop-shadow(0 0 ${10 * k}px #ffb84a)"/>`;
    h += '</svg>';
    el.innerHTML = h;
    el._k = k;
  }
  function drawRoutes(el, dur = 2.4, runner = false) {
    const live = $$('.route.live', el);
    live.forEach((p, i) => {
      const L = p.getTotalLength();
      p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
      gsap.to(p, { strokeDashoffset: 0, duration: dur, delay: 0.6 + i * 0.5, ease: 'power1.inOut' });
      if (runner && i === 0) {
        const dot = $('.runner', el), o = { t: 0 };
        gsap.to(o, { t: 1, duration: dur, delay: 0.6, ease: 'power1.inOut', onUpdate: () => { const q = p.getPointAtLength(o.t * L); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y); } });
      }
    });
  }
  function routesDone(el) { $$('.route.live', el).forEach((p) => { p.style.strokeDasharray = 'none'; p.style.strokeDashoffset = 0; }); }

  /* ---------- portada: combate aéreo ---------- */
  let dogTick = null;
  H['s-cover'] = {
    enter(slide) {
      const box = $('#dogs', slide);
      box.innerHTML = '';
      const planes = [0, 1, 2].map((i) => {
        const d = document.createElement('div');
        d.className = 'dog';
        d.style.width = [270, 220, 190][i] + 'px';
        d.innerHTML = '<svg viewBox="0 0 200 160"><use href="#sil-top" fill="#0b0a08"/></svg>';
        box.appendChild(d);
        return d;
      });
      const t0 = performance.now() / 1000;
      const pos = (i, t) => {
        const w = 0.32, P = [0, 2.1, 4.2][i];
        return [960 + 760 * Math.sin(w * t + P), 330 + 210 * Math.sin(2 * w * t + P * 1.3)];
      };
      let lastShot = 0;
      dogTick = () => {
        const t = performance.now() / 1000 - t0;
        planes.forEach((d, i) => {
          const tt = i === 1 ? t - 1.0 : t; // el segundo persigue al primero
          const [x, y] = i === 1 ? pos(0, tt) : pos(i, tt);
          const [x2, y2] = i === 1 ? pos(0, tt + 0.05) : pos(i, tt + 0.05);
          const ang = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI + 90;
          const sz = parseFloat(d.style.width);
          gsap.set(d, { x: x - sz / 2, y: y - sz * 0.4, rotation: ang });
        });
        if (t - lastShot > 1.6) {
          lastShot = t;
          const [cx, cy] = pos(0, t - 1.0), [tx, ty] = pos(0, t);
          fx.tracers(cx, cy, Math.atan2(ty - cy, tx - cx), 6);
        }
      };
      gsap.ticker.add(dogTick);
    },
    leave() { if (dogTick) gsap.ticker.remove(dogTick); dogTick = null; },
  };

  /* ---------- cifras ---------- */
  H['s-numbers'] = {
    enter(slide, back) { bars($('#bars14', slide), back); if (back) bars($('#bars18', slide), true); },
    step(slide, n) { if (n === 1) { bars($('#bars18', slide)); sfx.boom(0.6); D.shake(10, 0.3); } },
  };

  /* ---------- reconocimiento: disparo de cámara ---------- */
  H['s-recon'] = { enter(slide, back) { if (!back) setTimeout(() => { if (slide.classList.contains('active')) { D.flash('#fff', 0.45, 0.3); sfx.type(); setTimeout(() => sfx.type(), 90); } }, 1500); } };

  /* ---------- representación: hélice, placas y sincronizador ---------- */
  let syncRAF = null, syncMode = 0;
  const CAPS = ['Sin protección: las balas destrozan la hélice', 'Placas de acero (Garros): la bala rebota… a veces hacia el piloto', 'Sincronizador (Fokker, 1915): solo dispara cuando la pala no está delante'];
  function syncStart(slide) {
    const cv = $('#synccv', slide), ctx = cv.getContext('2d');
    const C = 330, R = 230, GX = C, GY = C - 150;
    let a = 0, last = performance.now(), fireAcc = 0, cracks = 0;
    const bullets = [], sparks = [];
    function bladeAt(angle) { // ¿alguna pala tapa el cañón? (cañón arriba = -90°)
      for (const off of [0, Math.PI]) {
        let d = ((angle + off) - (-Math.PI / 2)) % (Math.PI * 2);
        if (d < -Math.PI) d += Math.PI * 2; if (d > Math.PI) d -= Math.PI * 2;
        if (Math.abs(d) < 0.26) return true;
      }
      return false;
    }
    function frame(t) {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      a += dt * Math.PI * 2 * 0.55;
      fireAcc += dt * 9;
      while (fireAcc >= 1) {
        fireAcc -= 1;
        const blocked = bladeAt(a);
        if (syncMode === 2 && blocked) continue; // el sincronizador retiene el disparo
        if (blocked) {
          for (let i = 0; i < 10; i++) { const s = rand(-Math.PI, Math.PI), v = rand(80, 260); sparks.push({ x: GX, y: GY, vx: Math.cos(s) * v, vy: Math.sin(s) * v - (syncMode === 1 ? 60 : 0), life: 0.4 }); }
          if (syncMode === 0) cracks = Math.min(cracks + 1, 14);
        } else bullets.push({ r: 4, life: 0.5 });
      }
      ctx.clearRect(0, 0, 660, 660);
      ctx.fillStyle = '#0d1013'; ctx.fillRect(0, 0, 660, 660);
      ctx.strokeStyle = 'rgba(208,166,75,.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(C, C, R, 0, Math.PI * 2); ctx.stroke();
      ctx.save(); ctx.translate(C, C); ctx.rotate(a);
      for (const off of [0, Math.PI]) {
        ctx.save(); ctx.rotate(off);
        const g = ctx.createLinearGradient(-26, 0, 26, 0);
        g.addColorStop(0, '#5a3a1a'); g.addColorStop(0.5, '#a8743c'); g.addColorStop(1, '#5a3a1a');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(-18, -20); ctx.bezierCurveTo(-34, -120, -28, -200, -10, -R); ctx.lineTo(10, -R); ctx.bezierCurveTo(28, -200, 34, -120, 18, -20); ctx.closePath(); ctx.fill();
        if (syncMode === 1) { ctx.fillStyle = '#9aa3a8'; ctx.fillRect(-22, -165, 44, 34); }
        if (syncMode === 0 && cracks) { ctx.strokeStyle = '#140b04'; ctx.lineWidth = 3; for (let i = 0; i < cracks; i++) { ctx.beginPath(); ctx.moveTo(rand(-14, 14), -150 + rand(-14, 14)); ctx.lineTo(rand(-20, 20), -150 + rand(-26, 26)); ctx.stroke(); } }
        ctx.restore();
      }
      ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#111'; ctx.strokeStyle = '#d0a64b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(GX, GY, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.life -= dt; b.r += dt * 60;
        if (b.life <= 0) { bullets.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(255,224,140,${b.life * 2})`; ctx.beginPath(); ctx.arc(GX, GY, b.r, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(255,200,120,${s.life * 2.5})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(232,217,168,.8)'; ctx.font = '600 22px Oswald, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(['¡IMPACTO EN LA HÉLICE!', 'REBOTE EN LA PLACA', 'DISPARO SINCRONIZADO'][syncMode], C, 60);
      syncRAF = requestAnimationFrame(frame);
    }
    syncRAF = requestAnimationFrame(frame);
  }
  function setSync(slide, m) { syncMode = m; $('#synccap', slide).textContent = CAPS[m]; }
  H['s-combat'] = {
    enter(slide, back) { setSync(slide, back ? 2 : 0); if (!syncRAF) syncStart(slide); },
    step(slide, n) { setSync(slide, Math.min(n, 2)); if (n <= 2) sfx.burst(5, 0.08); },
    leave() { if (syncRAF) cancelAnimationFrame(syncRAF); syncRAF = null; },
  };
  // la diapositiva de combate tiene dos pasos que cambian la animación
  const combat = $('#s-combat');
  ['1', '2'].forEach((n) => { const m = document.createElement('i'); m.dataset.step = n; m.style.display = 'none'; combat.appendChild(m); });

  /* ---------- bombardeos ---------- */
  H['s-bomb'] = {
    enter(slide, back) { const m = $('#map-bomb', slide); if (back) routesDone(m); else { drawRoutes(m, 2.6); sfx.siren(2.6); } },
  };

  /* ---------- marcador de ases ---------- */
  H['s-aces'] = {
    enter(slide, back) {
      $$('.ace-row', slide).forEach((row, r) => {
        const n = +row.dataset.n, marks = $('.marks', row);
        marks.innerHTML = '<i></i>'.repeat(n);
        const sc = $('.score', row);
        if (back) { sc.textContent = n; return; }
        gsap.from($$('i', marks), { scaleY: 0, duration: 0.25, stagger: 0.012, delay: 0.6 + r * 0.15, ease: 'back.out(3)' });
        const o = { v: 0 };
        gsap.to(o, { v: n, duration: 1.1, delay: 0.6 + r * 0.15, ease: 'power1.out', onUpdate: () => { sc.textContent = Math.round(o.v); } });
      });
      if (!back) setTimeout(() => sfx.burst(8, 0.06), 600);
    },
  };

  /* ---------- contadores sencillos ---------- */
  ['s-baron', 's-usa'].forEach((id) => { H[id] = { enter(slide, back) { counters(slide, back); } }; });
  H['s-conclusion'] = { enter(slide, back) { counters(slide, back); } };

  /* ---------- la Orden n.º 1 a máquina ---------- */
  let typeTimer = null;
  H['s-revolution'] = {
    enter(slide, back) {
      const el = $('#typed', slide), txt = el.dataset.text;
      clearInterval(typeTimer);
      if (back) { el.textContent = txt; return; }
      let i = 0;
      el.innerHTML = '<span class="caret"></span>';
      setTimeout(() => {
        typeTimer = setInterval(() => {
          i++;
          el.textContent = txt.slice(0, i);
          el.insertAdjacentHTML('beforeend', '<span class="caret"></span>');
          if (txt[i - 1] !== ' ' && i % 2) sfx.type();
          if (i >= txt.length) clearInterval(typeTimer);
        }, 34);
      }, 900);
    },
    leave() { clearInterval(typeTimer); },
  };

  /* ---------- Sikorski: la huida ---------- */
  let droneStop = null;
  H['s-sikorsky'] = {
    // el zumbido dura lo mismo que la ruta (empieza a los 0,6 s y tarda 6 s en llegar a Nueva York)
    enter(slide, back) { const m = $('#map-atl', slide); if (back) routesDone(m); else { drawRoutes(m, 6, true); droneStop = sfx.drone(6, 0.6); } },
    leave() { if (droneStop) droneStop(); droneStop = null; },
  };

  /* ---------- final: aviones al atardecer ---------- */
  let endTl = null;
  H['s-end'] = {
    enter(slide) {
      const box = $('#sunset-planes', slide);
      box.innerHTML = '';
      endTl = gsap.timeline({ repeat: -1 });
      [[0, 420, 260], [0.6, 520, 200], [1.1, 470, 160]].forEach(([d, y, w]) => {
        const p = document.createElement('div');
        p.className = 'flyer';
        p.innerHTML = `<svg viewBox="0 0 400 170" width="${w}" style="transform:scaleX(-1)"><use href="#sil-biplane"/></svg>`;
        box.appendChild(p);
        endTl.fromTo(p, { x: -400, y: y + 140 }, { x: 2100, y: y - 80, duration: 16, ease: 'none' }, d);
      });
    },
    leave() { if (endTl) endTl.kill(); endTl = null; },
  };

  /* ---------- créditos ---------- */
  const SOURCES = [
    ['Museos e instituciones', [
      'Imperial War Museums: «Celebrity air aces of the First World War».',
      'RAF Museum: cronología de la aviación británica (1914-1918) y «The Fall of the Red Baron».',
      'Smithsonian National Air and Space Museum: fichas del Sopwith F.1 Camel y del DH-4; «World War I: Laboratory of the Air».',
      'National Museum of the U.S. Air Force: fichas de E. Rickenbacker y del DH-4.',
      'Australian War Memorial: «Baron von Richthofen: The Red Baron».',
      'Historic England: «The First Blitz» (bombardeos de zepelines).',
      'Bundesarchiv: «Lipezk: die geheime Fliegerschule der Reichswehr».',
    ]],
    ['Enciclopedias y artículos', [
      '1914-1918-online. International Encyclopedia of the First World War: «Reconnaissance and Observation», «London, Bombing of», «Formation of the Royal Air Force», «Richthofen, Manfred von», «Baracca, Francesco».',
      'Encyclopaedia Britannica: «Aviation in World War I» e «Ilya Muromets».',
      'Air & Space Forces Magazine: «The Influence of Airpower on the Marne» y «The Dawn of American Airpower at St. Mihiel».',
      'Western Front Association: «The Gotha Air Raid on London, 13 June 1917» y «Alexander Kazakov».',
      'ASME: «Igor Sikorsky: Aviation Pioneer». Air & Space (Smithsonian): «Sikorsky’s Piano Man».',
      'Tratado de Versalles, parte V, art. 198 (Avalon Project, Universidad de Yale).',
      'B. Holman, airminded.org: aviones militares en 1914. Ferrari: origen del caballo rampante.',
      'Wikipedia (inglés y español), solo para contrastar fechas y cifras.',
    ]],
  ];
  function buildCredits() {
    const box = $('#credits');
    if (!box) return;
    let h = '';
    SOURCES.forEach(([t, list]) => { h += `<div><h4>${t}</h4>` + list.map((x) => `<p>${x}</p>`).join('') + '</div>'; });
    h += '<div class="imgs noclick"><h4>Imágenes</h4><p style="font-size:20px;margin-bottom:12px">Fotografías de Wikimedia Commons (dominio público, CC0, CC BY o CC BY-SA, según el archivo). Mapas: Natural Earth (dominio público). Siluetas, efectos y sonidos: creados para esta presentación.</p>';
    const seen = new Set(), used = new Set($$('img[src], [style*="img/"]').map((e) => ((e.getAttribute('src') || e.getAttribute('style')).match(/img\/([\w-]+)\.jpg/) || [])[1]));
    const clean = (s) => s.replace(/(Unknown author)+/gi, 'autor desconocido').replace(/Public domain/gi, 'dominio público');
    (window.CREDITS || []).forEach((c) => {
      if (seen.has(c.title) || !used.has(c.key)) return; seen.add(c.title);
      h += `<p>${clean(c.title)}${c.artist ? ' · ' + clean(c.artist) : ''} · ${clean(c.lic)}</p>`;
    });
    box.innerHTML = h + '</div>';
  }

  $$('.map[data-map]').forEach(buildMap);
  buildCredits();
})();
