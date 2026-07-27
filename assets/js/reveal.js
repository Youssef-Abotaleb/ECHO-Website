/* ══════════════════════════════════════════════════════════════
   ECHO · reveal — opening a capsule
   Rings unlock, the shell parts, light floods, and the message is
   typed back into the world one character at a time.
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  var modal, panel, seq, letter, letterBody, twEl, twFullEl, caretEl, figure, figImg,
      titleEl, moodEl, sealedEl, waitedEl, sigilEl, releaseBtn;
  var confirmModal, confirmTitle, confirmBody, confirmYes;

  var current = null;
  var typing = null;
  var releaseTrap = null;
  var confirmTrap = null;
  var confirmFn = null;
  var restoreMood = null;
  var timers = [];

  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function at(ms, fn) { timers.push(setTimeout(fn, ms)); }

  /* ---------- typewriter ---------- */
  function type(text, onDone) {
    stopTyping();
    if (E.motion.calm) {
      twEl.textContent = text;
      caretEl.classList.add('is-done');
      letterBody.removeAttribute('title');
      onDone();
      return;
    }
    letterBody.setAttribute('title', 'Click to reveal the rest');
    var total = text.length;
    var duration = E.clamp(total * 17, 900, 11000);
    var start = performance.now();
    caretEl.classList.remove('is-done');

    typing = {
      text: text, onDone: onDone,
      /* if frames are throttled — background tab, heavy machine — the message
         must still arrive rather than sit half-written */
      guard: setTimeout(function () { if (typing) finishTyping(); }, duration + 1600),
      raf: requestAnimationFrame(function step(now) {
        var k = E.clamp((now - start) / duration, 0, 1);
        /* ease slightly out so the last words land gently */
        var eased = 1 - Math.pow(1 - k, 1.25);
        var n = Math.floor(eased * total);
        twEl.textContent = text.slice(0, n);
        if (k < 1) { typing.raf = requestAnimationFrame(step); }
        else { finishTyping(); }
      })
    };
  }

  function finishTyping() {
    if (!typing) return;
    var t = typing;
    stopTyping();
    twEl.textContent = t.text;
    caretEl.classList.add('is-done');
    letterBody.removeAttribute('title');
    t.onDone();
  }

  function stopTyping() {
    if (typing) {
      if (typing.raf) cancelAnimationFrame(typing.raf);
      if (typing.guard) clearTimeout(typing.guard);
    }
    typing = null;
  }

  /* ---------- open ---------- */
  function open(id) {
    var c = E.store.get(id);
    if (!c) return;
    if (E.store.stateOf(c) === 'locked') {
      E.toast('Still sealed — ' + E.fmtSpan(c.unlockAt - Date.now()) + ' to go.');
      return;
    }

    clearTimers();
    current = c;
    var firstRead = !c.opened;
    var mood = E.mood(c.mood);

    restoreMood = document.documentElement.getAttribute('data-mood');
    document.documentElement.setAttribute('data-mood', mood.id);
    if (E.atmos) E.atmos.syncMood();

    /* dress the letter */
    titleEl.textContent = c.title;
    moodEl.textContent = mood.name;
    sealedEl.textContent = 'Sealed ' + E.fmtDate(c.createdAt);
    waitedEl.textContent = firstRead
      ? 'Waited ' + E.fmtSpan(c.unlockAt - c.createdAt) + ' to reach you'
      : 'First opened ' + E.fmtDate(c.openedAt || Date.now()) + ' · waited ' + E.fmtSpan(c.unlockAt - c.createdAt);
    twEl.textContent = '';
    twFullEl.textContent = E.store.read(c);   /* readable immediately by AT */
    caretEl.classList.remove('is-done');
    figure.hidden = true;
    figImg.removeAttribute('src');

    letter.hidden = true;
    seq.classList.remove('is-done', 's-open');
    E.paintSigil(sigilEl, c.id);

    modal.hidden = false;
    document.body.classList.add('is-modal');
    releaseTrap = E.trapFocus(panel);

    var calm = E.motion.calm;
    var text = E.store.read(c);

    if (calm) {
      seq.classList.add('is-done');
      showLetter(c, text);
    } else {
      /* let the capsule settle for a beat before it breaks open */
      at(80, function () { seq.classList.add('s-open'); E.atmos.flare(1.15); });
      at(1560, function () {
        seq.classList.add('is-done');
        showLetter(c, text);
      });
    }

    E.announce('Capsule open: ' + c.title);
    if (firstRead) E.store.markOpened(c.id);
  }

  function showLetter(c, text) {
    letter.hidden = false;
    type(text, function () {
      if (c.image) {
        figImg.src = c.image;
        figImg.alt = 'Image sealed with “' + c.title + '”';
        figure.hidden = false;
      }
    });
  }

  function close() {
    clearTimers();
    stopTyping();
    modal.hidden = true;
    document.body.classList.remove('is-modal');
    current = null;
    if (restoreMood) {
      document.documentElement.setAttribute('data-mood', restoreMood);
      if (E.atmos) E.atmos.syncMood();
      restoreMood = null;
    }
    if (releaseTrap) { releaseTrap(); releaseTrap = null; }
  }

  /* ---------- confirm ---------- */
  function askConfirm(opts, fn) {
    confirmTitle.textContent = opts.title;
    confirmBody.textContent = opts.body;
    confirmYes.textContent = opts.confirm || 'Confirm';
    confirmFn = fn;
    confirmModal.hidden = false;
    confirmTrap = E.trapFocus(E.$('.modal__panel', confirmModal), confirmYes);
  }

  function closeConfirm() {
    confirmModal.hidden = true;
    confirmFn = null;
    if (confirmTrap) { confirmTrap(); confirmTrap = null; }
  }

  var Reveal = {
    init: function () {
      modal = E.$('#openModal');
      panel = E.$('#openPanel');
      seq = E.$('#revealSeq');
      letter = E.$('#letter');
      letterBody = E.$('#letterBody');
      twEl = E.$('[data-tw]');
      twFullEl = E.$('[data-tw-full]');
      caretEl = E.$('.tw__caret', letterBody);
      figure = E.$('#letterFigure');
      figImg = E.$('[data-open-image]');
      titleEl = E.$('#openTitle');
      moodEl = E.$('[data-open-mood]');
      sealedEl = E.$('[data-open-sealed]');
      waitedEl = E.$('[data-open-waited]');
      sigilEl = E.$('#revealSigil');
      releaseBtn = E.$('[data-action="release"]', modal);

      confirmModal = E.$('#confirmModal');
      confirmTitle = E.$('#confirmTitle');
      confirmBody = E.$('#confirmBody');
      confirmYes = E.$('#confirmYes');

      E.$$('[data-close-modal]', modal).forEach(function (b) {
        b.addEventListener('click', close);
      });

      /* clicking the text finishes the typewriter */
      letterBody.addEventListener('click', function () { if (typing) finishTyping(); });

      document.addEventListener('keydown', function (ev) {
        if (!confirmModal.hidden) {
          if (ev.key === 'Escape') { ev.preventDefault(); closeConfirm(); }
          return;
        }
        if (modal.hidden) return;
        if (ev.key === 'Escape') { ev.preventDefault(); close(); return; }
        if (typing && (ev.key === 'Enter' || ev.key === ' ')) {
          var tag = (ev.target.tagName || '').toLowerCase();
          if (tag === 'button' || tag === 'a') return;
          ev.preventDefault();
          finishTyping();
        }
      });

      releaseBtn.addEventListener('click', function () {
        if (!current) return;
        var c = current;
        askConfirm({
          title: 'Release this capsule?',
          body: '“' + c.title + '” will dissolve completely. This cannot be undone.',
          confirm: 'Release'
        }, function () {
          E.store.remove(c.id);
          closeConfirm();
          close();
          E.toast('Released. That capsule is gone.');
        });
      });

      E.$$('[data-close-confirm]', confirmModal).forEach(function (b) {
        b.addEventListener('click', closeConfirm);
      });
      confirmYes.addEventListener('click', function () { if (confirmFn) confirmFn(); });

      E.confirm = askConfirm;
      E.closeConfirm = closeConfirm;
    },

    open: open,
    close: close,
    isOpen: function () { return !modal.hidden; }
  };

  E.reveal = Reveal;

})(window.E);
