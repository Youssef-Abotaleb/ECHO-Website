/* ══════════════════════════════════════════════════════════════
   ECHO · app — routing, chrome, keyboard, boot
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  var VIEWS = ['landing', 'compose', 'vault', 'sky'];
  var current = null;
  var navPill, menuBtn, menuPanel;
  var syncingHash = false;

  /* ---------- routing ---------- */
  function movePill() {
    if (!navPill) return;
    var on = E.$('.nav__item.is-on');
    if (!on || on.offsetParent === null) { navPill.style.opacity = '0'; return; }
    navPill.style.left = on.offsetLeft + 'px';
    navPill.style.width = on.offsetWidth + 'px';
    navPill.style.opacity = '1';
  }

  function go(view, opts) {
    if (VIEWS.indexOf(view) < 0) view = 'landing';
    if (view === current) return;
    var prev = current;
    current = view;

    E.$$('[data-screen]').forEach(function (sec) {
      sec.hidden = sec.dataset.screen !== view;
    });

    E.$$('[data-nav]').forEach(function (b) {
      var on = b.dataset.nav === view;
      b.classList.toggle('is-on', on && !b.classList.contains('brand'));
      if (b.classList.contains('nav__item') || b.classList.contains('dock__item')) {
        if (on) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      }
    });

    document.body.dataset.view = view;
    movePill();

    if (prev === 'sky') E.sky.deactivate();
    if (view === 'sky') E.sky.activate();
    if (view === 'vault') E.vault.activate();
    if (view === 'compose' && !(opts && opts.silent)) E.composer.focus();

    window.scrollTo({ top: 0, behavior: E.motion.calm ? 'auto' : 'smooth' });

    syncingHash = true;
    try { location.hash = '#/' + view; } catch (err) { /* file:// edge cases */ }
    setTimeout(function () { syncingHash = false; }, 0);

    var head = E.$('[data-screen="' + view + '"] .viewhead__title, [data-screen="' + view + '"] .display');
    if (head) E.announce(head.textContent.trim().replace(/\s+/g, ' '));
  }

  function viewFromHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    return VIEWS.indexOf(h) >= 0 ? h : null;
  }

  /* ---------- menu ---------- */
  function openMenu() {
    menuPanel.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    setTimeout(function () { var f = E.$('button', menuPanel); if (f) f.focus(); }, 40);
  }
  function closeMenu(refocus) {
    if (menuPanel.hidden) return;
    menuPanel.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    if (refocus) menuBtn.focus();
  }

  function syncMotionLabel() {
    var btn = E.$('[data-action="motion"]');
    if (!btn) return;
    var calm = E.motion.calm;
    btn.setAttribute('aria-pressed', String(calm));
    E.$('[data-motion-label]', btn).textContent = calm ? 'Motion reduced' : 'Reduce motion';
  }

  /* ---------- actions ---------- */
  function doExport() {
    var s = E.store.stats();
    if (!s.total) { E.toast('There is nothing to export yet.'); return; }
    var d = new Date();
    E.download('echo-vault-' + E.toDateInput(d) + '.json', E.store.exportJSON());
    E.toast('Vault exported — ' + s.total + (s.total === 1 ? ' capsule' : ' capsules') + '.');
  }

  function doImport() {
    var input = E.$('#importInput');
    input.value = '';
    input.click();
  }

  function handleImportFile(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var res = E.store.importJSON(String(fr.result));
      if (!res.ok) {
        E.toast(res.reason === 'quota' ? 'Not enough room to import that vault.' : 'That file is not an ECHO vault.', 'warn');
        return;
      }
      if (res.added === 0) E.toast('Those capsules are already in your vault.');
      else E.toast('Imported ' + res.added + (res.added === 1 ? ' capsule' : ' capsules') +
                   (res.skipped ? ' · ' + res.skipped + ' already here' : '') + '.');
      go('vault');
    };
    fr.onerror = function () { E.toast('That file could not be read.', 'warn'); };
    fr.readAsText(file);
  }

  function toggleMotion() {
    E.motion.override = !E.motion.calm;
    E.motion.apply();
    E.store.savePrefs({ motion: E.motion.override });
    syncMotionLabel();
    E.toast(E.motion.calm ? 'Motion reduced.' : 'Full motion restored.');
  }

  function openKeys() {
    var m = E.$('#keysModal');
    m.hidden = false;
    var release = E.trapFocus(E.$('.modal__panel', m));
    function shut() {
      m.hidden = true;
      release();
      document.removeEventListener('keydown', onKey, true);
    }
    function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); shut(); } }
    document.addEventListener('keydown', onKey, true);
    E.$$('[data-close-keys]', m).forEach(function (b) {
      b.addEventListener('click', shut, { once: true });
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    /* motion preference first — everything else reads it */
    var pref = E.store.prefs.motion;
    E.motion.override = (pref === true || pref === false) ? pref : null;
    E.motion.apply();

    document.documentElement.setAttribute('data-mood', E.store.prefs.lastMood || 'wonder');

    navPill = E.$('.nav__pill');
    menuBtn = E.$('#menuBtn');
    menuPanel = E.$('#menuPanel');

    E.atmos.init();
    E.composer.init();
    E.vault.init();
    E.seal.init();
    E.reveal.init();
    E.sky.init();

    syncMotionLabel();
    E.motion.onChange(syncMotionLabel);

    /* nav */
    document.addEventListener('click', function (ev) {
      var navBtn = ev.target.closest('[data-nav]');
      if (navBtn) { go(navBtn.dataset.nav); return; }

      var act = ev.target.closest('[data-action]');
      if (act) {
        var a = act.dataset.action;
        if (a === 'export') { closeMenu(); doExport(); }
        else if (a === 'import') { closeMenu(); doImport(); }
        else if (a === 'motion') { toggleMotion(); }
        else if (a === 'shortcuts') { closeMenu(); openKeys(); }
        else if (a === 'menu-mobile') { menuPanel.hidden ? openMenu() : closeMenu(); }
        return;
      }

      if (!menuPanel.hidden && !ev.target.closest('.menu') && !ev.target.closest('[data-action="menu-mobile"]')) closeMenu();
    });

    menuBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      menuPanel.hidden ? openMenu() : closeMenu();
    });

    E.$('#importInput').addEventListener('change', function (ev) {
      handleImportFile(ev.target.files && ev.target.files[0]);
    });

    window.addEventListener('resize', movePill);
    window.addEventListener('hashchange', function () {
      if (syncingHash) return;
      var v = viewFromHash();
      if (v) go(v);
    });

    var scrolled = false;
    window.addEventListener('scroll', function () {
      var s = window.scrollY > 8;
      if (s !== scrolled) { scrolled = s; document.body.classList.toggle('is-scrolled', s); }
    }, { passive: true });

    /* keyboard */
    document.addEventListener('keydown', function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var t = ev.target;
      var tag = (t.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable) return;
      if (!E.$('#openModal').hidden || !E.$('#confirmModal').hidden || !E.$('#keysModal').hidden) return;
      if (!E.$('#sealStage').hidden) return;

      var k = ev.key.toLowerCase();
      if (k === 'escape') { closeMenu(true); return; }
      if (k === 'n') { ev.preventDefault(); go('compose'); }
      else if (k === 'v') { ev.preventDefault(); go('vault'); }
      else if (k === 's') { ev.preventDefault(); go('sky'); }
      else if (k === 'h') { ev.preventDefault(); go('landing'); }
      else if (k === '?') { ev.preventDefault(); openKeys(); }
    });

    E.nav = { go: go, current: function () { return current; } };

    go(viewFromHash() || 'landing', { silent: true });
    movePill();
    requestAnimationFrame(movePill);
    E.vault.refreshChrome();

    /* a quiet hello, once */
    if (!E.store.prefs.seen) {
      E.store.savePrefs({ seen: true });
      setTimeout(function () {
        if (!E.store.canPersist) {
          E.toast('This browser is blocking local storage — capsules will not survive a refresh.', 'warn');
        } else {
          E.toast('Everything you write stays in this browser. Nothing leaves your device.');
        }
      }, 1600);
    } else if (!E.store.canPersist) {
      setTimeout(function () { E.toast('Local storage is unavailable — capsules will not persist.', 'warn'); }, 1200);
    }

    document.body.classList.add('is-ready');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})(window.E);
