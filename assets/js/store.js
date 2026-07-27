/* ══════════════════════════════════════════════════════════════
   ECHO · store — everything lives in this browser, and nowhere else
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  var KEY_CAPSULES = 'echo.capsules.v1';
  var KEY_PREFS    = 'echo.prefs.v1';

  var subs = [];
  var state = { capsules: [], prefs: { motion: null, lastMood: 'wonder', seen: false } };

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try { var v = JSON.parse(raw); return v == null ? fallback : v; }
    catch (err) { return fallback; }
  }

  function available() {
    try {
      var k = '__echo_probe__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (err) { return false; }
  }

  var canPersist = available();

  function load() {
    if (!canPersist) return;
    var raw = safeParse(localStorage.getItem(KEY_CAPSULES), []);
    state.capsules = Array.isArray(raw) ? raw.filter(valid).map(normalise) : [];
    var prefs = safeParse(localStorage.getItem(KEY_PREFS), null);
    if (prefs && typeof prefs === 'object') {
      state.prefs.motion   = prefs.motion === true || prefs.motion === false ? prefs.motion : null;
      state.prefs.lastMood = typeof prefs.lastMood === 'string' ? prefs.lastMood : 'wonder';
      state.prefs.seen     = !!prefs.seen;
    }
  }

  function valid(c) {
    return c && typeof c === 'object' && typeof c.id === 'string' &&
           typeof c.unlockAt === 'number' && isFinite(c.unlockAt);
  }

  function normalise(c) {
    return {
      v: 1,
      id: c.id,
      title: typeof c.title === 'string' ? c.title : 'Untitled capsule',
      body: typeof c.body === 'string' ? c.body : '',
      mood: E.mood(c.mood).id,
      createdAt: typeof c.createdAt === 'number' && isFinite(c.createdAt) ? c.createdAt : Date.now(),
      unlockAt: c.unlockAt,
      image: typeof c.image === 'string' && c.image.slice(0, 5) === 'data:' ? c.image : null,
      opened: !!c.opened,
      openedAt: typeof c.openedAt === 'number' ? c.openedAt : null
    };
  }

  function persist() {
    if (!canPersist) return { ok: false, reason: 'unavailable' };
    try {
      localStorage.setItem(KEY_CAPSULES, JSON.stringify(state.capsules));
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err && err.name === 'QuotaExceededError' ? 'quota' : 'error' };
    }
  }

  function persistPrefs() {
    if (!canPersist) return;
    try { localStorage.setItem(KEY_PREFS, JSON.stringify(state.prefs)); } catch (err) { /* non-fatal */ }
  }

  function emit() { for (var i = 0; i < subs.length; i++) subs[i](Store.all()); }

  var Store = {
    canPersist: canPersist,

    subscribe: function (fn) { subs.push(fn); return fn; },
    notify: emit,

    /* sorted: waiting soonest-first, then opened most-recent-first */
    all: function () {
      var now = Date.now();
      var locked = [], ready = [], opened = [];
      state.capsules.forEach(function (c) {
        if (c.opened) opened.push(c);
        else if (c.unlockAt <= now) ready.push(c);
        else locked.push(c);
      });
      ready.sort(function (a, b) { return a.unlockAt - b.unlockAt; });
      locked.sort(function (a, b) { return a.unlockAt - b.unlockAt; });
      opened.sort(function (a, b) { return (b.openedAt || b.unlockAt) - (a.openedAt || a.unlockAt); });
      return ready.concat(locked, opened);
    },

    raw: function () { return state.capsules.slice(); },

    get: function (id) {
      for (var i = 0; i < state.capsules.length; i++) if (state.capsules[i].id === id) return state.capsules[i];
      return null;
    },

    stateOf: function (c) {
      if (c.opened) return 'opened';
      return c.unlockAt <= Date.now() ? 'ready' : 'locked';
    },

    /* body is stored sealed; only handed back once the capsule may open */
    read: function (c) {
      if (!c) return '';
      if (Store.stateOf(c) === 'locked') return '';
      return E.decodeBody(c.body, c.id);
    },

    add: function (data) {
      var id = E.uid();
      var capsule = normalise({
        id: id,
        title: data.title,
        body: E.encodeBody(data.body, id),
        mood: data.mood,
        createdAt: Date.now(),
        unlockAt: data.unlockAt,
        image: data.image || null
      });
      state.capsules.push(capsule);
      var res = persist();
      if (!res.ok) {
        state.capsules.pop();
        return { ok: false, reason: res.reason };
      }
      state.prefs.lastMood = capsule.mood;
      persistPrefs();
      emit();
      return { ok: true, capsule: capsule };
    },

    markOpened: function (id) {
      var c = Store.get(id);
      if (!c || c.opened) return;
      c.opened = true;
      c.openedAt = Date.now();
      persist();
      emit();
    },

    remove: function (id) {
      var before = state.capsules.length;
      state.capsules = state.capsules.filter(function (c) { return c.id !== id; });
      if (state.capsules.length !== before) { persist(); emit(); }
    },

    stats: function () {
      var now = Date.now();
      var total = state.capsules.length, locked = 0, ready = 0, next = null;
      state.capsules.forEach(function (c) {
        if (c.opened) return;
        if (c.unlockAt > now) {
          locked++;
          if (next === null || c.unlockAt < next) next = c.unlockAt;
        } else ready++;
      });
      return { total: total, locked: locked, ready: ready, next: next };
    },

    /* ---------- prefs ---------- */
    prefs: state.prefs,
    savePrefs: function (patch) {
      Object.keys(patch || {}).forEach(function (k) { state.prefs[k] = patch[k]; });
      persistPrefs();
    },

    /* ---------- portability ---------- */
    exportJSON: function () {
      return JSON.stringify({
        app: 'ECHO', format: 1,
        exportedAt: new Date().toISOString(),
        capsules: state.capsules
      }, null, 2);
    },

    importJSON: function (text) {
      var data = safeParse(text, null);
      var list = data && Array.isArray(data.capsules) ? data.capsules
               : Array.isArray(data) ? data : null;
      if (!list) return { ok: false, reason: 'shape' };

      var known = {};
      state.capsules.forEach(function (c) { known[c.id] = true; });

      var added = 0, snapshot = state.capsules.slice();
      list.filter(valid).forEach(function (c) {
        if (known[c.id]) return;
        known[c.id] = true;
        state.capsules.push(normalise(c));
        added++;
      });

      var res = persist();
      if (!res.ok) { state.capsules = snapshot; return { ok: false, reason: res.reason }; }
      emit();
      return { ok: true, added: added, skipped: list.length - added };
    }
  };

  load();
  E.store = Store;

})(window.E);
