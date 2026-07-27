/* ══════════════════════════════════════════════════════════════
   ECHO · atmosphere
   Two canvases. The aurora renders at ~1/7 scale and is blown up
   with a CSS blur — smoother than any gradient and nearly free.
   The motes render sharp, on top.
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  /* ---------- colour helpers ---------- */
  function hexToRGB(hex) {
    hex = String(hex).trim().replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var n = parseInt(hex, 16);
    if (!isFinite(n)) return [160, 140, 250];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }
  function mixTo(from, to, t) {
    return [E.lerp(from[0], to[0], t), E.lerp(from[1], to[1], t), E.lerp(from[2], to[2], t)];
  }

  function readMood() {
    var cs = getComputedStyle(document.documentElement);
    return [
      hexToRGB(cs.getPropertyValue('--m1')),
      hexToRGB(cs.getPropertyValue('--m2')),
      hexToRGB(cs.getPropertyValue('--m3'))
    ];
  }

  /* ---------- blobs ---------- */
  var BLOBS = [
    { x: 0.20, y: 0.24, r: 0.62, sx: 0.055, sy: 0.041, px: 0.9,  py: 0.6,  c: 0, a: 0.55 },
    { x: 0.78, y: 0.32, r: 0.55, sx: 0.043, sy: 0.062, px: 1.3,  py: 0.8,  c: 1, a: 0.50 },
    { x: 0.52, y: 0.80, r: 0.70, sx: 0.031, sy: 0.037, px: 0.6,  py: 1.1,  c: 2, a: 0.34 },
    { x: 0.10, y: 0.86, r: 0.44, sx: 0.067, sy: 0.029, px: 1.6,  py: 0.5,  c: 1, a: 0.30 },
    { x: 0.88, y: 0.88, r: 0.48, sx: 0.038, sy: 0.053, px: 1.1,  py: 1.4,  c: 0, a: 0.28 }
  ];

  var Atmos = {
    intensity: 1,
    _spike: 0
  };

  var aurora = { el: null, ctx: null, w: 0, h: 0 };
  var motes  = { el: null, ctx: null, w: 0, h: 0, dpr: 1, list: [] };

  var cur = readMood(), target = cur.map(function (c) { return c.slice(); });
  var tween = 1;
  var pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  var t0 = performance.now();
  var running = false;
  var rafId = 0;

  /* ---------- sizing ---------- */
  function sizeAurora() {
    var r = aurora.el.getBoundingClientRect();
    aurora.w = Math.max(48, Math.round(r.width / 7));
    aurora.h = Math.max(48, Math.round(r.height / 7));
    aurora.el.width = aurora.w;
    aurora.el.height = aurora.h;
  }

  function sizeMotes() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = motes.el.clientWidth, h = motes.el.clientHeight;
    motes.dpr = dpr;
    motes.w = w; motes.h = h;
    motes.el.width = Math.round(w * dpr);
    motes.el.height = Math.round(h * dpr);
    motes.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedMotes();
  }

  function seedMotes() {
    var area = motes.w * motes.h;
    var n = E.clamp(Math.round(area / 17000), 24, 96);
    var list = [];
    for (var i = 0; i < n; i++) {
      var big = Math.random() < 0.12;
      list.push({
        x: Math.random(),
        y: Math.random(),
        r: big ? 1.6 + Math.random() * 2.6 : 0.5 + Math.random() * 1.1,
        soft: big,
        vy: -(0.004 + Math.random() * 0.016),
        vx: (Math.random() - 0.5) * 0.006,
        a: 0.18 + Math.random() * 0.55,
        tw: Math.random() * Math.PI * 2,
        tws: 0.4 + Math.random() * 1.4,
        depth: 0.3 + Math.random() * 0.9,
        hue: Math.random() < 0.35 ? 1 : 0
      });
    }
    motes.list = list;
  }

  /* ---------- painting ---------- */
  function paintAurora(time) {
    var ctx = aurora.ctx, w = aurora.w, h = aurora.h;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    var boost = Atmos.intensity + Atmos._spike;
    var px = (pointer.x - 0.5), py = (pointer.y - 0.5);

    for (var i = 0; i < BLOBS.length; i++) {
      var b = BLOBS[i];
      var cx = (b.x + Math.sin(time * b.sx + i * 1.7) * 0.11 + px * 0.05 * b.px) * w;
      var cy = (b.y + Math.cos(time * b.sy + i * 2.3) * 0.10 + py * 0.05 * b.py) * h;
      var rad = b.r * Math.max(w, h) * (0.72 + Math.sin(time * 0.037 + i) * 0.12);
      var col = cur[b.c];
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0.00, rgba(col, Math.min(1, b.a * boost)));
      g.addColorStop(0.42, rgba(col, b.a * 0.34 * boost));
      g.addColorStop(1.00, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function paintMotes(time, dt) {
    var ctx = motes.ctx, w = motes.w, h = motes.h;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    var px = (pointer.x - 0.5), py = (pointer.y - 0.5);

    for (var i = 0; i < motes.list.length; i++) {
      var m = motes.list[i];
      m.y += m.vy * dt * 0.06;
      m.x += m.vx * dt * 0.06;
      if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
      if (m.x < -0.05) m.x = 1.05;
      if (m.x > 1.05) m.x = -0.05;

      var tw = 0.55 + 0.45 * Math.sin(time * m.tws + m.tw);
      var a = m.a * tw * Atmos.intensity;
      var x = m.x * w - px * 26 * m.depth;
      var y = m.y * h - py * 20 * m.depth;
      var col = m.hue ? cur[2] : [255, 255, 255];

      if (m.soft) {
        var g = ctx.createRadialGradient(x, y, 0, x, y, m.r * 5);
        g.addColorStop(0, rgba(col, a * 0.5));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, m.r * 5, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = rgba(col, a);
      ctx.beginPath(); ctx.arc(x, y, m.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ---------- loop ---------- */
  var last = 0;
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    var dt = Math.min(64, now - last); last = now;
    var time = (now - t0) / 1000;

    if (tween < 1) {
      tween = Math.min(1, tween + dt / 900);
      var e = tween < 0.5 ? 2 * tween * tween : 1 - Math.pow(-2 * tween + 2, 2) / 2;
      for (var i = 0; i < 3; i++) cur[i] = mixTo(cur[i], target[i], e * 0.14 + 0.02);
    }
    if (Atmos._spike > 0) Atmos._spike = Math.max(0, Atmos._spike - dt / 900);

    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;

    paintAurora(time);
    paintMotes(time, dt);
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }
  function paintStill() {
    cur = readMood().map(function (c) { return c.slice(); });
    paintAurora(12.5);
    paintMotes(3.1, 0);
  }

  /* ---------- api ---------- */
  Atmos.init = function () {
    aurora.el = E.$('#aurora');
    motes.el = E.$('#motes');
    if (!aurora.el || !motes.el) return;
    aurora.ctx = aurora.el.getContext('2d');
    motes.ctx = motes.el.getContext('2d');

    sizeAurora(); sizeMotes();

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        sizeAurora(); sizeMotes();
        if (!running) paintStill();
      }, 140);
    });

    window.addEventListener('pointermove', function (ev) {
      pointer.tx = ev.clientX / window.innerWidth;
      pointer.ty = ev.clientY / window.innerHeight;
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else if (!E.motion.calm) start();
    });

    E.motion.onChange(function (calm) {
      if (calm) { stop(); paintStill(); }
      else start();
    });

    if (E.motion.calm) paintStill(); else start();
  };

  /* re-read the mood variables and glide toward them */
  Atmos.syncMood = function () {
    target = readMood();
    tween = 0;
    if (!running) { requestAnimationFrame(function () { paintStill(); }); }
  };

  /* a brief bloom — used when a capsule seals or opens */
  Atmos.flare = function (amount) {
    Atmos._spike = Math.max(Atmos._spike, amount == null ? 0.9 : amount);
    if (!running) {
      var el = E.$('#aurora');
      if (el) {
        el.style.transition = 'opacity 420ms ease';
        el.style.opacity = '1';
        setTimeout(function () { el.style.opacity = ''; }, 500);
      }
    }
  };

  E.atmos = Atmos;

})(window.E);
