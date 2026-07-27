/* ══════════════════════════════════════════════════════════════
   ECHO · composer — writing surface, mood, date, attachment
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  var DAY = 86400000;
  var OPEN_HOUR = 9;                 /* capsules open at 9am local, like post */
  var MAX_EDGE = 1280;
  var MAX_CHARS = 700000;            /* ~525 KB of base64 — keeps the vault healthy */

  var CHIPS = [
    { id: 'demo', label: '60 seconds', ms: 60000, demo: true },
    { id: 'w1',   label: '1 week',   days: 7 },
    { id: 'm1',   label: '1 month',  months: 1 },
    { id: 'm6',   label: '6 months', months: 6 },
    { id: 'y1',   label: '1 year',   years: 1 },
    { id: 'y5',   label: '5 years',  years: 5 },
    { id: 'y10',  label: '10 years', years: 10 }
  ];

  var form, bodyEl, titleEl, dateEl, chipHost, moodHost, whenEl, sealBtn, sealSub,
      counterEl, dropEl, fileEl, previewImg, sizeEl, bodyErr, dateErr, moodNote;

  var state = { mood: 'wonder', unlockAt: null, chip: null, image: null, imageBytes: 0, busy: false };

  /* ---------- date maths ---------- */
  function at9(d) { d.setHours(OPEN_HOUR, 0, 0, 0); return d.getTime(); }

  function chipTime(chip) {
    var now = new Date();
    if (chip.ms) return Date.now() + chip.ms;
    var d = new Date(now.getTime());
    if (chip.days) d.setDate(d.getDate() + chip.days);
    if (chip.months) d.setMonth(d.getMonth() + chip.months);
    if (chip.years) d.setFullYear(d.getFullYear() + chip.years);
    return at9(d);
  }

  /* ---------- rendering ---------- */
  function buildMoods() {
    moodHost.innerHTML = '';
    E.MOODS.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mood';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(m.id === state.mood));
      b.dataset.mood = m.id;
      b.style.setProperty('--a', m.a);
      b.style.setProperty('--b', m.b);
      b.tabIndex = m.id === state.mood ? 0 : -1;
      b.innerHTML = '<span class="mood__orb"></span><span class="mood__name"></span>';
      b.lastChild.textContent = m.name;
      moodHost.appendChild(b);
    });
  }

  function buildChips() {
    chipHost.innerHTML = '';
    CHIPS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (c.demo ? ' chip--demo' : '');
      b.dataset.chip = c.id;
      b.setAttribute('aria-pressed', 'false');
      b.textContent = c.label;
      if (c.demo) b.title = 'For trying the app out — this capsule unlocks in one minute';
      chipHost.appendChild(b);
    });
  }

  function setMood(id, silent) {
    state.mood = id;
    E.$$('.mood', moodHost).forEach(function (b) {
      var on = b.dataset.mood === id;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    var m = E.mood(id);
    moodNote.textContent = m.note;
    document.documentElement.setAttribute('data-mood', id);
    if (E.atmos) E.atmos.syncMood();
    if (!silent) E.store.savePrefs({ lastMood: id });
  }

  function setChip(id) {
    state.chip = id;
    E.$$('.chip', chipHost).forEach(function (b) {
      var on = b.dataset.chip === id;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function updateWhen() {
    var ok = state.unlockAt && state.unlockAt > Date.now();
    if (!ok) {
      whenEl.textContent = 'Select when this capsule should open.';
      sealSub.textContent = 'Choose a date to continue';
    } else {
      var delta = state.unlockAt - Date.now();
      whenEl.innerHTML = 'Opens <b></b> · ' + (delta < DAY ? 'in ' : '') + E.escapeHTML(E.fmtSpan(delta)) + (delta < DAY ? '' : ' from now');
      whenEl.querySelector('b').textContent = E.fmtDateLong(state.unlockAt) + ' at ' + E.fmtTime(state.unlockAt);
      sealSub.textContent = 'Opens in ' + E.fmtSpan(delta);
    }
    refreshReady();
  }

  function refreshReady() {
    var ready = !!(state.unlockAt && state.unlockAt > Date.now()) && bodyEl.value.trim().length > 0 && !state.busy;
    sealBtn.dataset.ready = String(ready);
  }

  function updateCounter() {
    var n = bodyEl.value.length;
    counterEl.textContent = String(n);
    counterEl.parentElement.classList.toggle('is-near', n > 4500);
    refreshReady();
  }

  /* ---------- image ---------- */
  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  function encode(img, maxEdge, quality) {
    var scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    var cw = Math.max(1, Math.round(img.naturalWidth * scale));
    var ch = Math.max(1, Math.round(img.naturalHeight * scale));
    var cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    var c = cv.getContext('2d');
    c.fillStyle = '#0a0c14';
    c.fillRect(0, 0, cw, ch);
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, cw, ch);
    return cv.toDataURL('image/jpeg', quality);
  }

  function handleFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { E.toast('That file is not an image.', 'warn'); return; }
    if (file.size > 24 * 1024 * 1024) { E.toast('That image is too large to hold (24 MB max).', 'warn'); return; }

    dropEl.classList.add('is-busy');
    loadImage(file).then(function (img) {
      var attempts = [[MAX_EDGE, 0.82], [MAX_EDGE, 0.7], [980, 0.68], [760, 0.6], [560, 0.55]];
      var data = '';
      for (var i = 0; i < attempts.length; i++) {
        data = encode(img, attempts[i][0], attempts[i][1]);
        if (data.length <= MAX_CHARS) break;
      }
      if (data.length > MAX_CHARS) { E.toast('That image could not be shrunk enough to store.', 'warn'); return; }
      state.image = data;
      state.imageBytes = Math.round(data.length * 0.75);
      showPreview();
    }).catch(function () {
      E.toast('That image could not be read.', 'warn');
    }).then(function () {
      dropEl.classList.remove('is-busy');
    });
  }

  function showPreview() {
    var empty = E.$('.drop__empty', dropEl);
    var prev = E.$('.drop__preview', dropEl);
    if (state.image) {
      previewImg.src = state.image;
      sizeEl.textContent = E.bytesLabel(state.imageBytes);
      empty.hidden = true; prev.hidden = false;
      dropEl.setAttribute('aria-label', 'Image attached. Activate to replace it.');
    } else {
      previewImg.removeAttribute('src');
      empty.hidden = false; prev.hidden = true;
      dropEl.setAttribute('aria-label', 'Attach an image — click, or drop a file here');
    }
  }

  function clearImage() {
    state.image = null; state.imageBytes = 0;
    fileEl.value = '';
    showPreview();
  }

  /* ---------- submit ---------- */
  function deriveTitle(body) {
    var first = body.trim().split('\n').find(function (l) { return l.trim().length; }) || '';
    first = first.trim().replace(/^(dear|hi|hey|to)\b[^,]*,\s*/i, '').trim();
    if (!first) first = body.trim();
    if (first.length > 52) first = first.slice(0, 52).replace(/\s+\S*$/, '') + '…';
    return first || 'Untitled capsule';
  }

  function submit(ev) {
    if (ev) ev.preventDefault();
    if (state.busy) return;

    var body = bodyEl.value.trim();
    var okBody = body.length > 0;
    var okDate = !!(state.unlockAt && state.unlockAt > Date.now());

    bodyErr.hidden = okBody;
    if (!okBody) bodyErr.textContent = 'Write something first — even one line is enough.';
    dateErr.hidden = okDate;
    if (!okDate) dateErr.textContent = 'Choose a future date for this capsule to open.';

    if (!okBody) { bodyEl.focus(); return; }
    if (!okDate) { dateEl.focus(); return; }

    var payload = {
      title: (titleEl.value.trim() || deriveTitle(body)).slice(0, 64),
      body: body,
      mood: state.mood,
      unlockAt: state.unlockAt,
      image: state.image
    };

    state.busy = true;
    refreshReady();

    E.seal.run(payload, function (result) {
      state.busy = false;
      if (!result.ok) {
        refreshReady();
        E.toast(result.reason === 'quota'
          ? 'The vault is full. Release an old capsule, or attach a smaller image.'
          : 'This browser will not let ECHO save locally.', 'warn');
        return;
      }
      reset();
      E.nav.go('vault');
      E.toast('Sealed. “' + result.capsule.title + '” opens in ' + E.fmtSpan(result.capsule.unlockAt - Date.now()) + '.');
    });
  }

  function reset() {
    form.reset();
    state.unlockAt = null;
    state.chip = null;
    clearImage();
    setChip(null);
    bodyErr.hidden = true; dateErr.hidden = true;
    dateEl.min = E.toDateInput(new Date(Date.now() + DAY));
    dateEl.max = E.toDateInput(new Date(Date.now() + DAY * 365 * 100));
    updateCounter();
    updateWhen();
  }

  /* ---------- wiring ---------- */
  var Composer = {
    init: function () {
      form = E.$('#composeForm');
      bodyEl = E.$('#bodyInput');
      titleEl = E.$('.paper__title', form);
      dateEl = E.$('#dateInput');
      chipHost = E.$('#chipGroup');
      moodHost = E.$('#moodGroup');
      whenEl = E.$('[data-when]');
      sealBtn = E.$('#sealBtn');
      sealSub = E.$('[data-seal-sub]');
      counterEl = E.$('[data-count-chars]');
      dropEl = E.$('#drop');
      fileEl = E.$('#fileInput');
      previewImg = E.$('[data-preview]');
      sizeEl = E.$('[data-image-size]');
      bodyErr = E.$('#bodyErr');
      dateErr = E.$('#dateErr');
      moodNote = E.$('[data-mood-note]');

      E.$('[data-today]').textContent = 'Written ' + E.fmtDate(Date.now());

      state.mood = E.store.prefs.lastMood || 'wonder';
      buildMoods();
      buildChips();
      setMood(state.mood, true);
      reset();

      moodHost.addEventListener('click', function (ev) {
        var b = ev.target.closest('.mood');
        if (b) { setMood(b.dataset.mood); b.focus(); }
      });

      moodHost.addEventListener('keydown', function (ev) {
        var keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
        if (keys.indexOf(ev.key) < 0) return;
        ev.preventDefault();
        var btns = E.$$('.mood', moodHost);
        var i = btns.indexOf(document.activeElement);
        if (i < 0) i = 0;
        var n = ev.key === 'Home' ? 0
              : ev.key === 'End' ? btns.length - 1
              : (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') ? (i + 1) % btns.length
              : (i - 1 + btns.length) % btns.length;
        setMood(btns[n].dataset.mood);
        btns[n].focus();
      });

      chipHost.addEventListener('click', function (ev) {
        var b = ev.target.closest('.chip');
        if (!b) return;
        var chip = CHIPS.filter(function (c) { return c.id === b.dataset.chip; })[0];
        if (!chip) return;
        setChip(chip.id);
        state.unlockAt = chipTime(chip);
        dateEl.value = chip.demo ? '' : E.toDateInput(new Date(state.unlockAt));
        dateErr.hidden = true;
        updateWhen();
      });

      dateEl.addEventListener('change', function () {
        var ts = E.fromDateInput(dateEl.value, OPEN_HOUR);
        if (!isFinite(ts)) { state.unlockAt = null; updateWhen(); return; }
        if (ts <= Date.now()) {
          dateErr.hidden = false;
          dateErr.textContent = 'That moment has already passed. Pick a later date.';
          state.unlockAt = null;
        } else {
          dateErr.hidden = true;
          state.unlockAt = ts;
        }
        setChip(null);
        updateWhen();
      });

      bodyEl.addEventListener('input', function () {
        updateCounter();
        if (bodyEl.value.trim()) bodyErr.hidden = true;
      });

      /* attachment */
      dropEl.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-remove-image]')) return;
        fileEl.click();
      });
      dropEl.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fileEl.click(); }
      });
      fileEl.addEventListener('change', function () { handleFile(fileEl.files && fileEl.files[0]); });
      E.$('[data-remove-image]').addEventListener('click', function (ev) {
        ev.stopPropagation(); clearImage(); dropEl.focus();
      });
      ['dragenter', 'dragover'].forEach(function (t) {
        dropEl.addEventListener(t, function (ev) { ev.preventDefault(); dropEl.classList.add('is-over'); });
      });
      ['dragleave', 'drop'].forEach(function (t) {
        dropEl.addEventListener(t, function (ev) { ev.preventDefault(); dropEl.classList.remove('is-over'); });
      });
      dropEl.addEventListener('drop', function (ev) {
        var f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
        handleFile(f);
      });

      form.addEventListener('submit', submit);
      form.addEventListener('keydown', function (ev) {
        if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') { ev.preventDefault(); submit(); }
      });

      /* keep the relative wording honest while the page sits open */
      E.onTick(function () { if (document.body.dataset.view === 'compose' && state.unlockAt) updateWhen(); });
    },

    focus: function () {
      setTimeout(function () { if (bodyEl && !bodyEl.value) bodyEl.focus(); }, 340);
    },

    reset: reset,
    currentMood: function () { return state.mood; }
  };

  E.composer = Composer;

})(window.E);
