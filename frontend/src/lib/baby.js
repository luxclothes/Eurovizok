/*
 * Малює товари в SVG: коляски, ліжечка, комоди, автокрісла, стільчики для годування, ванночки.
 * KWDevice(palette, kind, label, view): kind на кшталт 'stroller-pram', 'crib-oval', 'carseat-infant'.
 * Коли в catalog.json з'являться справжні фото (images), сайт покаже їх замість малюнків.
 */
(function (root) {
  'use strict';
  var HEX = /^#[0-9a-f]{6}$/i;
  var uid = 0;

  function col(c, d) { return HEX.test(c || '') ? c : d; }
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    var ch = function (v) { return Math.round((t - v) * p + v); };
    return '#' + ((1 << 24) + (ch(n >> 16) << 16) + (ch((n >> 8) & 255) << 8) + ch(n & 255)).toString(16).slice(1);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function svg(label, inner) {
    return '<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg"' +
      (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true" focusable="false"') + '>' + inner + '</svg>';
  }
  function rect(x, y, w, h, rx, fill, extra) {
    return '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(w) + '" height="' + r1(h) + '" rx="' + r1(rx) + '" fill="' + fill + '"' + (extra || '') + '/>';
  }
  function circ(cx, cy, r, fill, extra) { return '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(r) + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function line(d, stroke, w, extra) { return '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '/>'; }
  function shadow(cx, cy, rx) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + r1(rx) + '" ry="8" fill="#4a2c5e" opacity=".12"/>'; }
  function heart(x, y, s, fill) {
    return '<path d="M5 9C2 6.7 0 5 0 2.8 0 1.2 1.2 0 2.7 0 3.6 0 4.5.5 5 1.3 5.5.5 6.4 0 7.3 0 8.8 0 10 1.2 10 2.8 10 5 8 6.7 5 9Z" fill="' + fill + '" transform="translate(' + r1(x) + ' ' + r1(y) + ') scale(' + r1(s / 10) + ')"/>';
  }
  function pal(p) {
    p = p || {};
    var body = col(p.body, '#f6a9c3');
    return { body: body, panel: col(p.panel, shade(body, 0.55)), accent: col(p.accent, '#3b3346'), dark: shade(body, -0.22), light: shade(body, 0.3) };
  }
  // Колесо з класом whl, щоб на першому екрані його можна було крутити
  function wheel(cx, cy, r, c) {
    var o = '<g class="whl">' + circ(cx, cy, r, c.accent) + circ(cx, cy, r * 0.66, '#fff') + circ(cx, cy, r * 0.5, shade(c.accent, 0.82));
    for (var i = 0; i < 6; i++) {
      var a = i * Math.PI / 3;
      o += line('M' + r1(cx) + ' ' + r1(cy) + 'L' + r1(cx + Math.cos(a) * r * 0.62) + ' ' + r1(cy + Math.sin(a) * r * 0.62), shade(c.accent, 0.4), 2.2);
    }
    return o + circ(cx, cy, r * 0.16, c.accent) + '</g>';
  }

  // ---------- Коляска ----------
  function stroller(c, view, v) {
    var o = shadow(200, 272, 150);
    if (view === 'folded') {
      o = shadow(200, 272, 100);
      o += line('M140 250L250 90', c.accent, 9) + line('M250 90L276 80', c.accent, 12);
      o += rect(150, 120, 120, 110, 26, c.body) + rect(164, 134, 92, 60, 18, c.panel);
      o += heart(198, 200, 22, c.dark);
      o += wheel(150, 248, 22, c) + wheel(262, 248, 22, c);
      return o;
    }
    var cane = v === 'cane', walk = v === 'walk' || cane;
    var rR = cane ? 20 : walk ? 26 : 34, fR = cane ? 18 : walk ? 22 : 27;
    var ry = 268 - rR, fy = 268 - fR;
    // рама й ручка
    o += line('M128 ' + ry + 'L182 ' + (walk ? 196 : 206) + 'L292 ' + fy, c.accent, 7);
    o += line('M182 ' + (walk ? 196 : 206) + 'L104 64', c.accent, 7) + line('M96 58L112 70', c.accent, 14);
    if (!cane) o += rect(160, ry - 26, 118, 16, 6, shade(c.accent, 0.25)) + line('M168 ' + (ry - 26) + 'L176 ' + (ry - 10) + 'M268 ' + (ry - 26) + 'L262 ' + (ry - 10), shade(c.accent, 0.2), 3);
    if (walk) {
      // прогулянковий блок: спинка, сидіння, підніжка, бампер
      o += '<path d="M150 98Q138 160 162 196H256Q268 196 270 206L282 232H300L286 196Q280 176 254 176H190Q172 176 176 120Z" fill="' + c.body + '"/>';
      o += '<path d="M160 112Q154 160 172 184H248" fill="none" stroke="' + c.panel + '" stroke-width="6" stroke-linecap="round"/>';
      o += line('M200 150Q250 140 286 156', c.accent, 6);
      o += '<path d="M138 102A86 86 0 0 1 252 86L238 110A62 62 0 0 0 156 120Z" fill="' + c.dark + '"/>';
      o += line('M164 96L172 116M196 86L198 108M226 84L220 106', shade(c.dark, -0.15), 2.5);
    } else {
      // люлька й капюшон
      o += '<path d="M118 132Q118 198 176 198H272Q326 198 330 140V132Z" fill="' + c.body + '"/>';
      o += rect(114, 124, 220, 16, 8, c.panel);
      o += '<path d="M212 126A64 64 0 0 1 336 120L330 132H218Z" fill="' + c.dark + '"/>';
      o += '<path d="M226 128A52 52 0 0 1 310 86M250 128A44 44 0 0 1 318 98" fill="none" stroke="' + shade(c.dark, -0.15) + '" stroke-width="2.5"/>';
      o += heart(150, 158, 18, c.panel);
      if (v === 'set') o += rect(286, 168, 38, 24, 10, shade(c.body, -0.12)) + line('M290 168Q305 150 320 168', c.accent, 3);
    }
    o += wheel(128, ry, rR, c) + wheel(292, fy, fR, c);
    return o;
  }

  // ---------- Ліжечко ----------
  function crib(c, view, v) {
    var o = shadow(200, 272, 160);
    if (view === 'top') {
      o = '';
      var ov = v === 'oval';
      o += ov ? '<ellipse cx="200" cy="150" rx="170" ry="110" fill="' + c.body + '"/><ellipse cx="200" cy="150" rx="154" ry="94" fill="#fff"/>'
        : rect(36, 46, 328, 208, 20, c.body) + rect(50, 60, 300, 180, 14, '#fff');
      o += rect(ov ? 76 : 66, 100, 80, 100, 22, c.panel);
      o += '<path d="M168 110H320Q330 110 330 120V190Q330 200 320 200H168Z" fill="' + shade(c.panel, 0.4) + '" opacity=".9"/>';
      for (var s = 0; s < 6; s++) o += heart(196 + (s % 3) * 40, 130 + Math.floor(s / 3) * 36, 14, c.light);
      o += circ(118, 150, 14, '#ffd56b') + circ(112, 146, 2.2, '#4a2c5e') + circ(124, 146, 2.2, '#4a2c5e') + line('M112 156Q118 161 124 156', '#4a2c5e', 2);
      return o;
    }
    var side = v === 'side', oval = v === 'oval';
    var x0 = 64, x1 = 336, top = side ? 120 : 92, bot = 222;
    if (oval) {
      o += '<path d="M70 222V150Q70 92 130 92H270Q330 92 330 150V222Z" fill="none" stroke="' + c.body + '" stroke-width="12"/>';
      for (var i = 0; i < 13; i++) { var x = 96 + i * 17.5; o += line('M' + r1(x) + ' ' + (x < 120 || x > 280 ? 120 : 100) + 'V218', c.body, 6); }
    } else {
      o += rect(x0 - 14, top - 30, 24, bot - top + 60, 10, c.body) + rect(x1 - 10, top - 30, 24, bot - top + 60, 10, c.body);
      o += '<path d="M' + (x0 - 14) + ' ' + (top - 18) + 'Q' + (x0 - 2) + ' ' + (top - 48) + ' ' + (x0 + 10) + ' ' + (top - 18) + 'Z" fill="' + c.body + '"/>';
      o += '<path d="M' + (x1 - 10) + ' ' + (top - 18) + 'Q' + (x1 + 2) + ' ' + (top - 48) + ' ' + (x1 + 14) + ' ' + (top - 18) + 'Z" fill="' + c.body + '"/>';
      o += rect(x0, top, x1 - x0, 10, 5, c.body);
      if (side) o += rect(x0 + 6, top + 12, x1 - x0 - 12, bot - top - 26, 8, c.panel, ' opacity=".85"') + '<path d="M' + (x0 + 16) + ' ' + (top + 24) + 'H' + (x1 - 16) + '" stroke="#fff" stroke-width="2" stroke-dasharray="4 6"/>';
      else for (var k = 0; k < 12; k++) o += line('M' + r1(x0 + 18 + k * 21.5) + ' ' + (top + 8) + 'V' + (bot - 8), c.body, 6);
    }
    o += rect(70, bot - 34, 260, 22, 10, c.panel);
    o += rect(66, bot - 12, 268, 12, 5, c.dark);
    if (v === 'pendulum') {
      o += line('M110 ' + bot + 'Q200 ' + (bot + 34) + ' 290 ' + bot, c.dark, 8);
      o += rect(84, 250, 232, 12, 6, c.dark);
    } else {
      o += rect(70, bot, 14, 40, 5, c.dark) + rect(316, bot, 14, 40, 5, c.dark);
      if (!side) o += circ(77, 262, 7, c.accent) + circ(323, 262, 7, c.accent);
    }
    // іграшка-мобіль
    if (view !== 'plain') {
      o += line('M200 ' + (top - 34) + 'V' + (top - 8), c.accent, 2) + line('M170 ' + (top - 34) + 'H230', c.accent, 3);
      o += '<path d="M170 ' + (top - 34) + 'V' + (top - 22) + 'M230 ' + (top - 34) + 'V' + (top - 22) + '" stroke="' + c.accent + '" stroke-width="2"/>';
      o += heart(162, top - 22, 16, '#ff8fb8') + circ(230, top - 15, 7, '#ffd56b') + '<path d="M196 ' + (top - 10) + 'l4 -8 4 8z" fill="#8fd9c4"/>';
    }
    return o;
  }

  // ---------- Комод ----------
  function dresser(c, view, v) {
    var n = v === '5' ? 5 : 4, o = shadow(200, 272, 140);
    var x0 = 80, w = 240, y0 = 82, h = 176;
    if (v !== '5') o += rect(x0 - 8, y0 - 30, w + 16, 30, 10, c.body) + rect(x0 + 4, y0 - 24, w - 8, 20, 9, c.panel) + line('M' + (x0 + 20) + ' ' + (y0 - 14) + 'H' + (x0 + w - 20), '#fff', 2, ' stroke-dasharray="3 6"');
    o += rect(x0 - 6, y0 - 6, w + 12, 12, 5, c.dark);
    o += rect(x0, y0, w, h, 8, c.body);
    var dh = (h - 12) / n;
    for (var i = 0; i < n; i++) {
      var y = y0 + 6 + i * dh;
      var open = view === 'open' && i === 1;
      if (open) {
        o += rect(x0 - 16, y + 4, w + 32, dh - 4, 6, shade(c.body, -0.08));
        o += rect(x0 - 4, y - 8, w + 8, 14, 5, '#fff') + heart(x0 + 40, y - 10, 16, '#ff8fb8') + rect(x0 + 80, y - 12, 50, 12, 5, '#a8dccb') + rect(x0 + 140, y - 10, 40, 10, 5, '#ffd56b');
        o += circ(200, y + dh / 2 + 2, 6, c.accent);
      } else {
        o += rect(x0 + 8, y + 2, w - 16, dh - 6, 6, c.panel);
        o += circ(200, y + dh / 2 - 1, 6, c.accent);
      }
    }
    o += rect(x0 + 8, y0 + h, 16, 14, 4, c.dark) + rect(x0 + w - 24, y0 + h, 16, 14, 4, c.dark);
    return o;
  }

  // ---------- Автокрісло ----------
  function carseat(c, view, v) {
    var o = shadow(200, 272, 120);
    if (view === 'front') {
      o += rect(120, 48, 160, 210, 50, c.body) + rect(140, 64, 120, 150, 36, c.panel);
      o += rect(136, 214, 128, 44, 18, c.dark);
      o += line('M170 110V200M230 110V200', c.accent, 6) + rect(186, 168, 28, 22, 6, '#e14d5a');
      o += circ(200, 96, 4, c.accent);
      if (v === 'swivel') o += rect(110, 252, 180, 16, 8, c.accent);
      return o;
    }
    if (v === 'infant') {
      o += line('M110 150Q200 30 300 150', c.accent, 10);
      o += '<path d="M92 160Q100 248 190 252H280Q314 252 310 210L300 160Z" fill="' + c.body + '"/>';
      o += '<path d="M110 166Q120 230 190 236H272Q292 236 292 214L286 176Z" fill="' + c.panel + '"/>';
      o += '<path d="M240 162A60 60 0 0 1 320 120L316 168Z" fill="' + c.dark + '"/>';
      o += circ(108, 160, 12, c.accent) + circ(296, 160, 12, c.accent);
      o += rect(110, 252, 200, 14, 7, c.dark);
      return o;
    }
    if (v === 'booster') {
      o += '<path d="M110 196Q110 172 134 172H280Q300 172 300 196V250H110Z" fill="' + c.body + '"/>';
      o += rect(126, 186, 158, 34, 14, c.panel) + rect(104, 168, 36, 30, 12, c.dark) + rect(270, 168, 36, 30, 12, c.dark);
      return o;
    }
    // крісло з високою спинкою (поворотне або «росте з дитиною»)
    o += '<path d="M150 40Q120 40 122 76L132 208Q134 232 160 236H286Q306 236 304 214L298 190Q294 170 268 170H190L196 76Q198 40 150 40Z" fill="' + c.body + '"/>';
    o += '<path d="M152 58Q136 58 138 80L146 196Q148 216 168 218H276Q288 218 286 204L282 192H184L188 80Q188 58 152 58Z" fill="' + c.panel + '"/>';
    o += rect(128, 58, 22, 70, 10, c.dark);
    o += line('M168 110L250 196', c.accent, 6) + rect(240, 184, 22, 18, 5, '#e14d5a');
    o += rect(124, 236, 190, 22, 10, v === 'swivel' ? c.accent : c.dark);
    if (v === 'swivel') o += '<path d="M330 228A20 20 0 1 0 330 266" fill="none" stroke="' + c.accent + '" stroke-width="4"/><path d="M324 262l8 6 2-10z" fill="' + c.accent + '"/>';
    return o;
  }

  // ---------- Стільчик для годування ----------
  function highchair(c, view, v) {
    var o = shadow(200, 272, 110), wood = v === 'wood';
    if (view === 'low') {
      o += rect(140, 150, 110, 70, 18, c.body) + rect(150, 112, 90, 50, 18, c.body) + rect(160, 122, 70, 36, 12, c.panel);
      o += rect(120, 140, 70, 14, 7, c.panel);
      o += line('M150 220L134 266M240 220L256 266M160 220L172 266M230 220L218 266', wood ? c.dark : c.accent, 7);
      return o;
    }
    if (wood) {
      o += line('M150 270L170 60M250 270L230 60', c.dark, 12) + line('M160 166H240M156 214H244M150 262H250', c.dark, 8);
      o += rect(158, 70, 84, 70, 12, c.body) + rect(160, 140, 82, 16, 6, c.body) + rect(120, 128, 70, 12, 6, c.panel);
      return o;
    }
    // пластиковий / складний: ноги буквою А
    o += line('M150 268L188 150M250 268L212 150M200 268L200 160', c.accent, 8);
    o += '<path d="M150 80Q150 54 176 54H226Q252 54 252 80V160Q252 176 236 176H168Q150 176 150 160Z" fill="' + c.body + '"/>';
    o += rect(164, 70, 74, 76, 16, c.panel);
    o += rect(108, 138, 92, 14, 7, c.panel, ' stroke="' + c.dark + '" stroke-width="2"');
    o += rect(176, 176, 50, 16, 6, c.dark);
    if (v === 'fold') o += circ(200, 214, 10, c.dark) + circ(200, 214, 4, '#fff');
    o += heart(190, 96, 20, c.light);
    return o;
  }

  // ---------- Ванночка ----------
  function bath(c, view, v) {
    var o = shadow(200, 272, 150);
    if (view === 'top') {
      o = '<ellipse cx="200" cy="150" rx="170" ry="96" fill="' + c.body + '"/><ellipse cx="200" cy="150" rx="150" ry="78" fill="' + c.panel + '"/>';
      o += '<ellipse cx="200" cy="154" rx="128" ry="60" fill="#bfe8ff" opacity=".85"/>';
      if (v === 'mini') o += '<path d="M90 150Q100 110 150 112H220Q240 112 240 130V170Q240 188 220 188H150Q100 190 90 150Z" fill="' + shade(c.body, 0.35) + '"/>';
      o += circ(140, 128, 10, '#fff', ' opacity=".7"') + circ(260, 172, 7, '#fff', ' opacity=".7"') + circ(290, 136, 5, '#fff', ' opacity=".7"');
      o += '<path d="M268 120q10-14 22 0q-4 10-11 10q-7 0-11-10z" fill="#ffd56b"/>' + circ(286, 116, 3, '#ff8a3d');
      return o;
    }
    var stand = v === 'stand', fold = v === 'fold';
    var y0 = stand ? 96 : 134;
    if (stand) o += line('M110 266L170 160M290 266L230 160M110 266L290 160M290 266L110 160', c.accent, 6);
    o += '<path d="M60 ' + y0 + 'H340L314 ' + (y0 + 74) + 'Q308 ' + (y0 + 88) + ' 290 ' + (y0 + 88) + 'H110Q92 ' + (y0 + 88) + ' 86 ' + (y0 + 74) + 'Z" fill="' + c.body + '"/>';
    o += rect(54, y0 - 8, 292, 16, 8, c.dark);
    if (fold) for (var i = 1; i < 4; i++) o += line('M' + (66 + i * 6) + ' ' + (y0 + 18 * i) + 'H' + (334 - i * 6), shade(c.body, -0.1), 3);
    o += '<path d="M270 ' + (y0 - 22) + 'q12-16 26 0q-5 11-13 11q-8 0-13-11z" fill="#ffd56b"/>' + circ(290, y0 - 27, 3.5, '#ff8a3d') + circ(281, y0 - 25, 1.8, '#4a2c5e');
    o += circ(110, y0 - 16, 9, '#bfe8ff') + circ(130, y0 - 30, 6, '#bfe8ff') + circ(96, y0 - 36, 5, '#bfe8ff');
    if (fold || v === 'mini') o += rect(286, y0 + 26, 34, 16, 8, '#fff') + '<text x="303" y="' + (y0 + 38) + '" font-family="Nunito, system-ui, sans-serif" font-size="10" font-weight="800" text-anchor="middle" fill="' + c.accent + '">37°</text>';
    if (!stand) o += rect(100, y0 + 88, 30, 10, 5, c.dark) + rect(270, y0 + 88, 30, 10, 5, c.dark);
    return o;
  }

  var VIEWS = {
    stroller: [['side', 'збоку'], ['folded', 'складена']],
    crib: [['front', 'спереду'], ['top', 'згори'], ['plain', 'без іграшки']],
    dresser: [['front', 'спереду'], ['open', 'з відкритою шухлядою']],
    carseat: [['side', 'збоку'], ['front', 'спереду']],
    highchair: [['side', 'високий'], ['low', 'низький режим']],
    bath: [['side', 'збоку'], ['top', 'згори']],
  };
  var DRAW = { stroller: stroller, crib: crib, dresser: dresser, carseat: carseat, highchair: highchair, bath: bath };

  function KWDevice(palette, kind, label, view) {
    var parts = String(kind || 'stroller-pram').split('-');
    var base = DRAW[parts[0]] ? parts[0] : 'stroller';
    var c = pal(palette);
    uid++;
    view = view || VIEWS[base][0][0];
    return svg(label, DRAW[base](c, view, parts[1] || ''));
  }
  KWDevice.viewsFor = function (kind) { return VIEWS[String(kind || '').split('-')[0]] || VIEWS.stroller; };
  root.KWDevice = KWDevice;
})(typeof self !== 'undefined' ? self : this);
