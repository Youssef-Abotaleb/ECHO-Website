/* ══════════════════════════════════════════════════════════════
   ECHO · constellation
   Capsules become stars. Soonest to open sits at the heart of the
   sky; the far future drifts to the rim. A star brightens as its
   day approaches and flares once it has been read.
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  var GOLDEN = 2.399963229728653;

  var el, ctx, tipEl, listEl, emptyEl, panel;
  var w = 0, h = 0, dpr = 1;
  var stars = [];
  var dust = [];
  var active = false, rafId = 0, t0 = performance.now();
  var hover = -1, focusIdx = -1;
  var shooting = null, nextShot = 0;

  function hexToRGB(hex) {
    hex = String(hex).replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }
  function mixTo(a, b, t) { return [E.lerp(a[0], b[0], t), E.lerp(a[1], b[1], t), E.lerp(a[2], b[2], t)]; }

  /* ---------- layout ---------- */
  function measure() {
    if (!el) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = el.clientWidth; h = el.clientHeight;
    if (!w || !h) return;
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedDust();
    place();
  }

  function seedDust() {
    var rand = E.rng(90210);
    var n = E.clamp(Math.round(w * h / 5200), 60, 220);
    dust = [];
    for (var i = 0; i < n; i++) {
      dust.push({
        x: rand() * w,
        y: rand() * h,
        r: rand() < 0.86 ? 0.5 + rand() * 0.5 : 0.9 + rand() * 0.7,
        a: 0.05 + rand() * 0.22,
        p: rand() * 6.28,
        s: 0.2 + rand() * 0.7
      });
    }
  }

  function place() {
    var n = stars.length;
    if (!n || !w || !h) return;
    var rx = w * 0.40, ry = h * 0.38;
    for (var i = 0; i < n; i++) {
      var s = stars[i];
      var rand = E.rng(E.hash32('sky::' + s.id));
      var frac = n === 1 ? 0 : (i + 0.45) / n;
      var rad = Math.sqrt(frac);
      var ang = i * GOLDEN + rand() * 0.7;
      var jitter = 0.9 + rand() * 0.2;
      s.x = w / 2 + Math.cos(ang) * rad * rx * jitter;
      s.y = h / 2 + Math.sin(ang) * rad * ry * jitter;
      s.phase = rand() * 6.28;
      s.tws = 0.5 + rand() * 1.5;
    }
  }

  /* ---------- data ---------- */
  function build(capsules) {
    var now = Date.now();
    var sorted = capsules.slice().sort(function (a, b) { return a.unlockAt - b.unlockAt; });
    stars = sorted.map(function (c) {
      var span = Math.max(1, c.unlockAt - c.createdAt);
      var p = E.clamp((now - c.createdAt) / span, 0, 1);
      var mood = E.mood(c.mood);
      var st = E.store.stateOf(c);
      return {
        id: c.id,
        title: c.title,
        unlockAt: c.unlockAt,
        state: st,
        progress: st === 'locked' ? p : 1,
        mag: E.clamp(0.6 + Math.log(1 + (c.body ? c.body.length : 0) / 220) * 0.7, 0.6, 2.1),
        ca: hexToRGB(mood.a),
        cb: hexToRGB(mood.b),
        moodName: mood.name,
        x: 0, y: 0, phase: 0, tws: 1
      };
    });
    place();
    renderList();
  }

  function renderList() {
    if (!listEl) return;
    listEl.innerHTML = '';
    stars.forEach(function (s, i) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.idx = String(i);
      /* the chip shows the title; the full description goes to assistive tech */
      b.textContent = s.title;
      b.setAttribute('aria-label', s.title + ', ' + s.moodName + ', ' +
        (s.state === 'locked' ? 'opens ' + E.fmtDate(s.unlockAt) : s.state === 'ready' ? 'ready to open' : 'already opened'));
      li.appendChild(b);
      listEl.appendChild(li);
    });
  }

  /* ---------- painting ---------- */
  function paint(time) {
    if (!ctx || !w || !h) return;
    ctx.clearRect(0, 0, w, h);

    /* nebula wash */
    var cs = getComputedStyle(document.documentElement);
    var m1 = hexToRGB(cs.getPropertyValue('--m1').trim());
    var g = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.62);
    g.addColorStop(0, rgba(m1, 0.10));
    g.addColorStop(0.55, rgba(m1, 0.03));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    /* distant dust */
    ctx.globalCompositeOperation = 'lighter';
    for (var d = 0; d < dust.length; d++) {
      var p = dust[d];
      var tw = 0.6 + 0.4 * Math.sin(time * p.s + p.p);
      ctx.fillStyle = 'rgba(255,255,255,' + (p.a * tw).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
    }

    /* the constellation line */
    if (stars.length > 1) {
      ctx.lineWidth = 1;
      for (var i = 0; i < stars.length - 1; i++) {
        var a = stars[i], b = stars[i + 1];
        var strength = (a.progress + b.progress) / 2;
        var alpha = 0.045 + strength * 0.16;
        var grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        grad.addColorStop(0, rgba(a.ca, alpha));
        grad.addColorStop(1, rgba(b.ca, alpha));
        ctx.strokeStyle = grad;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }

    /* stars */
    for (var s = 0; s < stars.length; s++) drawStar(stars[s], s, time);

    /* shooting star */
    if (shooting) drawShot(time);

    ctx.globalCompositeOperation = 'source-over';
  }

  function drawStar(s, idx, time) {
    var lit = s.state === 'opened' ? 1 : s.state === 'ready' ? 0.94 : 0.12 + s.progress * 0.78;
    var tw = s.state === 'locked'
      ? 0.78 + 0.22 * Math.sin(time * s.tws + s.phase)
      : 0.88 + 0.12 * Math.sin(time * 1.7 + s.phase);
    var r = (1.1 + s.mag * 1.5) * (0.72 + lit * 0.6);
    var isHot = idx === hover || idx === focusIdx;

    /* halo */
    var hr = r * (s.state === 'opened' ? 9 : 6.4) * (isHot ? 1.5 : 1);
    var hg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, hr);
    hg.addColorStop(0, rgba(s.ca, 0.60 * lit * tw));
    hg.addColorStop(0.28, rgba(s.ca, 0.22 * lit * tw));
    hg.addColorStop(0.62, rgba(s.cb, 0.10 * lit * tw));
    hg.addColorStop(1, rgba(s.cb, 0));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(s.x, s.y, hr, 0, 6.2832); ctx.fill();

    /* a chromatic shoulder so the mood survives the white core */
    ctx.fillStyle = rgba(s.ca, 0.55 * lit * tw);
    ctx.beginPath(); ctx.arc(s.x, s.y, r * 1.9, 0, 6.2832); ctx.fill();

    /* core */
    var core = s.state === 'locked' ? mixTo(s.ca, [255, 255, 255], 0.55) : [255, 255, 255];
    ctx.fillStyle = rgba(core, 0.3 + lit * 0.7 * tw);
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.2832); ctx.fill();

    /* diffraction spikes once open */
    if (s.state !== 'locked') {
      var len = r * (s.state === 'opened' ? 7.5 : 5) * tw;
      ctx.strokeStyle = rgba(s.ca, 0.5 * lit * tw);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x - len, s.y); ctx.lineTo(s.x + len, s.y);
      ctx.moveTo(s.x, s.y - len); ctx.lineTo(s.x, s.y + len);
      ctx.stroke();
      ctx.strokeStyle = rgba(s.cb, 0.22 * lit * tw);
      ctx.beginPath();
      ctx.moveTo(s.x - len * 0.42, s.y - len * 0.42); ctx.lineTo(s.x + len * 0.42, s.y + len * 0.42);
      ctx.moveTo(s.x + len * 0.42, s.y - len * 0.42); ctx.lineTo(s.x - len * 0.42, s.y + len * 0.42);
      ctx.stroke();
    }

    /* selection ring */
    if (isHot) {
      ctx.strokeStyle = rgba(s.ca, 0.85);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(s.x, s.y, r + 9, 0, 6.2832); ctx.stroke();
    }
  }

  function drawShot(time) {
    var k = (time - shooting.start) / shooting.life;
    if (k >= 1) { shooting = null; return; }
    var ease = 1 - Math.pow(1 - k, 2);
    var x = E.lerp(shooting.x0, shooting.x1, ease);
    var y = E.lerp(shooting.y0, shooting.y1, ease);
    var tailX = x - (shooting.x1 - shooting.x0) * 0.12;
    var tailY = y - (shooting.y1 - shooting.y0) * 0.12;
    var alpha = Math.sin(k * Math.PI) * 0.85;
    var g = ctx.createLinearGradient(tailX, tailY, x, y);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,' + alpha.toFixed(3) + ')');
    ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(x, y); ctx.stroke();
  }

  /* ---------- loop ---------- */
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    var time = (now - t0) / 1000;
    if (!shooting && time > nextShot && stars.length) {
      var fromLeft = Math.random() < 0.5;
      shooting = {
        start: time, life: 0.9 + Math.random() * 0.5,
        x0: fromLeft ? -60 : w + 60, y0: Math.random() * h * 0.5,
        x1: fromLeft ? w * (0.6 + Math.random() * 0.5) : w * (0.4 - Math.random() * 0.5),
        y1: h * (0.4 + Math.random() * 0.5)
      };
      nextShot = time + 8 + Math.random() * 11;
    }
    paint(time);
  }

  function start() {
    if (E.motion.calm) { paint(6.4); return; }
    if (rafId) return;
    rafId = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(rafId); rafId = 0; }

  /* ---------- interaction ---------- */
  function hit(cx, cy) {
    var best = -1, bestD = 30 * 30;
    for (var i = 0; i < stars.length; i++) {
      var dx = stars[i].x - cx, dy = stars[i].y - cy;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function showTip(i) {
    if (i < 0 || !stars[i]) { tipEl.hidden = true; return; }
    var s = stars[i];
    var sub = s.state === 'locked'
      ? 'opens in ' + E.fmtSpan(s.unlockAt - Date.now())
      : s.state === 'ready' ? 'ready to open' : 'opened · ' + E.fmtDate(s.unlockAt);
    tipEl.innerHTML = '<b></b><span></span>';
    tipEl.firstChild.textContent = s.title;
    tipEl.lastChild.textContent = sub;
    tipEl.style.left = s.x + 'px';
    tipEl.style.top = s.y + 'px';
    tipEl.hidden = false;
  }

  function activateStar(i) {
    var s = stars[i];
    if (!s) return;
    if (s.state === 'locked') {
      E.toast('“' + s.title + '” opens in ' + E.fmtSpan(s.unlockAt - Date.now()) + '.');
      return;
    }
    E.reveal.open(s.id);
  }

  function settle() {
    if (!active) return;
    measure();
    var any = stars.length > 0;
    emptyEl.hidden = any;
    panel.classList.toggle('is-empty', !any);
    el.style.opacity = any ? '1' : '0.25';
    start();
  }

  /* ---------- api ---------- */
  var Sky = {
    init: function () {
      el = E.$('#skyCanvas');
      panel = E.$('#skyPanel');
      tipEl = E.$('#skyTip');
      listEl = E.$('#skyList');
      emptyEl = E.$('#skyEmpty');
      if (!el) return;
      ctx = el.getContext('2d');

      var resizeTimer = 0;
      window.addEventListener('resize', function () {
        if (!active) return;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () { measure(); if (E.motion.calm) paint(6.4); }, 140);
      });

      panel.addEventListener('pointermove', function (ev) {
        if (!active) return;
        var r = el.getBoundingClientRect();
        var i = hit(ev.clientX - r.left, ev.clientY - r.top);
        if (i !== hover) {
          hover = i;
          showTip(i);
          panel.style.cursor = i >= 0 ? 'pointer' : '';
          if (E.motion.calm) paint(6.4);
        } else if (i >= 0) {
          showTip(i);
        }
      });

      panel.addEventListener('pointerleave', function () {
        hover = -1; tipEl.hidden = true; panel.style.cursor = '';
        if (E.motion.calm) paint(6.4);
      });

      panel.addEventListener('click', function (ev) {
        if (!active || ev.target.closest('button')) return;
        var r = el.getBoundingClientRect();
        var i = hit(ev.clientX - r.left, ev.clientY - r.top);
        if (i >= 0) activateStar(i);
      });

      listEl.addEventListener('focusin', function (ev) {
        var b = ev.target.closest('button');
        if (!b) return;
        focusIdx = +b.dataset.idx;
        showTip(focusIdx);
        if (E.motion.calm) paint(6.4);
      });
      listEl.addEventListener('focusout', function () {
        focusIdx = -1; tipEl.hidden = true;
        if (E.motion.calm) paint(6.4);
      });
      listEl.addEventListener('click', function (ev) {
        var b = ev.target.closest('button');
        if (b) activateStar(+b.dataset.idx);
      });
      listEl.addEventListener('keydown', function (ev) {
        if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
        var btns = E.$$('button', listEl);
        if (!btns.length) return;
        var i = btns.indexOf(document.activeElement);
        var n = ev.key === 'ArrowRight' ? (i + 1) % btns.length : (i - 1 + btns.length) % btns.length;
        ev.preventDefault();
        btns[n].focus();
      });

      E.motion.onChange(function (calm) {
        if (!active) return;
        if (calm) { stop(); paint(6.4); } else start();
      });

      E.store.subscribe(function (list) { if (active) { build(list); } });
      E.onTick(function () { if (active && E.motion.calm) { build(E.store.all()); paint(6.4); } });
    },

    activate: function () {
      active = true;
      build(E.store.all());
      /* the panel had no size while hidden, so settle now — and again on the
         next frame, in case the browser had not laid the section out yet */
      settle();
      requestAnimationFrame(settle);
    },

    deactivate: function () { active = false; stop(); if (tipEl) tipEl.hidden = true; },

    refresh: function () { if (active) { build(E.store.all()); measure(); } }
  };

  E.sky = Sky;

})(window.E);
