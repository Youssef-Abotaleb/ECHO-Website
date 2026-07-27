/* ══════════════════════════════════════════════════════════════
   ECHO · util — the small, shared vocabulary
   ══════════════════════════════════════════════════════════════ */
window.E = window.E || {};

(function (E) {
  'use strict';

  /* ---------- dom ---------- */
  E.$  = function (sel, root) { return (root || document).querySelector(sel); };
  E.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  E.on = function (node, type, fn, opts) {
    node.addEventListener(type, fn, opts);
    return function () { node.removeEventListener(type, fn, opts); };
  };

  /* ---------- math ---------- */
  E.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  E.lerp  = function (a, b, t) { return a + (b - a) * t; };

  E.hash32 = function (str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  };

  /* deterministic PRNG — same capsule always draws the same sigil & star */
  E.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  E.uid = function (prefix) {
    var t = Date.now().toString(36);
    var r = Math.floor(Math.random() * 1e9).toString(36);
    var p = Math.floor((performance.now() % 1) * 1e6).toString(36);
    return (prefix || 'cap') + '_' + t + r + p;
  };

  /* ---------- text sealing ----------
     Not cryptography — a capsule you can pry open with devtools is still
     a capsule you chose to keep sealed. This just means the words aren't
     sitting in plain sight in localStorage before their day.            */
  function bytesToB64(bytes) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(s);
  }
  function b64ToBytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function keystream(key, len) {
    var rand = E.rng(E.hash32('echo::' + key));
    var out = new Uint8Array(len);
    for (var i = 0; i < len; i++) out[i] = (rand() * 256) | 0;
    return out;
  }

  E.encodeBody = function (text, key) {
    try {
      var bytes = new TextEncoder().encode(String(text));
      var ks = keystream(key, bytes.length);
      var out = new Uint8Array(bytes.length);
      for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ ks[i];
      return 'e1:' + bytesToB64(out);
    } catch (err) { return String(text); }
  };

  E.decodeBody = function (blob, key) {
    if (typeof blob !== 'string' || blob.slice(0, 3) !== 'e1:') return blob || '';
    try {
      var bytes = b64ToBytes(blob.slice(3));
      var ks = keystream(key, bytes.length);
      var out = new Uint8Array(bytes.length);
      for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ ks[i];
      return new TextDecoder().decode(out);
    } catch (err) { return ''; }
  };

  /* ---------- dates ---------- */
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var DAYS   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  E.fmtDate = function (ts) {
    var d = new Date(ts);
    return DAYS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  };
  E.fmtDateLong = function (ts) {
    var d = new Date(ts);
    return DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  };
  E.fmtTime = function (ts) {
    var d = new Date(ts), h = d.getHours(), m = d.getMinutes();
    var ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + String(m).padStart(2, '0') + ' ' + ap;
  };

  var MIN = 60000, HOUR = 3600000, DAY = 86400000;

  E.parts = function (ms) {
    ms = Math.max(0, ms);
    var days = Math.floor(ms / DAY);
    var years = Math.floor(days / 365);
    return {
      years: years,
      daysAfterYears: days - years * 365,
      days: days,
      hours: Math.floor(ms % DAY / HOUR),
      minutes: Math.floor(ms % HOUR / MIN),
      seconds: Math.floor(ms % MIN / 1000)
    };
  };

  function pad(n) { return String(n).padStart(2, '0'); }

  /* markup countdown: bold coarse unit + monospace clock */
  E.countdownHTML = function (ms) {
    var p = E.parts(ms);
    var clock = pad(p.hours) + ':' + pad(p.minutes) + ':' + pad(p.seconds);
    if (p.years > 0)  return '<b>' + p.years + 'y ' + p.daysAfterYears + 'd</b><small>' + clock + '</small>';
    if (p.days  > 0)  return '<b>' + p.days + 'd</b><small>' + clock + '</small>';
    return '<b>' + clock + '</b>';
  };

  E.countdownText = function (ms) {
    var p = E.parts(ms);
    var clock = pad(p.hours) + ':' + pad(p.minutes) + ':' + pad(p.seconds);
    if (p.years > 0) return p.years + ' years ' + p.daysAfterYears + ' days ' + clock;
    if (p.days > 0)  return p.days + ' days ' + clock;
    return clock;
  };

  /* humane span: "1 year, 3 months" */
  E.fmtSpan = function (ms) {
    ms = Math.max(0, ms);
    var mins = Math.round(ms / MIN);
    if (mins < 1) return 'moments';
    if (mins < 60) return mins + (mins === 1 ? ' minute' : ' minutes');
    var hrs = Math.round(ms / HOUR);
    if (hrs < 36) return hrs + (hrs === 1 ? ' hour' : ' hours');
    var days = Math.round(ms / DAY);
    if (days < 45) return days + (days === 1 ? ' day' : ' days');
    var months = Math.round(days / 30.44);
    if (months < 12) return months + (months === 1 ? ' month' : ' months');
    var years = Math.floor(days / 365.25);
    var rem = Math.round((days - years * 365.25) / 30.44);
    if (rem >= 12) { years += 1; rem = 0; }
    var s = years + (years === 1 ? ' year' : ' years');
    if (rem > 0) s += ', ' + rem + (rem === 1 ? ' month' : ' months');
    return s;
  };

  /* yyyy-mm-dd from a local Date, for <input type=date> */
  E.toDateInput = function (d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  E.fromDateInput = function (str, hour) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
    if (!m) return NaN;
    var d = new Date(+m[1], +m[2] - 1, +m[3], hour == null ? 9 : hour, 0, 0, 0);
    return d.getTime();
  };

  E.bytesLabel = function (n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  };

  /* ---------- moods ---------- */
  E.MOODS = [
    { id: 'hope',    name: 'Hope',    a: '#6ff2d6', b: '#4b8cff', note: 'Something good is on its way — you can feel the shape of it.' },
    { id: 'longing', name: 'Longing', a: '#ff8fb4', b: '#b45cf5', note: 'For a person, a place, or a version of yourself you miss.' },
    { id: 'resolve', name: 'Resolve', a: '#ffc36b', b: '#ff6a45', note: 'A promise with teeth. Written to be held to.' },
    { id: 'wonder',  name: 'Wonder',  a: '#a78bfa', b: '#22d3ee', note: 'A quiet sense of the unknown ahead.' },
    { id: 'peace',   name: 'Peace',   a: '#bdf0d8', b: '#8ea9ff', note: 'Nothing to fix. Just a note from a steady day.' }
  ];
  E.mood = function (id) {
    for (var i = 0; i < E.MOODS.length; i++) if (E.MOODS[i].id === id) return E.MOODS[i];
    return E.MOODS[3];
  };

  /* ---------- motion ---------- */
  var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var listeners = [];
  E.motion = {
    override: null,          /* null = follow OS · true = calm · false = full */
    get calm() { return this.override === null ? mq.matches : this.override; },
    apply: function () {
      document.documentElement.setAttribute('data-motion', this.calm ? 'calm' : 'full');
      for (var i = 0; i < listeners.length; i++) listeners[i](this.calm);
    },
    onChange: function (fn) { listeners.push(fn); }
  };
  if (mq.addEventListener) mq.addEventListener('change', function () { if (E.motion.override === null) E.motion.apply(); });
  else if (mq.addListener) mq.addListener(function () { if (E.motion.override === null) E.motion.apply(); });

  /* ---------- toasts + live region ---------- */
  E.toast = function (msg, kind) {
    var host = E.$('#toasts');
    if (!host) return;
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' toast--' + kind : '');
    t.innerHTML = '<span class="toast__dot"></span><span></span>';
    t.lastChild.textContent = msg;
    host.appendChild(t);
    E.announce(msg);
    var life = Math.min(6500, 2800 + msg.length * 38);
    setTimeout(function () {
      t.classList.add('is-out');
      setTimeout(function () { t.remove(); }, 320);
    }, life);
  };

  E.announce = function (msg) {
    var live = E.$('#live');
    if (!live) return;
    live.textContent = '';
    setTimeout(function () { live.textContent = msg; }, 40);
  };

  /* ---------- focus trap ---------- */
  var FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

  E.trapFocus = function (container, initial) {
    var prev = document.activeElement;
    function nodes() {
      return E.$$(FOCUSABLE, container).filter(function (n) {
        return n.offsetParent !== null || n === document.activeElement;
      });
    }
    function onKey(ev) {
      if (ev.key !== 'Tab') return;
      var list = nodes();
      if (!list.length) { ev.preventDefault(); return; }
      var first = list[0], last = list[list.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    setTimeout(function () {
      var target = initial || nodes()[0];
      if (target && target.focus) target.focus();
    }, 60);
    return function release() {
      document.removeEventListener('keydown', onKey, true);
      if (prev && prev.focus && document.contains(prev)) prev.focus();
    };
  };

  /* ---------- misc ---------- */
  E.escapeHTML = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  E.download = function (filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };

  /* one shared heartbeat drives every countdown on screen */
  var ticks = [];
  E.onTick = function (fn) { ticks.push(fn); return fn; };
  function beat() {
    var now = Date.now();
    for (var i = 0; i < ticks.length; i++) {
      try { ticks[i](now); } catch (err) { /* one bad tick must not stop the clock */ }
    }
  }
  setInterval(beat, 1000);
  E.beat = beat;

})(window.E);
