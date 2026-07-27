/* ══════════════════════════════════════════════════════════════
   ECHO · sigil — a procedural mark, one per capsule
   Derived only from the capsule id, so a capsule always wears the
   same face. Drawn on a 12-spoke lattice across three rings.
   ══════════════════════════════════════════════════════════════ */
(function (E) {
  'use strict';

  var C = 30;                       /* centre of the 60×60 field */
  var RINGS = [9.5, 16.5, 23];
  var SPOKES = 12;

  function pt(ring, spoke) {
    var a = (spoke / SPOKES) * Math.PI * 2 - Math.PI / 2;
    return {
      x: +(C + RINGS[ring] * Math.cos(a)).toFixed(2),
      y: +(C + RINGS[ring] * Math.sin(a)).toFixed(2)
    };
  }

  E.sigil = function (id) {
    var rand = E.rng(E.hash32('sigil::' + id));
    var pick = function (n) { return Math.floor(rand() * n); };

    /* ── the spine: 4–6 lattice points, never doubling back on a spoke ── */
    var count = 4 + pick(3);
    var used = {}, nodes = [];
    var spoke = pick(SPOKES);
    for (var i = 0; i < count; i++) {
      var ring = pick(3);
      var guard = 0;
      while (used[ring + ':' + spoke] && guard++ < 12) { spoke = (spoke + 1 + pick(4)) % SPOKES; }
      used[ring + ':' + spoke] = true;
      nodes.push(pt(ring, spoke));
      spoke = (spoke + 2 + pick(5)) % SPOKES;
    }

    var d = 'M' + nodes[0].x + ' ' + nodes[0].y;
    for (var j = 1; j < nodes.length; j++) {
      var n = nodes[j];
      if (rand() < 0.34) {
        var r = (12 + pick(14)).toFixed(1);
        d += ' A' + r + ' ' + r + ' 0 0 ' + pick(2) + ' ' + n.x + ' ' + n.y;
      } else {
        d += ' L' + n.x + ' ' + n.y;
      }
    }
    if (rand() < 0.4) d += ' Z';

    var svg = '';

    /* ── outer boundary ── */
    var outer = rand();
    if (outer < 0.45) {
      svg += '<circle cx="30" cy="30" r="26" opacity=".2" stroke-dasharray="2 5"/>';
    } else if (outer < 0.8) {
      svg += '<circle cx="30" cy="30" r="26" opacity=".16"/>';
    }

    /* ── spine ── */
    svg += '<path d="' + d + '" opacity=".92"/>';

    /* ── core ── */
    var core = 3.4 + rand() * 3.6;
    svg += '<circle cx="30" cy="30" r="' + core.toFixed(1) + '" opacity=".55"/>';
    if (rand() < 0.55) svg += '<circle cx="30" cy="30" r="1.5" opacity=".95"/>';

    /* ── terminal node ── */
    var cap = nodes[nodes.length - 1];
    svg += '<circle cx="' + cap.x + '" cy="' + cap.y + '" r="2.2" opacity=".9"/>';

    /* ── ticks on the rim ── */
    var ticks = 2 + pick(3);
    for (var t = 0; t < ticks; t++) {
      var s = pick(SPOKES);
      var a = pt(2, s), b = pt(1, s);
      svg += '<path d="M' + a.x + ' ' + a.y + ' L' + b.x + ' ' + b.y + '" opacity=".3"/>';
    }

    return svg;
  };

  /* paint a sigil into an <svg> element */
  E.paintSigil = function (svgEl, id) {
    if (!svgEl) return;
    svgEl.setAttribute('viewBox', '0 0 60 60');
    svgEl.innerHTML = E.sigil(id);
  };

})(window.E);
