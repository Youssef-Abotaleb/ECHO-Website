/* ══════════════════════════════════════════════════════════════
   ECHO · seal — the ceremony
   Words collapse to a filament, glass grows around it, two rings
   lock, a sigil is stamped, and the capsule leaves for the vault.
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  var stage, forge, linesHost, captionEl, skipBtn, burstHost, sigilEl;
  var timers = [];
  var releaseTrap = null;
  var finishing = null;

  var BEATS = [
    { at: 0,    caption: 'Gathering your words' },
    { at: 780,  cls: 's-filament', caption: 'Compressing into light' },
    { at: 1420, cls: 's-shell',    caption: 'Forming the shell' },
    { at: 2160, cls: 's-rings',    caption: 'Locking' },
    { at: 2840, cls: 's-stamp',    caption: 'Marking it yours' },
    { at: 3560, cls: 's-depart',   caption: 'Sealed' }
  ];
  var END = 4260;

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function at(ms, fn) { timers.push(setTimeout(fn, ms)); }

  function caption(text) {
    if (!captionEl) return;
    captionEl.style.opacity = '0';
    setTimeout(function () {
      captionEl.textContent = text;
      captionEl.style.opacity = '';
    }, E.motion.calm ? 0 : 180);
  }

  function buildLines(body) {
    var n = E.clamp(Math.round(body.length / 44), 3, 9);
    linesHost.innerHTML = '';
    var mid = (n - 1) / 2;
    for (var i = 0; i < n; i++) {
      var el = document.createElement('i');
      var w = 44 + Math.round(Math.abs(Math.sin(i * 2.7)) * 52);
      if (i === n - 1) w = Math.round(w * 0.55);
      el.style.setProperty('--n', String(i));
      el.style.setProperty('--w', w + '%');
      el.style.setProperty('--dy', ((i - mid) * 14).toFixed(1));
      linesHost.appendChild(el);
    }
  }

  function buildBurst() {
    burstHost.innerHTML = '';
    var n = 26;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      var d = 90 + Math.random() * 130;
      var el = document.createElement('i');
      el.style.setProperty('--tx', Math.round(Math.cos(a) * d) + 'px');
      el.style.setProperty('--ty', Math.round(Math.sin(a) * d * 1.25) + 'px');
      el.style.animationDelay = (380 + Math.random() * 260) + 'ms';
      burstHost.appendChild(el);
    }
  }

  function resetStage() {
    forge.className = 'forge';
    linesHost.innerHTML = '';
    burstHost.innerHTML = '';
    if (captionEl) captionEl.style.opacity = '';
  }

  function close() {
    clearTimers();
    stage.hidden = true;
    stage.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-forging');
    resetStage();
    if (releaseTrap) { releaseTrap(); releaseTrap = null; }
  }

  function complete() {
    if (!finishing) return;
    var fn = finishing;
    finishing = null;
    close();
    fn();
  }

  var Seal = {
    init: function () {
      stage = E.$('#sealStage');
      forge = E.$('#forge');
      linesHost = E.$('#sealLines');
      captionEl = E.$('#sealCaption');
      skipBtn = E.$('#sealSkip');
      burstHost = E.$('#forgeBurst');
      sigilEl = E.$('#forgeSigil');

      skipBtn.addEventListener('click', function () { clearTimers(); complete(); });
      document.addEventListener('keydown', function (ev) {
        if (stage.hidden) return;
        if (ev.key === 'Escape' || ev.key === 'Enter') { ev.preventDefault(); clearTimers(); complete(); }
      });
    },

    /* payload → persisted capsule → ceremony → callback */
    run: function (payload, done) {
      var res = E.store.add(payload);
      if (!res.ok) { done(res); return; }

      var capsule = res.capsule;
      var calm = E.motion.calm;

      resetStage();
      buildLines(payload.body);
      buildBurst();
      E.paintSigil(sigilEl, capsule.id);

      stage.hidden = false;
      stage.removeAttribute('aria-hidden');
      document.body.classList.add('is-forging');
      releaseTrap = E.trapFocus(stage, skipBtn);
      E.announce('Sealing capsule.');

      finishing = function () {
        E.atmos.flare(0.9);
        done({ ok: true, capsule: capsule });
        setTimeout(function () { E.vault.highlight(capsule.id); }, 260);
      };

      if (calm) {
        forge.classList.add('is-live', 's-filament', 's-shell', 's-rings', 's-stamp');
        caption('Sealed');
        at(520, function () { forge.classList.add('s-depart'); });
        at(820, complete);
        return;
      }

      BEATS.forEach(function (b) {
        at(b.at, function () {
          if (b.cls) {
            if (b.cls === 's-filament') forge.classList.add('is-live');
            forge.classList.add(b.cls);
          }
          if (b.cls === 's-rings') E.atmos.flare(1.25);
          caption(b.caption);
        });
      });
      at(END, complete);
    }
  };

  E.seal = Seal;

})(window.E);
