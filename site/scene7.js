/* The night shift. A scene drawn by code, one pixel at a time: no image, no dependency, nothing minified.
   True things in it: the moon is at today's phase, the sky follows your clock (try ?hour=20),
   and the tally above each flag counts who really came. Click anywhere to give an order. */
(function () {
  "use strict";
  var cv = document.getElementById("scene"); if (!cv || !cv.getContext) return;
  var host = cv.parentElement, hero = document.querySelector(".hero"), cx = cv.getContext("2d");
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var C = { night: "#0e121c", deep: "#141a2c", slate: "#1d2742", violet: "#3a3358", plum: "#5b3d5e", ember: "#b5593f", dusk: "#e0874f",
    hot: "#ff8f52", sun: "#ffc977", cream: "#f1ead9", teal: "#6fe3cc", wall: "#232b45", rim: "#4b5578", steel: "#3b4466", wood: "#8a6248" };
  var COLS = [C.teal, C.hot, C.sun, "#c9b8ff", C.cream, "#8fd0ff", "#ff9fb0", "#b8e08a", "#e0874f"];
  var BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bay(x, y) { return (BAY[(y & 3) * 4 + (x & 3)] + .5) / 16; }
  function R(i) { var v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  function noise(x) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return R(i) * (1 - f) + R(i + 1) * f; }
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c.getContext("2d"); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var FONT = { a: "010101111101101", b: "110101110101110", c: "011100100100011", d: "110101101101110", e: "111100110100111", f: "111100110100100",
    g: "011100101101011", h: "101101111101101", i: "111010010010111", j: "001001001101010", k: "101101110101101", l: "100100100100111",
    m: "101111111101101", n: "110101101101101", o: "010101101101010", p: "110101110100100", q: "010101101110011", r: "110101110101101",
    s: "011100010001110", t: "111010010010010", u: "101101101101111", v: "101101101101010", w: "101101111111101", x: "101101010101101",
    y: "101101010010010", z: "111001010100111", 0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110",
    4: "101101111001001", 5: "111100110001110", 6: "011100111101111", 7: "111001010010010", 8: "111101111101111", 9: "111101111001110",
    "/": "001001010100100", "?": "110001010000010", "-": "000000111000000", ".": "000000000000010" };

  var W = 0, H = 0, u = 1, G = 0, TX = 0, scale = 2, portrait = false, flip = false, glow = 1;
  var sky, far, clouds, near, ground = [], tw = [], bulbs = [], ant, chim, hook, pileX, doorX;
  var agents = [], beacons = [], seed = 7, simT = 0, ordered = false, mouse = null, sprites = {};
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  function gy(x) { return ground[clamp(Math.round(x), 0, W - 1)]; }

  function rect(k, x, y, w, h, c) { k.fillStyle = c; k.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
  function line(k, x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; k.fillStyle = c;
    for (var i = 0; i <= n; i++) k.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1);
  }
  /* light: a dithered disc, four levels, added to what it falls on */
  function sprite(r, col) {
    var key = r + col; if (sprites[key]) return sprites[key];
    var k = mk(r * 2 + 1, r * 2 + 1), c = rgb(col), id = k.createImageData(r * 2 + 1, r * 2 + 1), d = id.data;
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) {
      var a = 1 - Math.sqrt(x * x + y * y) / r; if (a <= 0) continue;
      var o = ((y + r) * (r * 2 + 1) + x + r) * 4, lv = Math.floor(a * a * 4 + bay(x + 64, y + 64)) / 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = lv * 105;
    }
    k.putImageData(id, 0, 0); return (sprites[key] = k.canvas);
  }
  function light(k, x, y, r, col) { r = Math.max(2, Math.round(r)); k.globalCompositeOperation = "lighter"; k.drawImage(sprite(r, col), Math.round(x) - r, Math.round(y) - r); k.globalCompositeOperation = "source-over"; }

  function moonPhase() { return ((Date.now() / 86400000 + 2440587.5 - 2451550.1) / 29.530588853) % 1; }

  function paintSky() {
    var k = sky = mk(W, H), id = k.createImageData(W, H), d = id.data, x, y, i;
    var ramp = [C.night, C.deep, C.slate, C.violet, C.plum, C.ember, C.dusk].map(rgb), top = (ramp.length - 1) * (.5 + .5 * glow);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var t = Math.min(1, y / G), c = ramp[Math.min(ramp.length - 1, Math.floor(Math.pow(t, 2.3 - 1.1 * glow) * top + bay(x, y)))], o = (y * W + x) * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    k.putImageData(id, 0, 0); tw = [];
    for (i = 0; i < W * G / 150; i++) {
      x = Math.floor(R(i * 3 + 1) * W); y = Math.floor(R(i * 3 + 2) * G * .8); var b = R(i * 3 + 3);
      if (b < y / G * 1.15 * (.4 + glow * .6)) continue;
      rect(k, x, y, 1, 1, b > .9 ? C.cream : b > .6 ? "#8f9ac0" : "#4b587f");
      if (b > .9) { tw.push({ x: x, y: y }); if (b > .97) { rect(k, x - 1, y, 3, 1, "#8f9ac0"); rect(k, x, y - 1, 1, 3, "#8f9ac0"); rect(k, x, y, 1, 1, C.cream); } }
    }
    /* the moon, at its real phase today */
    var ph = moonPhase(), r = Math.round(4.6 * u), mx = Math.round(W * (portrait ? (flip ? .78 : .22) : .5)), my = Math.round(H * (portrait ? .58 : .2)), cs = Math.cos(2 * Math.PI * ph);
    light(k, mx, my, r * 3.2, "#8f7fb0");
    for (y = -r; y <= r; y++) { var hw = Math.sqrt(r * r - y * y); for (x = -Math.round(hw); x <= Math.round(hw); x++) {
      var lit = ph < .5 ? x > hw * cs : x < -hw * cs;
      rect(k, mx + x, my + y, 1, 1, lit ? (R(x * 31 + y * 17) < .14 ? "#d3c8ae" : C.cream) : "#27304d");
    } }
  }

  function paintFar() {
    var k = far = mk(W, H), x, y;
    for (x = 0; x < W; x++) {
      y = Math.round(G - (9 + 14 * noise(x * .022 + 7) + 3 * noise(x * .11)) * u);
      rect(k, x, y, 1, H - y, "#463a5f"); if (noise(x * .2) > .45) rect(k, x, y, 1, 1, "#6b5373");
      for (var j = y + 3; j < G; j += 3) if (R(x * 9 + j) < .1) rect(k, x, j, 1, 1, "#52446a");
    }
    for (x = 0; x < W; x++) {
      y = Math.round(G - (4 + 8 * noise(x * .035 + 40) + 2 * noise(x * .17)) * u);
      rect(k, x, y, 1, H - y, "#2b2948"); if (noise(x * .3 + 3) > .6) rect(k, x, y, 1, 1, "#3d375c");
    }
    /* a far village, a handful of lit windows */
    var vx = Math.round(W * (portrait ? .2 : .36));
    for (var i = 0; i < 7; i++) rect(k, vx + Math.round((R(i + 60) - .5) * 14 * u), G - Math.round((2 + R(i + 70) * 4) * u), 1, 1, i % 3 ? C.sun : C.hot);
    k = clouds = mk(W, H);
    for (i = 0; i < Math.ceil(W / 12); i++) {
      var cxp = R(i + 90) * W, cyp = G - (1 + R(i + 91) * 10) * u, len = (8 + R(i + 92) * 24) * u, th = Math.round(1 + R(i + 93) * 2.4 * u);
      for (var r = 0; r <= th; r++) {
        var wr = len * (.4 + .6 * r / th), col = r === 0 ? (glow > .5 ? "#9a6470" : "#5d5484") : r === th ? "#3a3358" : "#4a3f66";
        rect(k, cxp - wr / 2 + R(i + r) * 2, cyp + r, wr, 1, col); rect(k, cxp - wr / 2 - W + R(i + r) * 2, cyp + r, wr, 1, col);
      }
    }
  }

  function paintNear() {
    var k = near = mk(W, H), x, y, i, lights = [];
    for (x = 0; x < W; x++) ground[x] = Math.abs(x - TX) < 15 * u ? G : G + Math.round((noise(x * .05) - .5) * 3 * u + (noise(x * .31) - .5) * 1.4);
    /* props along the plateau: the wider the screen, the more of them */
    for (x = 6 * u, i = 0; x < W - 3; x += (20 + R(i + 200) * 20) * u, i++) {
      if (Math.abs(x - TX) < 30 * u || x > TX && x < TX + 36 * u) continue;
      var kind = Math.floor(R(i + 210) * 5), g = gy(x), px = Math.round(x);
      if (kind === 0) { rect(k, px, g - 9 * u, 1, 9 * u, C.steel); rect(k, px, g - 9 * u, 3, 1, C.steel); rect(k, px + 2, g - 9 * u + 1, 1, 1, C.sun); lights.push([px + 2, g - 9 * u + 2, 7 * u, C.sun]); }
      else if (kind === 1) { rect(k, px, g - 3, 3, 3, C.wood); rect(k, px + 4, g - 3, 3, 3, "#6b4a3a"); rect(k, px + 2, g - 6, 3, 3, C.wood); rect(k, px, g - 3, 3, 1, "#b5805c"); rect(k, px + 2, g - 6, 3, 1, "#b5805c"); }
      else if (kind === 2) { rect(k, px, g - 7 * u, 1, 7 * u, C.steel); rect(k, px - 2, g - 6 * u, 5, 1, C.steel); rect(k, px - 1, g - 4.5 * u, 3, 1, C.steel); rect(k, px, g - 7 * u - 1, 1, 1, C.teal); }
      else if (kind === 3) { line(k, px, g, px + 1, g - 7 * u, "#1a1f33"); line(k, px + 1, g - 4 * u, px + 4, g - 7 * u, "#1a1f33"); line(k, px, g - 5 * u, px - 3, g - 8 * u, "#1a1f33"); line(k, px + 1, g - 7 * u, px + 2, g - 10 * u, "#1a1f33"); }
      else { rect(k, px, g - 2, 5, 2, "#1a1f33"); rect(k, px + 1, g - 3, 3, 1, "#1a1f33"); rect(k, px + 1, g - 3, 2, 1, C.steel); }
    }
    /* the tower: a little too complicated */
    var y0 = G, tops = [], m, w, x0, mh;
    for (m = 0; m < 4; m++) {
      mh = Math.round((9 + R(m + 20) * 4) * u); w = Math.round((18 - m * 2.8) * u); x0 = Math.round(TX - w / 2 + (R(m + 30) - .5) * 4 * u); y0 -= mh;
      rect(k, x0, y0, w, mh, C.wall); rect(k, x0, y0, 2, mh, "#2f3958"); rect(k, x0 + w - 2, y0, 2, mh, "#171c2c"); rect(k, x0 - 1, y0, w + 2, 1, C.steel);
      for (i = x0 + 2; i < x0 + w - 2; i += 3) rect(k, i, y0 + 2, 1, 1, "#2f3958");
      for (y = y0 + 4; y < y0 + mh - 2; y += 4) for (x = x0 + 3; x < x0 + w - 4; x += 4) {
        var q = R(x * 13 + y * 7 + m); if (q < .2 || (m === 0 && Math.abs(x - TX) < 3 * u)) continue;
        rect(k, x, y, 2, 2, q > .5 ? (q > .86 ? C.hot : C.sun) : "#141a2c"); if (q > .5) { rect(k, x, y + 2, 2, 1, "#171c2c"); if (q > .72) lights.push([x + 1, y + 1, 4 * u, C.sun]); }
      }
      tops.push({ x: x0, y: y0, w: w });
    }
    doorX = TX; rect(k, TX - 2 * u, G - 6 * u, 4 * u, 6 * u, "#141a2c"); rect(k, TX - 2 * u + 1, G - 6 * u + 1, 4 * u - 2, 6 * u - 1, C.ember); rect(k, TX - 1, G - 4 * u, 2, 4 * u, C.sun); lights.push([TX, G - 3 * u, 9 * u, C.hot]);
    var t3 = tops[3], t2 = tops[2], t1 = tops[1], t0 = tops[0];
    /* tank, mast, dish */
    for (i = 0; i < 3 * u; i++) rect(k, t3.x + 2 + (i < 1 ? 1 : 0), t3.y - 3 * u + i, t3.w * .5 - (i < 1 ? 2 : 0), 1, i < 1 ? C.rim : C.steel);
    var mxp = t3.x + t3.w - 3; rect(k, mxp, t3.y - 13 * u, 1, 13 * u, C.steel); rect(k, mxp - 2, t3.y - 9 * u, 5, 1, C.steel); rect(k, mxp - 1, t3.y - 6 * u, 3, 1, C.steel);
    rect(k, mxp - 5, t3.y - 4 * u, 3, 2, C.rim); rect(k, mxp - 6, t3.y - 4 * u - 1, 1, 3, C.rim); ant = { x: mxp, y: Math.round(t3.y - 13 * u) - 1 };
    /* crane */
    var cy0 = t2.y - 3 * u, ce = t2.x - 15 * u; rect(k, t2.x + 2, cy0, 1, 3 * u, C.steel); line(k, t2.x + 6 * u, cy0, ce, cy0, C.rim); line(k, t2.x + 2, cy0 - 3 * u, ce, cy0, C.steel); rect(k, t2.x + 2, cy0 - 3 * u, 1, 3 * u, C.steel);
    hook = { x: Math.round(ce) + 1, y: Math.round(cy0) + 1 };
    /* scaffolding */
    var sx0 = t0.x - 2, lv;
    for (i = 0; i < 3; i++) rect(k, sx0 - i * 4 * u, t1.y + (i === 2 ? 5 * u : 0), 1, G - t1.y - (i === 2 ? 5 * u : 0), "#4a4366");
    for (lv = G - 5 * u, i = 0; lv > t1.y; lv -= 5 * u, i++) { rect(k, sx0 - 8 * u, lv, 8 * u, 1, "#6b5373"); line(k, sx0 - (i % 2 ? 8 : 4) * u, lv, sx0 - (i % 2 ? 4 : 0) * u, lv + 5 * u, "#3a3358"); }
    /* pipe, chimney */
    var pxr = t1.x + t1.w; rect(k, pxr, t1.y + 4 * u, 4 * u, 1, C.steel); rect(k, pxr + 4 * u, t1.y + 4 * u, 1, G - t1.y - 4 * u, C.steel); rect(k, pxr + 4 * u - 1, t1.y + 9 * u, 3, 1, C.rim); rect(k, pxr + 4 * u - 1, G - 4 * u, 3, 2, C.hot);
    rect(k, t2.x + t2.w - 3 * u, t2.y - 5 * u, 2 * u, 5 * u, "#2f3958"); rect(k, t2.x + t2.w - 3 * u - 1, t2.y - 5 * u, 2 * u + 2, 1, C.rim); chim = { x: t2.x + t2.w - 2 * u, y: t2.y - 5 * u };
    /* a string of lanterns down to a pole */
    var plx = Math.round(TX - 36 * u), ply = Math.round(gy(plx) - 15 * u), ax = t3.x, ay = t3.y, n = Math.round(Math.abs(ax - plx)); bulbs = [];
    rect(k, plx, ply, 1, gy(plx) - ply, C.steel);
    for (i = 0; i <= n; i++) { var tt = i / n, bx = Math.round(plx + (ax - plx) * tt), by = Math.round(ply + (ay - ply) * tt + Math.sin(Math.PI * tt) * 6 * u);
      rect(k, bx, by, 1, 1, C.steel); if (i % Math.round(4.5 * u) === Math.round(2 * u)) { var bc = [C.sun, C.hot, C.sun, C.teal][bulbs.length % 4]; rect(k, bx, by + 1, 1, 2, bc); lights.push([bx, by + 2, 4.5 * u, bc]); bulbs.push({ x: bx, y: by + 1 }); } }
    /* workbench and the stock of crates */
    var wb = Math.round(TX - 19 * u), wg = gy(wb); rect(k, wb, wg - 4 * u, 8 * u, 1, C.wood); rect(k, wb + 1, wg - 4 * u, 1, 4 * u, "#6b4a3a"); rect(k, wb + 8 * u - 2, wg - 4 * u, 1, 4 * u, "#6b4a3a");
    rect(k, wb + 2, wg - 4 * u - 3, 1, 3, C.steel); rect(k, wb + 2, wg - 4 * u - 4, 2, 1, C.hot); lights.push([wb + 3, wg - 4 * u - 2, 7 * u, C.hot]); rect(k, wb + 5, wg - 4 * u - 2, 3, 2, C.rim);
    pileX = Math.round(TX - 27 * u); var pg = gy(pileX);
    for (i = 0; i < 6; i++) { var cxx = pileX - 4 + (i % 3) * 4 + (i > 2 ? 2 : 0), cyy = pg - 3 - (i > 2 ? 3 : 0); if (i === 5) continue; rect(k, cxx, cyy, 3, 3, i % 2 ? "#6b4a3a" : C.wood); rect(k, cxx, cyy, 3, 1, "#b5805c"); }
    /* the plateau itself, over the feet of everything */
    for (x = 0; x < W; x++) {
      var g0 = ground[x]; rect(k, x, g0, 1, 1, C.rim); rect(k, x, g0 + 1, 1, 2, C.wall);
      for (y = g0 + 3; y < H; y++) {
        var dp = (y - g0) / (H - g0), col = (y + Math.floor(noise(x * .08) * 4)) % 5 === 0 && R(x * 7 + y) < .6 ? "#1d2437" : "#171c2c";
        if (dp > .45 && (dp - .45) / .5 > bay(x, y)) col = C.night; rect(k, x, y, 1, 1, col);
      }
      if (R(x + 500) < .2) rect(k, x, g0 - 1 - (R(x + 510) < .4 ? 1 : 0), 1, 2, R(x + 520) < .3 ? "#3f6b6b" : C.rim);
    }
    for (i = 0; i < lights.length; i++) light(k, lights[i][0], lights[i][1], lights[i][2], lights[i][3]);
  }

  /* ---------- the crew ---------- */
  function resetSim() {
    var n = clamp(document.querySelectorAll(".work > li").length || 7, 3, 9); agents = []; beacons = []; seed = 7; simT = 0; ordered = false;
    for (var i = 0; i < n; i++) agents.push({ x: pileX + (doorX - pileX) * (i + .5) / n, dir: 1, col: COLS[i], sp: 9 + R(i + 300) * 6, st: "haul", tx: i % 2 ? doorX - 2 : pileX + i % 4, carry: i % 2 === 1, wait: R(i + 310) * 1.5, q: 0, ph: i });
  }
  function order(x, demo) {
    x = clamp(Math.round(x), 7, W - 8); var b = { x: x, col: [], asked: 0 }, no = [], i;
    beacons.push(b); if (beacons.length > 9) beacons.shift();
    if (demo) no = [2]; else { for (i = 0; i < agents.length; i++) if (rnd() < 1 / 7) no.push(i); if (no.length > 2) no.length = 2; }
    agents.forEach(function (a, i) {
      if (no.indexOf(i) >= 0) {
        a.carry = false; a.q = 4 + rnd() * 3; a.wait = 0;
        if (demo || rnd() < .5) a.st = "sit"; else { a.st = "away"; a.tx = clamp(a.x - (x > a.x ? 1 : -1) * (16 + rnd() * 14) * u, 3, W - 4); }
      } else { a.st = "go"; a.b = b; a.tx = clamp(x + Math.round((rnd() - .5) * 8), 3, W - 4); a.carry = true; a.wait = rnd() * .5; b.asked++; }
    });
  }
  function step(dt) {
    simT += dt;
    if (!ordered && simT > 2.2) { ordered = true; order(TX - (portrait ? 40 : 48) * u, true); }
    agents.forEach(function (a, i) {
      if (a.q > 0) a.q -= dt;
      if (a.wait > 0) { a.wait -= dt; return; }
      if (a.st === "sit") { if (a.q <= 0) { a.st = "haul"; a.tx = pileX + i % 4; } return; }
      var d = a.tx - a.x, v = a.sp * u * dt;
      if (Math.abs(d) > v) { a.dir = d > 0 ? 1 : -1; a.x += a.dir * v; a.ph += dt * 9; return; }
      a.x = a.tx;
      if (a.st === "go") { a.b.col.push(a.col); a.carry = false; a.st = "haul"; a.wait = 1 + rnd(); a.tx = pileX + i % 4; }
      else if (a.st === "away") { a.st = "haul"; a.tx = pileX + i % 4; }
      else { a.carry = !a.carry; a.tx = a.carry ? doorX - 3 + i % 4 : pileX + i % 4; a.wait = .3 + rnd() * .9; }
    });
  }

  function text(s, x, y, col) {
    s = String(s); x = Math.round(x - s.length * 2); cx.fillStyle = col;
    for (var i = 0; i < s.length; i++) { var gph = FONT[s[i]]; if (gph) for (var j = 0; j < 15; j++) if (gph[j] === "1") cx.fillRect(x + i * 4 + j % 3, y + Math.floor(j / 3), 1, 1); }
  }
  function sx(x) { return flip ? W - 1 - Math.round(x) : Math.round(x); }

  function frame(t) {
    var i, k = cx; k.setTransform(1, 0, 0, 1, 0, 0); k.drawImage(sky.canvas, 0, 0);
    for (i = 0; i < tw.length; i++) if (Math.sin(t * .002 * (1 + R(i)) + i * 9) > .55) rect(k, tw[i].x, tw[i].y, 1, 1, "#4b587f");
    var st = (t / 1000) % 31; if (st < .6) { var s0 = W * (.15 + R(Math.floor(t / 31000)) * .6) + st * 50 * u; for (i = 0; i < 6; i++) rect(k, s0 - i * 2, H * .07 + st * 16 * u - i * .7, 1, 1, i < 2 ? C.cream : "#8f9ac0"); }
    if (flip) k.setTransform(-1, 0, 0, 1, W, 0);
    k.drawImage(far.canvas, 0, 0);
    var off = Math.floor(t * .0009 * u) % W; k.drawImage(clouds.canvas, off, 0); k.drawImage(clouds.canvas, off - W, 0);
    k.drawImage(near.canvas, 0, 0);
    for (i = 0; i < 6; i++) { var age = (t * .00022 + i / 6) % 1; rect(k, chim.x + Math.sin(i * 2 + age * 4) * 1.5 * u + age * 5 * u, chim.y - 1 - age * 15 * u, age > .5 ? 3 : 2, age > .5 ? 2 : 1, age > .7 ? C.violet : "#4a3f66"); }
    if (t % 2400 < 900) { rect(k, ant.x, ant.y, 1, 1, C.teal); light(k, ant.x, ant.y, 5 * u, C.teal); }
    var sw = Math.round(Math.sin(t * .0011) * 1.2); line(k, hook.x, hook.y, hook.x + sw, hook.y + 8 * u, C.steel); rect(k, hook.x + sw - 1, hook.y + 8 * u, 3, 2, C.wood);
    if (bulbs.length > 2 && (t % 5300 < 120 || (t % 5300 > 260 && t % 5300 < 330))) rect(k, bulbs[2].x, bulbs[2].y, 1, 2, C.steel);
    beacons.forEach(function (b) {
      var g = gy(b.x), n = b.col.length, top = g;
      for (i = 0; i < n; i++) { var row = Math.floor(i / 2), bx = b.x - 3 + (i % 2) * 3 + (row % 2), by = g - 3 * (row + 1); rect(k, bx, by, 3, 3, b.col[i]); rect(k, bx, by + 2, 3, 1, "rgba(14,18,28,.45)"); top = Math.min(top, by); }
      rect(k, b.x, top - 6, 1, 6, C.rim); var wv = Math.floor(t / 300 + b.x) % 2; rect(k, b.x + 1, top - 6 + wv, 2, 2, C.teal); b.top = top - 6;
      light(k, b.x + 1, top - 5, 5 * u, C.teal);
    });
    agents.forEach(function (a) {
      var x = Math.round(a.x), y = gy(x), walk = a.wait > 0 || a.st === "sit" ? 0 : Math.floor(a.ph) % 2;
      if (a.st === "sit") { rect(k, x - 1, y - 2, 3, 2, a.col); rect(k, x - 1, y - 4, 3, 2, C.cream); rect(k, x - 1, y - 4, 1, 1, C.night); rect(k, x + 3, y - 1, 1, 1, C.sun); light(k, x + 3, y - 1, 4 * u, C.sun); return; }
      rect(k, x - 1 + walk, y - 1, 1, 1, "#c9c2b0"); rect(k, x + 1 - walk, y - 1, 1, 1, "#c9c2b0");
      rect(k, x - 1, y - 4, 3, 3, a.col); rect(k, x - 1, y - 6, 3, 2, C.cream); rect(k, x + a.dir, y - 5, 1, 1, C.night);
      rect(k, x + a.dir * 2, y - 3, 1, 1, C.sun); light(k, x + a.dir * 2, y - 3, 6 * u, C.sun);
      if (a.carry) { rect(k, x - 1, y - 9, 3, 3, C.wood); rect(k, x - 1, y - 9, 3, 1, "#b5805c"); }
    });
    k.setTransform(1, 0, 0, 1, 0, 0);
    beacons.forEach(function (b) { if (b.col.length) text(b.col.length + "/" + agents.length, sx(b.x) + 1, b.top - 8, b.col.length < b.asked ? C.sun : C.cream); });
    agents.forEach(function (a, i) {
      var x = Math.round(a.x), y = gy(x);
      if (a.q > 0 && (a.st === "sit" || a.st === "away")) text("?", sx(x) + 1, y - (a.st === "sit" ? 11 : 13), C.hot);
      else if (mouse && Math.abs(mouse.x - x) < 4 && mouse.y > y - 14 && mouse.y < y + 4) {
        var el = document.querySelectorAll(".work .pname")[i], nm = el ? el.textContent.toLowerCase() : "";
        if (/^[a-z0-9 ?./-]+$/.test(nm)) text(nm, clamp(sx(x), nm.length * 2 + 1, W - nm.length * 2 - 1), y - (a.carry ? 17 : 13), C.cream);
      }
    });
  }

  /* ---------- life cycle ---------- */
  var raf = 0, last = 0, ready = false, tabVisible = !document.hidden, onScreen = true;
  function build() {
    var w = host.clientWidth, h = host.clientHeight; if (w < 2 || h < 2) return false;
    scale = Math.max(2, Math.round(h / 200)); W = Math.ceil(w / scale); H = Math.ceil(h / scale);
    cv.width = W; cv.height = H; cv.style.width = W * scale + "px"; cv.style.height = H * scale + "px";
    portrait = w < h * .9; u = H / 100 * (portrait ? .8 : 1); G = Math.round(H * (portrait ? .87 : .8));
    flip = document.documentElement.dir === "rtl"; TX = Math.round(W * (portrait ? .7 : .72));
    var q = /[?&]hour=([\d.]+)/.exec(location.search), d = new Date(), hr = q ? +q[1] : d.getHours() + d.getMinutes() / 60;
    glow = hr >= 22 || hr < 5 ? .3 : Math.max(.65, 1 - Math.min(Math.abs(hr - 19.5), Math.abs(hr - 6.5)) / 5);
    ground = []; sprites = {}; paintSky(); paintFar(); paintNear(); resetSim(); return true;
  }
  function still() { resetSim(); for (var i = 0; i < 240; i++) step(.05); frame(8000); }
  function settle() { for (var i = 0; i < 160; i++) step(.05); frame(8000); }
  function loop(t) {
    raf = requestAnimationFrame(loop); if (t - last < 50) return;
    step(Math.min(.1, (t - last) / 1000)); last = t; frame(t);
  }
  function start() {
    cancelAnimationFrame(raf); if (!ready) return;
    if (reduce.matches) { if (!ordered) still(); else frame(8000); return; }
    if (!tabVisible || !onScreen) return;
    last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function rebuild() { ready = build(); if (ready) frame(0); start(); }
  var timer = 0, sized = false;
  if (window.ResizeObserver) new ResizeObserver(function () { if (!sized) { sized = true; rebuild(); return; } clearTimeout(timer); timer = setTimeout(rebuild, 150); }).observe(host); else rebuild();
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; start(); }).observe(host);
  document.addEventListener("visibilitychange", function () { tabVisible = !document.hidden; start(); });
  if (reduce.addEventListener) reduce.addEventListener("change", start);
  window.onLang = function () { if (ready && (document.documentElement.dir === "rtl") !== flip) rebuild(); };

  function at(e) { var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / scale; return { x: flip ? W - x : x, y: (e.clientY - r.top) / scale }; }
  hero.addEventListener("pointerdown", function (e) {
    if (!ready || e.button > 0 || (e.target.closest && e.target.closest("a,button,select,label,#greet"))) return;
    ordered = true; order(at(e).x); if (reduce.matches) settle();
  });
  hero.addEventListener("pointermove", function (e) { if (ready) mouse = at(e); });
  hero.addEventListener("pointerleave", function () { mouse = null; });
})();
