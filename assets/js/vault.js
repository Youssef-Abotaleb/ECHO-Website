/* ══════════════════════════════════════════════════════════════
   ECHO · vault — the shelf of sealed objects
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  var grid, emptyEl, filterEmptyEl, tpl, segHost, segThumb, subEl;
  var filter = 'all';
  var cards = Object.create(null);   /* id → { el, count, fill, date, capsule } */

  /* ---------- chrome ---------- */
  function refreshChrome() {
    var s = E.store.stats();
    var badge = E.$('[data-vault-count]');
    if (badge) {
      badge.textContent = String(s.total);
      badge.hidden = s.total === 0;
    }
    var t = E.$('[data-stat="total"]'), l = E.$('[data-stat="locked"]'), n = E.$('[data-stat="next"]');
    if (t) t.textContent = String(s.total);
    if (l) l.textContent = String(s.locked);
    if (n) {
      if (s.ready > 0) n.textContent = s.ready === 1 ? 'ready now' : s.ready + ' ready now';
      else if (s.next) n.textContent = 'in ' + E.fmtSpan(s.next - Date.now());
      else n.textContent = '—';
    }
    if (subEl) {
      subEl.textContent = s.total === 0
        ? 'Sorted by the moment each capsule opens.'
        : s.ready > 0
          ? s.ready + (s.ready === 1 ? ' capsule is' : ' capsules are') + ' ready to open.'
          : s.locked > 0
            ? s.locked + (s.locked === 1 ? ' capsule' : ' capsules') + ' held in stasis.'
            : 'Every capsule has been read.';
    }
  }

  /* ---------- card building ---------- */
  function stateLabel(c, st) {
    if (st === 'opened') return 'Opened ' + E.fmtDate(c.openedAt || c.unlockAt);
    if (st === 'ready')  return 'Unlocked ' + E.fmtDate(c.unlockAt);
    return 'Opens ' + E.fmtDate(c.unlockAt) + ' · ' + E.fmtTime(c.unlockAt);
  }

  function progressOf(c) {
    var span = Math.max(1, c.unlockAt - c.createdAt);
    return E.clamp((Date.now() - c.createdAt) / span, 0, 1);
  }

  function ariaFor(c, st) {
    if (st === 'locked') return c.title + '. Sealed capsule, opens in ' + E.fmtSpan(c.unlockAt - Date.now()) + '. Locked.';
    if (st === 'ready')  return c.title + '. Ready to open.';
    return c.title + '. Opened capsule, activate to read again.';
  }

  function build(c, index) {
    var node = tpl.content.firstElementChild.cloneNode(true);
    var st = E.store.stateOf(c);
    var mood = E.mood(c.mood);

    node.dataset.id = c.id;
    node.dataset.mood = mood.id;
    node.dataset.state = st;
    node.style.setProperty('--i', String(index));
    node.setAttribute('aria-label', ariaFor(c, st));

    E.paintSigil(E.$('.capsule__sigil', node), c.id);
    E.$('.capsule__mood span', node).textContent = mood.name;
    E.$('.capsule__title', node).textContent = c.title;
    E.$('.capsule__date', node).textContent = stateLabel(c, st);
    E.$('.capsule__badge use', node).setAttribute('href', st === 'locked' ? '#i-lock' : '#i-unlock');
    E.$('.capsule__fill', node).parentElement.style.setProperty('--p', progressOf(c).toFixed(4));

    var rec = {
      el: node,
      count: E.$('[data-count]', node),
      track: E.$('.capsule__track', node),
      date: E.$('.capsule__date', node),
      badge: E.$('.capsule__badge use', node),
      capsule: c,
      state: st
    };
    cards[c.id] = rec;
    paintCount(rec);
    wireCard(rec);
    return node;
  }

  function paintCount(rec) {
    var c = rec.capsule, st = rec.state;
    if (st === 'locked') {
      rec.count.innerHTML = E.countdownHTML(c.unlockAt - Date.now());
    } else if (st === 'ready') {
      rec.count.innerHTML = '<b>Ready to open</b>';
    } else {
      rec.count.innerHTML = '<b>Read</b><small>' + E.escapeHTML(E.fmtSpan(Date.now() - (c.openedAt || c.unlockAt))) + ' ago</small>';
    }
  }

  function wireCard(rec) {
    var node = rec.el;

    function open() {
      if (rec.state === 'locked') {
        E.toast('Still sealed — ' + E.fmtSpan(rec.capsule.unlockAt - Date.now()) + ' to go.');
        node.animate
          ? node.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' },
                          { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }],
                         { duration: E.motion.calm ? 1 : 320, easing: 'ease-in-out' })
          : null;
        return;
      }
      E.reveal.open(rec.capsule.id);
    }

    node.addEventListener('click', open);
    node.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); }
    });

    if (!E.motion.calm) {
      node.addEventListener('pointermove', function (ev) {
        var r = node.getBoundingClientRect();
        var px = (ev.clientX - r.left) / r.width;
        var py = (ev.clientY - r.top) / r.height;
        node.style.setProperty('--ry', ((px - 0.5) * 17).toFixed(2) + 'deg');
        node.style.setProperty('--rx', ((0.5 - py) * 13).toFixed(2) + 'deg');
        node.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        node.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      });
      node.addEventListener('pointerleave', function () {
        node.style.setProperty('--ry', '0deg');
        node.style.setProperty('--rx', '0deg');
      });
    }
  }

  /* ---------- list ---------- */
  function passes(c) {
    var st = E.store.stateOf(c);
    if (filter === 'all') return true;
    if (filter === 'locked') return st === 'locked';
    return st !== 'locked';
  }

  function render() {
    var all = E.store.all();
    var list = all.filter(passes);

    cards = Object.create(null);
    grid.innerHTML = '';

    var frag = document.createDocumentFragment();
    list.forEach(function (c, i) { frag.appendChild(build(c, i)); });
    grid.appendChild(frag);

    var totalEmpty = all.length === 0;
    emptyEl.hidden = !totalEmpty;
    grid.hidden = list.length === 0;
    filterEmptyEl.hidden = totalEmpty || list.length > 0;

    if (!filterEmptyEl.hidden) {
      E.$('[data-filter-empty-title]').textContent =
        filter === 'locked' ? 'Nothing is waiting' : 'Nothing has opened yet';
      E.$('[data-filter-empty-sub]').textContent =
        filter === 'locked'
          ? 'Every capsule you hold has already unlocked.'
          : 'Your capsules are all still sealed. Patience is the point.';
    }

    refreshChrome();
  }

  /* ---------- the second hand ---------- */
  function tick(now) {
    var newlyOpen = [];
    Object.keys(cards).forEach(function (id) {
      var rec = cards[id];
      var c = E.store.get(id);
      if (!c) return;
      rec.capsule = c;
      var st = E.store.stateOf(c);

      if (st !== rec.state) {
        var wasLocked = rec.state === 'locked';
        rec.state = st;
        rec.el.dataset.state = st;
        rec.el.setAttribute('aria-label', ariaFor(c, st));
        rec.badge.setAttribute('href', st === 'locked' ? '#i-lock' : '#i-unlock');
        rec.date.textContent = stateLabel(c, st);
        if (wasLocked && st === 'ready') {
          newlyOpen.push(c);
          rec.el.classList.add('just-unlocked');
          setTimeout(function () { rec.el.classList.remove('just-unlocked'); }, 1600);
        }
      }

      if (st === 'locked') {
        rec.count.innerHTML = E.countdownHTML(c.unlockAt - now);
        rec.track.style.setProperty('--p', progressOf(c).toFixed(4));
      } else if (rec.count.dataset.settled !== st) {
        paintCount(rec);
        rec.track.style.setProperty('--p', '1');
        rec.count.dataset.settled = st;
      }
    });

    if (newlyOpen.length) {
      E.atmos.flare(1.1);
      E.toast(newlyOpen.length === 1
        ? '“' + newlyOpen[0].title + '” has unlocked.'
        : newlyOpen.length + ' capsules have unlocked.');
      if (filter !== 'all') render();
    }

    refreshChrome();
  }

  /* ---------- segmented control ---------- */
  function moveThumb() {
    var on = E.$('.segmented__btn.is-on', segHost);
    if (!on || !segThumb) return;
    segThumb.style.left = on.offsetLeft + 'px';
    segThumb.style.width = on.offsetWidth + 'px';
  }

  var Vault = {
    init: function () {
      grid = E.$('#vaultGrid');
      emptyEl = E.$('#vaultEmpty');
      filterEmptyEl = E.$('#vaultFilterEmpty');
      tpl = E.$('#tpl-capsule');
      segHost = E.$('.segmented');
      segThumb = E.$('.segmented__thumb');
      subEl = E.$('[data-vault-sub]');

      segHost.addEventListener('click', function (ev) {
        var b = ev.target.closest('.segmented__btn');
        if (!b || b.dataset.filter === filter) return;
        filter = b.dataset.filter;
        E.$$('.segmented__btn', segHost).forEach(function (x) { x.classList.toggle('is-on', x === b); });
        moveThumb();
        render();
      });

      window.addEventListener('resize', moveThumb);

      E.store.subscribe(function () { render(); });
      E.onTick(tick);
      render();
      moveThumb();
      requestAnimationFrame(moveThumb);
    },

    activate: function () {
      render();
      moveThumb();
      requestAnimationFrame(moveThumb);
    },

    refreshChrome: refreshChrome,

    /* pulse a specific card — used after the seal animation lands */
    highlight: function (id) {
      var rec = cards[id];
      if (!rec) return;
      rec.el.classList.add('just-unlocked');
      rec.el.scrollIntoView({ block: 'nearest', behavior: E.motion.calm ? 'auto' : 'smooth' });
      setTimeout(function () { rec.el.classList.remove('just-unlocked'); }, 1700);
    }
  };

  E.vault = Vault;

})(window.E);
