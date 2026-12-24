
var VERSION = "3.0.1";
var Lib = require("scripts/library.js");
var Tags = require("scripts/tags.js");
var STEP = Lib.STEP;
var I18N = null;
try { I18N = require("scripts/i18n.js"); } catch (e) { console.warn("languages unavailable: " + e); }
var LANG = "en";
function L(key, fb) {
  var row = I18N && LANG !== "en" ? I18N.tr[LANG] : null;
  return (row && row[key]) || (I18N && I18N.en[key]) || fb || key;
}
function icuPlural(p, n) {
  var i = p.indexOf("plural,");
  if (i < 0) return p.replace(/\{count\}/g, n);
  i += 7;
  var opts = {};
  while (i < p.length) {
    while (i < p.length && /\s/.test(p.charAt(i))) i++;
    var j = i; while (j < p.length && p.charAt(j) !== "{" && p.charAt(j) !== "}") j++;
    if (j >= p.length || p.charAt(j) === "}") break;
    var name = p.substring(i, j).replace(/\s+/g, ""), depth = 1, k = j + 1;
    while (k < p.length && depth > 0) { var ch = p.charAt(k); if (ch === "{") depth++; else if (ch === "}") depth--; k++; }
    opts[name] = p.substring(j + 1, k - 1);
    i = k;
  }
  var t = opts["=" + n] != null ? opts["=" + n] : (opts.other != null ? opts.other : "{count}");
  return t.replace(/\{count\}/g, n);
}
function songsLabel(n) { return icuPlural(L("nSongs", "{count, plural, =0{No Songs} =1{1 Song} other{{count} Songs}}"), n); }
function onOff(v) { return v ? L("tileValueOn", "On") : L("tileValueOff", "Off"); }
function clean(v, fallback) { v = v == null ? "" : String(v).trim(); return v || fallback; }


var REMOVED = [];
try { REMOVED = (storage.get("removed") || []).map(function (f) { return f.replace("assets/m/", "assets/music/"); }); } catch (e) {}
var T = Lib.tracks.filter(function (t) { return REMOVED.indexOf(t.file) < 0; }).map(function (t) {
  t.title = clean(t.title, "Unknown Song"); t.artist = clean(t.artist, "Unknown Artist"); t.album = clean(t.album, "Unknown Album");
  return t;
});




var IMP_DIR = "songs/";
var ARTDIM = {}, BADART = {};
function impTrack(rel, o) {
  o = o || {};
  var name = String(rel).split("/").pop().replace(/\.[^.]+$/, ""), title = name, artist = "";
  var d = name.indexOf(" - ");
  if (d > 0 && d < name.length - 3) { artist = name.substr(0, d); title = name.substr(d + 3); }
  var t = { imp: true, rel: rel, path: "files/" + rel, title: clean(o.title, title), artist: clean(o.artist, artist || "Unknown Artist"),
           album: clean(o.album, "Imported"), dur: o.dur > 0 ? o.dur : 0, tg: o.tg ? 1 : 0 };
  if (o.genre) t.genre = o.genre;
  try {
    if (o.artRel && o.aw > 0 && o.ah > 0 && files.exists(o.artRel)) {
      t.artRel = o.artRel; t.art = "files/" + o.artRel; t.aw = o.aw; t.ah = o.ah; ARTDIM[t.art] = [o.aw, o.ah];
    }
  } catch (e) {}
  return t;
}
function saveImported() {
  try { storage.set("imported", T.filter(function (t) { return t.imp; }).map(function (t) { return { rel: t.rel, title: t.title, artist: t.artist, album: t.album, genre: t.genre, dur: t.dur, tg: t.tg, artRel: t.artRel, aw: t.aw, ah: t.ah }; })); } catch (e) {}
}
(function () {
  var rows = [];
  try { rows = storage.get("imported") || []; } catch (e) {}
  rows.forEach(function (r) {
    try { if (r && r.rel && files.exists(r.rel)) T.push(impTrack(r.rel, r)); } catch (e) {}
  });
})();
function stepOf(t) { return t.step || STEP; }
var DEF_ART = "assets/art/default.png", ART_PX = 176;
function artOf(x) { return (x && x.art && !BADART[x.art]) ? x.art : DEF_ART; }
function artBox(path) {
  var d = ARTDIM[path];
  if (!d) return [0, 0, ART_PX, ART_PX];
  var q = Math.min(d[0], d[1]);
  return [(d[0] - q) / 2, (d[1] - q) / 2, q, q];
}
ARTDIM[DEF_ART] = [311, 311];
T.forEach(function (t) { if (t.art && !t.imp && !ARTDIM[t.art]) ARTDIM[t.art] = [ART_PX, ART_PX]; });
function img(c, path, x, y, w, h, a, src) {
  if (ARTDIM[path]) {
    try { c.image(path, x, y, w, h, a == null ? 1 : a, src || artBox(path)); return; }
    catch (e) { BADART[path] = 1; path = DEF_ART; src = null; }
  }
  if (src) c.image(path, x, y, w, h, a == null ? 1 : a, src); else c.image(path, x, y, w, h);
}




var W = 320, H = UIScreen.height;
var LCD_X = 23, LCD_W = 274, BORDER = 2, LW = LCD_W - 2 * BORDER;
var HEAD = 18, ROW = 22;
var R = 99, BR = 39, SENS_RAD = [0.46, 0.37, 0.3, 0.22];
var TOP = 24;
var HS_EX = H - 535;
var HS_DL = Math.max(-31, Math.min(57, Math.round(HS_EX * 0.5)));
var HS_REM = HS_EX - HS_DL;
var HS_DG = Math.max(-20, Math.round(HS_REM * 0.45));
var HS_DB = Math.max(-20, HS_REM - HS_DG);
var LCD_H = 207 + HS_DL;
var LH = LCD_H - 2 * BORDER, VIS = Math.floor((LH - HEAD) / ROW);
var LCD_BOT = TOP + LCD_H;
var WCY = Math.round(378 + HS_DL + HS_DG);
var WY = WCY - R;


var DEFAULTS = { frame: "#dbdde0", wheel: "#f8fbfd", repeat: 0, shuffle: false, volume: 0.7, font: "ipod", glare: false, lcd: false, lang: "en", sound: true, sens: 2 };
function isHex(s) { return typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s); }
var prefs = (function () {
  var s = storage.get("prefs") || {}, p = Object.assign({}, DEFAULTS, s);
  if (!isHex(s.frame) && s.theme === "black") { p.frame = "#1c1c1e"; p.wheel = "#38383b"; }
  if (p.frame === "#cecece") p.frame = DEFAULTS.frame;
  if (!isHex(p.frame)) p.frame = DEFAULTS.frame;
  if (!isHex(p.wheel)) p.wheel = DEFAULTS.wheel;
  p.frame = p.frame.toLowerCase(); p.wheel = p.wheel.toLowerCase();
  if (p.font !== "system") p.font = "ipod";
  p.lcd = p.lcd === true;
  p.sound = p.sound !== false;
  p.sens = (p.sens === 0 || p.sens === 1 || p.sens === 2 || p.sens === 3) ? p.sens : 2;
  if (!(I18N && I18N.names[p.lang])) p.lang = "en";
  delete p.theme;
  return p;
})();
LANG = prefs.lang;
function save() { LANG = prefs.lang; try { storage.set("prefs", prefs); } catch (e) {} }
var saveT = null;
function saveSoon() { if (saveT) clearTimeout(saveT); saveT = setTimeout(function () { saveT = null; save(); }, 300); }

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rgbOf(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
function hexOf(a) {
  return "#" + a.map(function (v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? "0" : "") + v.toString(16); }).join("");
}
function lum(h) { var c = rgbOf(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
function shade(h, k) {
  var c = rgbOf(h), t = k < 0 ? 0 : 255, a = Math.abs(k);
  return hexOf(c.map(function (v) { return v + (t - v) * a; }));
}

var SWATCHES = [
  ["Silver", "#dbdde0"], ["White", "#ffffff"], ["Black", "#1f1f1f"], ["Graphite", "#6b6b6e"],
  ["Red", "#df303b"], ["Orange", "#f2892b"], ["Yellow", "#f4d03f"], ["Green", "#4cb862"],
  ["Teal", "#34b3b0"], ["Blue", "#2f7fd8"], ["Purple", "#8a5cd0"], ["Pink", "#f08cb1"]
];
var PRESETS = [
  ["Silver", "#dbdde0", "#f8fbfd"], ["Classic Black", "#565558", "#181919"], ["Black & Red", "#1f1f1f", "#df303b"], ["White", "#ffffff", "#6b6b6e"],
  ["Black", "#1c1c1e", "#38383b"], ["Pink", "#f6b3cc", "#ffffff"], ["Blue", "#86b6e8", "#ffffff"],
  ["Green", "#9fd9a6", "#ffffff"], ["Orange", "#f6a85c", "#ffffff"]
];





var IF = null;
try { IF = require("scripts/ipodfont.js"); } catch (e) { console.warn("ipod font unavailable: " + e); }
var FONT_C = {};
function fontFor(size, bold) {
  if (!IF || prefs.font === "system") return null;
  var ck = (bold ? "b" : "r") + size, hit = FONT_C[ck];
  if (hit !== undefined) return hit;
  var w = bold ? "b" : "r", list = IF.sizes[w], best = -1, bd = 1e9;
  for (var i = 0; i < list.length; i++) { var d = Math.abs(list[i] - size); if (d < bd) { bd = d; best = list[i]; } }
  hit = (best < 0 || bd > 3) ? null : { key: w + best, k: size / best / IF.S, set: IF.f[w + best] };
  FONT_C[ck] = hit;
  return hit;
}
var INK_C = {};
function inkFor(col) {
  col = col || "#000000";
  var hit = INK_C[col];
  if (hit) return hit;
  var h = String(col), a = 1;
  if (h.length === 4) h = "#" + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2) + h.charAt(3) + h.charAt(3);
  if (h.length === 9) { a = parseInt(h.substr(7, 2), 16) / 255; h = h.substr(0, 7); }
  var c = rgbOf(h);
  if (c[2] > 150 && c[0] < 90 && c[1] < 140) hit = ["u", a];
  else { var l = lum(h); hit = l >= 0.7 ? ["w", a * l] : ["k", a * (1 - l)]; }
  INK_C[col] = hit;
  return hit;
}
function glyphRun(str, fk) {
  var G = fk.set.g, adv = [], tot = 0;
  for (var i = 0; i < str.length; i++) {
    var g = G[str.charAt(i)]; if (!g) return null;
    var a = g[6] * fk.k; adv.push(a); tot += a;
  }
  return { adv: adv, tot: tot };
}

var MEAS_C = {}, MEAS_N = 0, LAY_C = {}, LAY_N = 0;
function fmeasure(str, o) {
  o = o || {}; str = String(str);
  var size = o.size || 12, bold = !!o.bold, key = (bold ? "b" : "r") + size + "|" + str + "|" + prefs.font;
  var hit = MEAS_C[key];
  if (hit !== undefined) return hit;
  var fk = fontFor(size, bold), r = fk && glyphRun(str, fk);
  hit = r ? r.tot : UIFont.measure(str, o);
  if (MEAS_N++ > 600) { MEAS_C = {}; MEAS_N = 0; }
  MEAS_C[key] = hit;
  return hit;
}

function layoutText(str, o, fk) {
  var run = glyphRun(str, fk), ink = inkFor(o.color);
  if (!run || fk.set.k.indexOf(ink[0]) < 0) return false;
  var G = fk.set.g, adv = run.adv, tot = run.tot;
  if (o.maxWidth && tot > o.maxWidth) {
    if (!G["\u2026"]) return false;
    var ew = G["\u2026"][6] * fk.k, n = 0, acc = 0;
    while (n < str.length && acc + adv[n] + ew <= o.maxWidth) { acc += adv[n]; n++; }
    str = str.substr(0, n) + "\u2026"; adv = adv.slice(0, n); adv.push(ew); tot = acc + ew;
  }
  var px = o.align === "center" ? -tot / 2 : (o.align === "right" ? -tot : 0), k = fk.k, out = [];
  for (var i = 0; i < str.length; i++) {
    var g = G[str.charAt(i)];
    if (g[2]) out.push(px + g[4] * k, g[5] * k, g[2] * k, g[3] * k, g[0], g[1], g[2], g[3]);
    px += adv[i];
  }
  return { path: "assets/fonts/" + fk.key + ink[0] + ".png", a: ink[1], g: out };
}
function ctext(c, str, x, y, o) {
  o = o || {}; str = String(str);
  var size = o.size || 12, bold = !!o.bold, fk = fontFor(size, bold);
  if (!fk) { c.text(str, x, y, o); return; }
  var key = (bold ? "b" : "r") + size + "|" + (o.color || "") + "|" + (o.align || "") + "|" + (o.maxWidth || 0) + "|" + str;
  var L = LAY_C[key];
  if (L === undefined) {
    L = layoutText(str, o, fk);
    if (LAY_N++ > 400) { LAY_C = {}; LAY_N = 0; }
    LAY_C[key] = L;
  }
  if (!L) { c.text(str, x, y, o); return; }
  var g = L.g, path = L.path, a = L.a;
  for (var i = 0; i < g.length; i += 8) c.image(path, x + g[i], y + g[i + 1], g[i + 2], g[i + 3], a, [g[i + 4], g[i + 5], g[i + 6], g[i + 7]]);
}

function pad2(n) { return (n < 10 ? "0" : "") + n; }
function fmt(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + pad2(s % 60); }
function shuffle(a) {
  a = a.slice();
  for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; }
  return a;
}
function allIdx() { return T.map(function (_, i) { return i; }); }
function cmp(a, b) { a = String(a).toLowerCase(); b = String(b).toLowerCase(); return a < b ? -1 : a > b ? 1 : 0; }

function sortByKey(arr, keyOf) {
  var rows = arr.map(function (v) { return { v: v, k: String(keyOf(v)).toLowerCase() }; });
  rows.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
  return rows.map(function (r) { return r.v; });
}


var cur = -1, queue = [], qi = 0, pos = 0, playing = false, lastTick = Date.now(), vol = prefs.volume;
var mode = "menu", scrub = false, scrubPos = 0, scrubAt = 0, volUntil = 0;
UIMusic.volume = vol;

UIMusic.onEnd = function () {
  if (playing && cur >= 0 && T[cur].path && T[cur].dur > 0 && pos > T[cur].dur - 3) advance(true);
};
function tailPath(t, k) { return t.file + "_" + pad2(k) + ".mp3"; }
function playFrom(sec) {
  var t = T[cur];
  wakeTick();
  if (t.path) {
    pos = clamp(sec, 0, Math.max(0, t.dur - 0.05));
    try { UIMusic.volume = vol; UIMusic.play(t.path, false); if (pos > 0) UIMusic.seek(pos); playing = true; }
    catch (e) { console.error("play failed: " + e); playing = false; }
    lastTick = Date.now();
    return;
  }
  var st = stepOf(t), k = clamp(Math.floor(sec / st), 0, t.steps - 1);
  pos = k * st;
  try { UIMusic.volume = vol; UIMusic.play(tailPath(t, k), false); playing = true; }
  catch (e) { console.error("play failed: " + e); playing = false; }
  lastTick = Date.now();
}
function startTrack(i) { cur = i; rev++; playFrom(0); }
function stopAll() { UIMusic.stop(); playing = false; pos = 0; }
function playList(list, n, keepOrder) {
  if (!list.length) return;
  queue = list.slice(); qi = n;
  if (prefs.shuffle && !keepOrder) {
    var first = queue[n];
    queue = [first].concat(shuffle(queue.filter(function (_, k) { return k !== n; })));
    qi = 0;
  }
  startTrack(queue[qi]);
}
function advance(auto) {
  if (auto && sleepEnd) { sleepEnd = false; stopAll(); rev++; return; }
  if (auto && prefs.repeat === 1) { playFrom(0); return; }
  if (qi + 1 < queue.length) { qi++; startTrack(queue[qi]); }
  else if (prefs.repeat === 2) { qi = 0; startTrack(queue[0]); }
  else if (auto) { stopAll(); }
  else { playFrom(0); }
}
function nextTrack() { if (cur >= 0) advance(false); }
function prevTrack() {
  if (cur < 0) return;
  if (pos > 3) playFrom(0);
  else if (qi > 0) { qi--; startTrack(queue[qi]); }
  else if (prefs.repeat === 2) { qi = queue.length - 1; startTrack(queue[qi]); }
  else playFrom(0);
}
function togglePlay() {
  if (cur < 0) { playList(allIdx(), 0); return; }
  if (playing) { UIMusic.stop(); playing = false; } else playFrom(pos);
}
function seekTo(s) {
  if (T[cur].path) {
    pos = clamp(s, 0, Math.max(0, T[cur].dur - 0.05));
    if (playing) { try { UIMusic.seek(pos); } catch (e) { playFrom(pos); } }
    return;
  }
  var st = stepOf(T[cur]), k = clamp(Math.round(s / st), 0, T[cur].steps - 1);
  pos = k * st;
  if (playing) playFrom(pos);
}
function commitScrub() { scrub = false; if (cur >= 0) seekTo(scrubPos); }







var cfIdx = 0, cfPos = 0, CF_RATE = 22;
var page = null;
var clock = new UIGameView({ frame: [0, 0, 1, 1], background: null, running: true, fps: 60 });
var lastFrame = 0, fbT = null, fbLast = 0;
function slideIn(dx) {
  if (!page) return;
  page.transform = { translateX: dx };
  UIView.animate({ duration: 0.3, curve: "easeOut" }, function () { page.transform = null; });
}







var BOOT_HOLD = 3.0, BOOT_FADE = 0.6;
var boot = { t0: 0 };
function bootE() { return boot && boot.t0 ? (Date.now() - boot.t0) / 1000 : 0; }
function bootSolid() { return !!boot && (!boot.t0 || bootE() < BOOT_HOLD); }
var tr = null, PANEL_W = Math.round(143 * LW / 294);
var TR = { slide: 0.3,
  tot: 0.84,
  h0: 0, h: 0.15,
  p0: 0.04, p: 0.32,
  l0: 0.04, l: 0.32,
  f0: 0.20, f: 0.40, zoom0: 0.8,
  r0: 0.62, r: 0.16 };
function trE() { return tr ? (Date.now() - tr.t0) / 1000 : 99; }
function easeOut(u) { u = clamp(u, 0, 1); return 1 - (1 - u) * (1 - u); }
function easeIn(u) { u = clamp(u, 0, 1); return Math.pow(u, 2.2); }
function startTr(kind) { tr = { kind: kind, t0: Date.now() }; wake(); }

function startSlide(kind, old) { if (!old) return; tr = { kind: kind, t0: Date.now(), old: old }; wake(); }
function pvBusy() {
  if (mode !== "menu") return false;
  var m = top();
  if (!m || !m.panel) return false;
  pvSync();
  return (!!fx.cur && fx.cur.kind === "show") || (!!fx.prev && Date.now() - fx.t0 < PV_FADE * 1000 + 40);
}
function needFrames() { return !!boot || !!tr || cfPos !== cfIdx || (mode === "stopwatch" && sw.run) || (mode === "game" && !!game && game.live) || pvBusy(); }
function step(dt) {
  if (boot && boot.t0 && bootE() > BOOT_HOLD + BOOT_FADE + 0.05) boot = null;
  if (tr && trE() > ((tr.kind === "in" || tr.kind === "out") ? TR.tot : TR.slide) + 0.03) tr = null;
  if (mode === "game" && game) game.update(dt);
  if (cfPos !== cfIdx) {
    cfPos += (cfIdx - cfPos) * (1 - Math.exp(-CF_RATE * dt));
    if (Math.abs(cfIdx - cfPos) < 0.01) cfPos = cfIdx;
  }
}
clock.update = function (dt) {
  lastFrame = Date.now();
  step(dt);
  var want = bootSolid() ? 20 : (boot || tr || cfPos !== cfIdx || mode === "game" || (mode === "stopwatch" && sw.run)) ? 60 : 24;
  if (clock.fps !== want) { try { clock.fps = want; } catch (e) {} }
  if (!needFrames()) clock.running = false;
};




function fbRun() {
  fbT = null;
  if (!needFrames()) return;
  var now = Date.now(), stalled = now - lastFrame > 110;
  if (stalled) step(Math.min((now - fbLast) / 1000, 0.1));
  fbLast = now;
  fbT = setTimeout(fbRun, stalled ? 33 : 150);
}
function wake() {
  lastFrame = Date.now();
  clock.running = true;
  if (fbT) return;
  fbLast = Date.now();
  fbT = setTimeout(fbRun, 50);
}


var sw = { run: false, acc: 0, t0: 0 };
var game = null;
function swTime() { return sw.acc + (sw.run ? (Date.now() - sw.t0) / 1000 : 0); }
function swToggle() { if (sw.run) { sw.acc = swTime(); sw.run = false; } else { sw.t0 = Date.now(); sw.run = true; wake(); } }

var tickT = null, tickAt = 0;
function schedTick(ms) { if (tickT) clearTimeout(tickT); tickAt = Date.now() + ms; tickT = setTimeout(tick, ms); }
function wakeTick() { if (!tickT || tickAt - Date.now() > 200) schedTick(200); }
function tickDelay() {
  if (mode === "np" || mode === "clock" || scrub) return 200;
  if (!playing) return 1000;
  var ct = cur >= 0 ? T[cur] : null, ms = 500;
  if (ct && ct.dur > 0) { var left = (ct.dur - pos) * 1000 + 20; if (left < ms) ms = Math.max(30, left); }
  return ms;
}
function tick() {
  tickT = null;
  try { tickWork(); } finally { schedTick(tickDelay()); }
}
function tickWork() {
  var now = Date.now(), dt = Math.min((now - lastTick) / 1000, 0.8);
  lastTick = now;
  if (playing && cur >= 0) {
    var ct = T[cur];
    if (ct.path) {
      var d = UIMusic.duration;
      if (d > 0 && Math.abs(d - ct.dur) > 0.5) { ct.dur = d; saveImported(); }
    }
    pos += dt;
    if (ct.dur > 0 && pos >= ct.dur) advance(true);
  }
  if (scrub && now - scrubAt > 2500) commitScrub();
  if (sleepAt && now >= sleepAt) sleepStop();
}
schedTick(200);


var albums = [], byTitle = [];
function buildLibrary() {
  var seen = {};
  albums.length = 0; byTitle.length = 0;
  T.forEach(function (t, i) {
    var k = t.artist + "\u0001" + t.album;
    if (!seen[k]) { seen[k] = { name: t.album, artist: t.artist, art: artOf(t), idx: [] }; albums.push(seen[k]); }
    else if (seen[k].art === DEF_ART && artOf(t) !== DEF_ART) seen[k].art = artOf(t);
    seen[k].idx.push(i);
  });
  albums.forEach(function (a) { a.ka = String(a.artist).toLowerCase(); a.kn = String(a.name).toLowerCase(); });
  albums.sort(function (a, b) { return a.ka < b.ka ? -1 : a.ka > b.ka ? 1 : (a.kn < b.kn ? -1 : a.kn > b.kn ? 1 : 0); });
  sortByKey(allIdx(), function (i) { return T[i].title; }).forEach(function (i) { byTitle.push(i); });
}
buildLibrary();


var stack = [];
function top() { return stack[stack.length - 1]; }

var rev = 0;
function menuItems(m) { if (!m._i || m._r !== rev) { m._i = m.make(); m._r = rev; } return m._i; }
function push(m) { var prev = stack.length ? top() : null; m.sel = 0; m.top = 0; rev++; stack.push(m); startSlide("push", prev); }
function openNP() { if (cur >= 0) { mode = "np"; scrub = false; } }

function songsMenu(title, idx) {
  return { title: title, panel: true, make: function () {
    if (!idx.length) return [{ label: songsLabel(0) }];
    return idx.map(function (ti, n) {
      return { label: T[ti].title, art: artOf(T[ti]), info: [T[ti].title, T[ti].artist], playing: ti === cur, go: function () { playList(idx, n); openNP(); } };
    });
  } };
}
function albumsMenu() {
  return { title: L("albumsScreenTitle", "Albums"), panel: true, make: function () {
    if (!albums.length) return [{ label: songsLabel(0) }];
    return albums.map(function (a) { return { label: a.name, sub: true, art: a.art, info: [a.name, a.artist], go: function () { push(songsMenu(a.name, a.idx)); } }; });
  } };
}
function groupMenu(title, key) {
  return { title: title, panel: true, make: function () {
    var by = Object.create(null), names = [];
    T.forEach(function (t, i) { var v = t[key]; if (!v) return; if (!by[v]) { by[v] = []; names.push(v); } by[v].push(i); });
    names = sortByKey(names, function (n) { return n; });
    if (!names.length) return [{ label: songsLabel(0) }];
    return names.map(function (n) {
      var idx = by[n];
      return { label: n, sub: true, art: artOf(T[idx[0]]), info: [n, idx.length + (idx.length === 1 ? " song" : " songs")], go: function () { push(songsMenu(n, idx)); } };
    });
  } };
}
function openCoverFlow() {
  mode = "cf"; cfIdx = clamp(cfIdx, 0, Math.max(0, albums.length - 1)); cfPos = cfIdx;
  startTr("in");
}


var ed = null;
function openEditor(key) { ed = { key: key, ch: 0, rgb: rgbOf(prefs[key]) }; mode = "rgb"; }
function editorApply() { prefs[ed.key] = hexOf(ed.rgb); }
function editorDone() { if (ed) { editorApply(); save(); } ed = null; mode = "menu"; rev++; }

function colorMenu(key) {
  return { title: key === "frame" ? "Frame Color" : "Wheel Color", make: function () {
    var now = prefs[key], found = false;
    var rows = SWATCHES.map(function (s) {
      var on = s[1] === now; if (on) found = true;
      return { label: s[0], swatch: s[1], check: on, go: function () { prefs[key] = s[1]; save(); } };
    });
    rows.push({ label: "Custom", swatch: found ? null : now, check: !found, go: function () { openEditor(key); } });
    return rows;
  } };
}
function presetsMenu() {
  return { title: L("themeSettingTitle", "Theme"), make: function () {
    return PRESETS.map(function (p) {
      return { label: p[0], swatch: p[1], check: prefs.frame === p[1] && prefs.wheel === p[2],
               go: function () { prefs.frame = p[1]; prefs.wheel = p[2]; save(); } };
    });
  } };
}

var musicMenu = { get title() { return L("musicMenuScreenTitle", "Music"); }, panel: true, make: function () {
  return [
    { label: L("coverFlowScreenTitle", "Cover Flow"), sub: true, pv: showSpec, go: openCoverFlow },
    { label: L("artistsScreenTitle", "Artists"), sub: true, pv: showSpec, go: function () { push(groupMenu(L("artistsScreenTitle", "Artists"), "artist")); } },
    { label: L("albumsScreenTitle", "Albums"), sub: true, pv: showSpec, go: function () { push(albumsMenu()); } },
    { label: L("songsScreenTitle", "Songs"), sub: true, pv: showSpec, go: function () { push(songsMenu(L("songsScreenTitle", "Songs"), byTitle)); } },
    { label: L("genresScreenTitle", "Genres"), sub: true, pv: showSpec, go: function () { push(groupMenu(L("genresScreenTitle", "Genres"), "genre")); } },
    { label: "Import Files", pv: function () { return icSpec("import", "Import Files", "Add songs from this phone"); }, go: importFiles },
    { label: "Delete Songs", red: true, sub: true, pv: function () { return icSpec("trash", "Delete Songs", T.length ? songsLabel(T.length) : L("noMusicFilesFound", "No Music")); }, go: function () { push(deleteMenu); } }
  ];
} };
var importing = false;
function importAlert(title, msg) { try { UIAlertView.show({ title: title, message: msg, buttons: ["OK"] }, function () {}); } catch (e) { console.error(title + ": " + msg); } }
function importFiles() {
  if (importing) return;
  importing = true;
  try {
    files.import({ types: ["audio/*"], multiple: true, to: IMP_DIR }, function (paths, error) {
      importing = false;
      if (error) { importAlert("Import Failed", String(error)); return; }
      if (!paths || !paths.length) return;
      var added = paths.map(function (rel) { var t = impTrack(rel); T.push(t); return t; }), left = added.length;
      saveImported(); buildLibrary(); rev++;
      added.forEach(function (t) {
        queueScan(t, function () {
          if (--left > 0) return;
          importAlert("Import Complete", added.length + (added.length === 1 ? " song" : " songs") + " added to Songs.");
        });
      });
    });
  } catch (e) { importing = false; importAlert("Import Failed", String(e)); }
}


var scanQ = [], scanning = false;
function hash(str) { var h = 5381; for (var i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(16); }
var libT = null;
function libChanged() {
  if (libT) return;
  libT = setTimeout(function () { libT = null; saveImported(); buildLibrary(); rev++; }, 350);
}
function queueScan(t, cb) {
  scanQ.push({ t: t, cb: cb });
  if (!scanning) { scanning = true; setTimeout(scanNext, 40); }
}
function scanNext() {
  var job = scanQ.shift();
  if (!job) { scanning = false; return; }
  readTags(job.t, function () { try { if (job.cb) job.cb(); } catch (e) { console.error("scan cb: " + e); } setTimeout(scanNext, 30); });
}
function readTags(t, done) {
  var r = null;
  if (T.indexOf(t) < 0) return done();
  try { if (files.exists(t.rel)) r = Tags.scan(files.readBase64(t.rel)); } catch (e) { console.error("tags " + t.rel + ": " + e); }
  if (r) {
    if (r.title) t.title = r.title;
    if (r.artist || r.albumartist) t.artist = r.artist || r.albumartist;
    if (r.album) t.album = r.album;
    if (r.genre) t.genre = r.genre;
  }
  t.tg = 1;
  function finish() { if (T.indexOf(t) >= 0) libChanged(); done(); }
  if (r && r.pic && !t.art) savePic(t, r.pic, finish); else finish();
}
function savePic(t, pic, cb) {
  var rel = "art/" + String(t.rel).replace(/^.*\//, "").replace(/[^A-Za-z0-9]+/g, "_").substr(0, 40) + "_" + hash(t.rel) + "." + pic.ext, at = 0, CHUNK = 49152;
  function drop() { try { files.remove(rel); } catch (e) {} }
  try { files.mkdir("art"); drop(); } catch (e) { return cb(); }
  (function next() {
    if (T.indexOf(t) < 0) { drop(); return cb(); }
    try { files.appendBase64(rel, pic.chunk(at, CHUNK)); } catch (e) { console.error("cover: " + e); drop(); return cb(); }
    at += CHUNK;
    if (at < pic.len) { setTimeout(next, 0); return; }
    t.artRel = rel; t.art = "files/" + rel; t.aw = pic.w; t.ah = pic.h; ARTDIM[t.art] = [pic.w, pic.h];
    cb();
  })();
}


function removeTrack(i) {
  var t = T[i];
  if (!t) return;
  if (t.imp) {
    try { files.remove(t.rel); } catch (e) {}
    if (t.artRel) { try { files.remove(t.artRel); } catch (e) {} }
  } else if (t.file) {
    REMOVED.push(t.file);
    try { storage.set("removed", REMOVED); } catch (e) {}
  }
  if (cur === i) { stopAll(); cur = -1; } else if (cur > i) cur--;
  queue = queue.filter(function (q) { return q !== i; }).map(function (q) { return q > i ? q - 1 : q; });
  if (cur >= 0) { qi = queue.indexOf(cur); if (qi < 0) { queue = [cur]; qi = 0; } } else { queue = []; qi = 0; }
  T.splice(i, 1);
  saveImported(); buildLibrary();
  cfIdx = clamp(cfIdx, 0, Math.max(0, albums.length - 1)); cfPos = cfIdx;
  rev++;
}
function confirmDelete(t) {
  try {
    UIAlertView.show({ title: "Delete Song", message: "\u201C" + t.title + "\u201D will be removed from SpringPod.", buttons: ["Cancel", "Delete"] }, function (b) {
      if (b !== 1) return;
      var k = T.indexOf(t);
      if (k < 0) return;
      removeTrack(k);
      var n = menuItems(deleteMenu).length;
      deleteMenu.sel = clamp(deleteMenu.sel, 0, Math.max(0, n - 1));
      deleteMenu.top = clamp(deleteMenu.top, 0, Math.max(0, n - VIS));
      if (deleteMenu.sel < deleteMenu.top) deleteMenu.top = deleteMenu.sel;
      if (deleteMenu.sel >= deleteMenu.top + VIS) deleteMenu.top = deleteMenu.sel - VIS + 1;
    });
  } catch (e) { importAlert("Delete Failed", String(e)); }
}
var deleteMenu = { title: "Delete Songs", panel: true, make: function () {
  var idx = byTitle.slice();
  if (!idx.length) return [{ label: songsLabel(0) }];
  return idx.map(function (ti) {
    var t = T[ti];
    return { label: t.title, art: artOf(t), info: [t.title, t.artist], playing: ti === cur, go: function () { confirmDelete(t); } };
  });
} };

var extrasMenu = { title: "Extras", panel: true, make: function () {
  return [
    { label: "Clocks", sub: true, pv: function () { return icSpec("clock", "Clocks", ""); }, go: function () { mode = "clock"; } },
    { label: "Games", sub: true, pv: function () { return icSpec("gamepad", "Games", GM ? GM.list.length + " Games" : ""); }, go: function () { push(gamesMenu); } },
    { label: "Stopwatch", sub: true, pv: function () { return icSpec("stopwatch", "Stopwatch", ""); }, go: function () { mode = "stopwatch"; if (sw.run) wake(); } },
    { label: L("sleepTimerTitle", "Sleep Timer"), sub: true, pv: function () { return icSpec("moon", L("sleepTimerTitle", "Sleep Timer"), sleepVal()); }, val: (sleepAt || sleepEnd) ? sleepVal() : null, go: function () { push(sleepMenu); } }
  ];
} };
function openGame(make) { game = make(); game.start(); mode = "game"; wake(); }
var gamesMenu = { title: "Games", panel: true, make: function () {
  if (!GM) return [{ label: "Games unavailable" }];
  return GM.list.map(function (e) { return { label: e[0], sub: true, pv: function () { return icSpec("gamepad", e[0], ""); }, go: function () { openGame(e[1]); } }; });
} };
var aboutMenu = { get title() { return L("aboutScreenTitle", "About"); }, make: function () {
  var mins = Math.round(T.reduce(function (s, t) { return s + t.dur; }, 0) / 60);
  var rows = [{ label: "SpringPod " + VERSION }, { label: L("songsScreenTitle", "Songs"), val: String(T.length) }, { label: L("albumsScreenTitle", "Albums"), val: String(albums.length) }, { label: "Play time", val: mins + " min" }];
  if (!T.length) rows.push({ label: "Add songs: Music > Import Files" });
  return rows;
} };
var SENS_KEYS = ["veryLow", "low", "medium", "high"], SENS_EN = ["Very Low", "Low", "Medium", "High"];
var settingsMenu = { get title() { return L("settingsScreenTitle", "Settings"); }, panel: true, make: function () {
  var repeatVal = [L("tileValueOff", "Off"), L("repeatModeOne", "One"), L("repeatModeAll", "All")][prefs.repeat];
  var shuffleVal = prefs.shuffle ? L("songsScreenTitle", "Songs") : L("tileValueOff", "Off");
  var sensVal = L(SENS_KEYS[prefs.sens], SENS_EN[prefs.sens]);
  var langName = I18N && I18N.names[prefs.lang] ? I18N.names[prefs.lang] : "English";
  return [
    { label: L("shuffleSettingTitle", "Shuffle"), val: shuffleVal, pv: function () { return icSpec("shuffle", L("shuffleSettingTitle", "Shuffle"), shuffleVal); }, go: function () { prefs.shuffle = !prefs.shuffle; save(); } },
    { label: L("repeatModeSettingTitle", "Repeat"), val: repeatVal, pv: function () { return icSpec("repeat", L("repeatModeSettingTitle", "Repeat"), repeatVal); }, go: function () { prefs.repeat = (prefs.repeat + 1) % 3; save(); } },
    { label: L("languageScreenTitle", "Language"), sub: true, pv: function () { return icSpec("globe", L("languageScreenTitle", "Language"), langName); }, go: function () { openLanguage(false); } },
    { label: L("clickWheelSettingTitle", "Click Wheel Sounds"), val: onOff(prefs.sound), pv: function () { return icSpec("speaker", L("clickWheelSettingTitle", "Click Wheel Sounds"), onOff(prefs.sound)); }, go: function () { prefs.sound = !prefs.sound; save(); } },
    { label: L("clickWheelSensitivitySettingTitle", "Click Wheel Sensitivity"), val: sensVal, pv: function () { return icSpec("wheel", L("clickWheelSensitivitySettingTitle", "Click Wheel Sensitivity"), sensVal); }, go: function () { prefs.sens = (prefs.sens + 1) % 4; save(); } },
    { label: "Glare", val: onOff(prefs.glare), pv: function () { return icSpec("sun", "Glare", onOff(prefs.glare)); }, go: function () { prefs.glare = !prefs.glare; save(); } },
    { label: "LCD Recreation", val: onOff(prefs.lcd), pv: function () { return icSpec("screen", "LCD Recreation", onOff(prefs.lcd)); }, go: function () { prefs.lcd = !prefs.lcd; save(); } },
    { label: "Font", val: prefs.font === "system" ? "System" : "iPod", pv: function () { return icSpec(null, "Font", prefs.font === "system" ? "System" : "iPod", { glyph: "Aa" }); }, go: function () { prefs.font = prefs.font === "system" ? "ipod" : "system"; save(); } },
    { label: L("themeSettingTitle", "Theme"), sub: true, pv: function () { return icSpec(null, L("themeSettingTitle", "Theme"), "", { sw: [prefs.frame, prefs.wheel] }); }, go: function () { push(presetsMenu()); } },
    { label: "Frame Color", sub: true, swatch: prefs.frame, pv: function () { return icSpec(null, "Frame Color", prefs.frame.toUpperCase(), { sw: [prefs.frame] }); }, go: function () { push(colorMenu("frame")); } },
    { label: "Wheel Color", sub: true, swatch: prefs.wheel, pv: function () { return icSpec(null, "Wheel Color", prefs.wheel.toUpperCase(), { sw: [prefs.wheel] }); }, go: function () { push(colorMenu("wheel")); } },
    { label: L("aboutScreenTitle", "About"), sub: true, pv: function () { return icSpec("info", L("aboutScreenTitle", "About"), "SpringPod " + VERSION); }, go: function () { push(aboutMenu); } },
    { label: L("resetSettingsTitle", "Reset Settings"), pv: function () { return icSpec("reset", L("resetSettingsTitle", "Reset Settings"), ""); }, go: function () { prefs = Object.assign({}, DEFAULTS); LANG = prefs.lang; vol = prefs.volume; UIMusic.volume = vol; save(); } }
  ];
} };


var langFirst = false;
var langMenu = { get title() { return L("languageScreenTitle", "Language"); }, make: function () {
  if (!I18N) return [{ label: "English", check: true }];
  return I18N.order.map(function (code) {
    return { label: I18N.names[code], check: code === prefs.lang, go: function () { chooseLanguage(code); } };
  });
} };
function focusLanguage() {
  var i = I18N ? Math.max(0, I18N.order.indexOf(prefs.lang)) : 0, n = I18N ? I18N.order.length : 1;
  langMenu.sel = i; langMenu.top = clamp(i - Math.floor(VIS / 2), 0, Math.max(0, n - VIS));
}
function openLanguage(first) {
  langFirst = !!first;
  if (first) { langMenu.sel = 0; langMenu.top = 0; stack.push(langMenu); rev++; }
  else push(langMenu);
  focusLanguage();
}
function finishLanguageSetup() {
  langFirst = false;
  try { storage.set("langSet", 1); } catch (e) {}
}
function chooseLanguage(code) {
  prefs.lang = code; LANG = code; save();
  LAY_C = {}; LAY_N = 0;
  if (langFirst) {
    finishLanguageSetup();
    if (top() === langMenu && stack.length > 1) { var gone = stack.pop(); startSlide("pop", gone); }
  }
}

var rootMenu = { title: "SpringPod", panel: true, make: function () {
  var it = [
    { label: L("musicMenuScreenTitle", "Music"), sub: true, pv: showSpec, go: function () { push(musicMenu); } },
    { label: "Extras", sub: true, pv: function () { return icSpec("grid", "Extras", "Clocks, Games & more"); }, go: function () { push(extrasMenu); } },
    { label: L("settingsScreenTitle", "Settings"), sub: true, pv: function () { return icSpec("gear", L("settingsScreenTitle", "Settings"), "SpringPod " + VERSION); }, go: function () { push(settingsMenu); } },
    { label: L("shuffleSongsMenuTitle", "Shuffle Songs"), pv: function () { return icSpec("shuffle", L("shuffleSongsMenuTitle", "Shuffle Songs"), T.length ? songsLabel(T.length) : L("noMusicFilesFound", "No Music")); }, go: function () { if (T.length) { playList(shuffle(allIdx()), 0, true); openNP(); } } }
  ];
  if (cur >= 0) it.push({ label: L("nowPlayingScreenTitle", "Now Playing"), sub: true, pv: npSpec, go: openNP });
  return it;
} };
push(rootMenu);
var langDone = false;
try { langDone = !!storage.get("langSet"); } catch (e) {}
if (!langDone && I18N) openLanguage(true);


var CLICK = null;
try { CLICK = UISound.load("assets/sounds/ipod_click.wav"); } catch (e) { console.warn("click sound unavailable: " + e); }
function clickSound() { if (prefs.sound && CLICK) { try { CLICK.play(0.7); } catch (e) {} } }

var sleepAt = 0, sleepEnd = false, sleepSel = 0;
function sleepStop() { sleepAt = 0; sleepEnd = false; sleepSel = 0; try { UIMusic.stop(); } catch (e) {} playing = false; rev++; }
function sleepLeft() { return sleepAt ? Math.max(0, Math.ceil((sleepAt - Date.now()) / 1000)) : 0; }
function sleepVal() { if (sleepEnd) return L("sleepTimerEndOfCurrentSong", "End of Current Song"); if (sleepAt) return fmt(sleepLeft()); return L("tileValueOff", "Off"); }
var SLEEP_MIN = [5, 10, 15, 30, 45, 60, 90];
var sleepMenu = { get title() { return L("sleepTimerTitle", "Sleep Timer"); }, make: function () {
  var rows = [{ label: L("tileValueOff", "Off"), check: !sleepAt && !sleepEnd, go: function () { sleepAt = 0; sleepEnd = false; sleepSel = 0; } }];
  SLEEP_MIN.forEach(function (m) {
    rows.push({ label: L("sleepTimerMinutes", "{minutes} Minutes").replace("{minutes}", m), check: !!sleepAt && sleepSel === m, go: function () { sleepEnd = false; sleepSel = m; sleepAt = Date.now() + m * 60000; } });
  });
  rows.push({ label: L("sleepTimerEndOfCurrentSong", "End of Current Song"), check: sleepEnd, go: function () { sleepAt = 0; sleepSel = 0; sleepEnd = true; } });
  if (sleepAt) rows.push({ label: L("sleepTimerRemainingLabel", "Remaining"), val: fmt(sleepLeft()) });
  return rows;
} };

var batt = 1, battChg = false;
try {
  var dev = UIDevice.currentDevice;
  if (dev.batteryLevel >= 0) batt = dev.batteryLevel;
  battChg = dev.batteryState === UIDeviceBatteryState.charging;
  dev.onBatteryChange = function (lv, st) { batt = lv >= 0 ? lv : 1; battChg = st === UIDeviceBatteryState.charging; rev++; };
} catch (e) { console.warn("battery unavailable: " + e); }

function gameWake() { if (game && game.live) wake(); }
function wheelStep(dir) {
  if (mode === "game") { if (game) { game.wheel(dir); gameWake(); } return; }
  if (mode === "rgb") { ed.rgb[ed.ch] = clamp(ed.rgb[ed.ch] + dir * 5, 0, 255); editorApply(); return; }
  if (mode === "np") {
    if (scrub) { scrubPos = clamp(scrubPos + dir * Math.max(5, T[cur].dur / 40), 0, T[cur].dur - 0.05); scrubAt = Date.now(); }
    else { vol = clamp(Math.round((vol + dir * 0.05) * 100) / 100, 0, 1); UIMusic.volume = vol; prefs.volume = vol; volUntil = Date.now() + 1500; saveSoon(); }
    return;
  }
  if (mode === "cf") {
    var ci = clamp(cfIdx + dir, 0, Math.max(0, albums.length - 1));
    if (ci !== cfIdx) { cfIdx = ci; clickSound(); wake(); }
    return;
  }
  if (mode !== "menu") return;
  var m = top(), n = menuItems(m).length, s = clamp(m.sel + dir, 0, n - 1);
  if (s !== m.sel) {
    m.sel = s; if (s < m.top) m.top = s; if (s >= m.top + VIS) m.top = s - VIS + 1;
    clickSound(); wake();
  }
}
function centerPress() {
  wake();
  if (mode === "game") { if (game) { game.center(); gameWake(); } return; }
  if (mode === "rgb") { if (ed.ch < 2) ed.ch++; else editorDone(); return; }
  if (mode === "np") {
    if (scrub) commitScrub(); else if (T[cur].dur > 0) { scrub = true; scrubPos = pos; scrubAt = Date.now(); }
    return;
  }
  if (mode === "cf") { if (albums.length) { var a = albums[cfIdx]; mode = "menu"; push(songsMenu(a.name, a.idx)); } return; }
  if (mode === "stopwatch") { swToggle(); return; }
  if (mode !== "menu") return;
  var m = top(), it = menuItems(m)[m.sel];
  if (it && it.go) { it.go(); rev++; }
}
function menuButton() {
  wake();
  if (mode === "game") { if (game && game.menu()) { gameWake(); return; } game = null; mode = "menu"; rev++; return; }
  if (mode === "rgb") { editorDone(); return; }
  if (scrub) { scrub = false; return; }
  if (mode === "cf") { mode = "menu"; startTr("out"); return; }
  if (mode !== "menu") { mode = "menu"; return; }
  if (stack.length > 1) { var gone = stack.pop(); startSlide("pop", gone); if (gone === langMenu && langFirst) finishLanguageSetup(); }
}


function goHome() {
  if (stack.length < 2 || langFirst || mode === "game") return;
  scrub = false; ed = null; mode = "menu"; tr = null;
  var prev = top();
  stack.length = 1; rev++;
  startSlide("pop", prev);
}

function ui(c, name, x, y, w, h, a) { c.image("assets/ui/" + name + ".png", x, y, w, h, a == null ? 1 : a); }
var BLUE = ["#4aa6ee", "#2186d6"];
var PANEL_BG = ["#6283a3", "#3a4a60"], ART_BG = ["#a6abb1", "#464a4f"], TXT = "#000000";
function linen(c, x, y, w, h, a) { c.save(); c.alpha(a); c.fillRect(x, y, w, h, c.pattern("assets/ui/linen.png", 0.5)); c.restore(); }

var LIN_W = 288, LIN_H = 512;
function panelLinen(c, x, y, w, h) {
  c.image("assets/ui/linen_bg.png", x, y, w, h, 1, [0, 0, Math.min(LIN_W, w * 2), Math.min(LIN_H, h * 2)]);
}
function menuShadow(c, x, h) {
  c.fillRect(x, HEAD, 9, h - HEAD, c.linearGradient(x, 0, x + 9, 0, [[0, "#000000a0"], [0.35, "#00000050"], [1, "#00000000"]]));
}

var GM = null;
try {
  GM = require("scripts/games.js")({
    LW: LW, LH: LH, HEAD: HEAD, clamp: clamp, ctext: ctext, BLUE: BLUE, header: header, T: T, Path: UIBezierPath,
    playClip: function (i) {
      var t = T[i], k = Math.floor(Math.random() * Math.max(1, t.steps));
      playing = false;
      if (t.path) {
        try { UIMusic.volume = vol; UIMusic.play(t.path, false); if (t.dur > 40) UIMusic.seek(Math.random() * (t.dur - 20)); } catch (e) { console.error("clip failed: " + e); }
        return;
      }
      try { UIMusic.volume = vol; UIMusic.play(tailPath(t, k), false); } catch (e) { console.error("clip failed: " + e); }
    },
    stopClip: function () { try { UIMusic.stop(); } catch (e) {} playing = false; }
  });
} catch (e) { console.warn("games unavailable: " + e); }
var pressed = false;


function grain(c, x, y, w, h, base) {
  var l = clamp(lum(base) * 255, 8, 247);
  c.save(); c.alpha(Math.min(0.8, 20 / (255 - l)));
  c.fillRect(x, y, w, h, c.pattern("assets/ui/grain_w.png", 0.5)); c.restore();
  c.save(); c.alpha(Math.min(0.8, 20 / l));
  c.fillRect(x, y, w, h, c.pattern("assets/ui/grain_b.png", 0.5)); c.restore();
}
var HS_CUTS = [0, 120, 330, 450, 500, 900, 940, 989], HS_K = 960 / 592, HS_S = 320 / 592;
var body = new UIView({ frame: [0, 0, W, H], draw: function (c) {
  var f = prefs.frame, ov = lum(f) < 0.55 ? "assets/ui/hs_d.png" : "assets/ui/hs_l.png";
  var dl = [0, HS_DL, 0, HS_DG, 0, HS_DB, 0];
  c.save(); c.clipRect(0, 0, W, H, 30);
  c.fillRect(0, 0, W, H, f);
  var y = 0;
  for (var i = 0; i < 7; i++) {
    var h = (HS_CUTS[i + 1] - HS_CUTS[i]) * HS_S + dl[i], y0 = Math.round(y), y1 = i < 6 ? Math.round(y + h) : H;
    var sy = Math.round(HS_CUTS[i] * HS_K), sh = Math.round(HS_CUTS[i + 1] * HS_K) - sy;
    if (y1 > y0) c.image(ov, 0, y0, W, y1 - y0, 1, [0, sy, 960, sh]);
    y += h;
  }
  grain(c, 0, 0, W, H, f);
  c.restore();

  c.save(); c.shadow("#00000058", 2.5, 0, 1); c.fillRect(LCD_X, TOP, LCD_W, LCD_H, "#000000", 5); c.restore();
  c.line(LCD_X + 5, LCD_BOT + 1, LCD_X + LCD_W - 5, LCD_BOT + 1, lum(f) < 0.3 ? "#ffffff30" : "#ffffff80", 1);
} });
function pad2hex(v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? "0" : "") + v.toString(16); }

function speaker(c, x, y, muted) { if (muted) ui(c, "volume_mute", x, y, 10, 10); else ui(c, "volume", x, y, 13.75, 10); }
function header(c, title, hw) {
  hw = hw == null ? LW : hw;
  c.fillRect(0, 0, hw, HEAD, c.linearGradient(0, 0, 0, HEAD, ["#efefef", "#abadb0"]));
  c.line(0, HEAD - 0.5, hw, HEAD - 0.5, "#8c8e92", 1);
  var bx = hw - 28, px = bx - 18, hasP = cur >= 0;
  var sx = (hasP ? px - 18 : px) - 2;
  ctext(c, title, 5, 13, { size: 11, bold: true, color: "#000000", maxWidth: Math.max(30, sx - 9) });
  c.strokeRect(bx, 4, 20, 10, "#55575b", 1, 2); c.fillRect(bx + 20, 7, 2, 4, "#55575b");
  var bl = clamp(batt, 0, 1), bw = Math.max(1, Math.round(14 * bl));
  if (bl > 0) c.fillRect(bx + 2, 6, bw, 6, c.linearGradient(0, 6, 0, 12, bl <= 0.2 && !battChg ? ["#be836f", "#923e1f"] : ["#86d873", "#2f9a2a"]), 1);
  if (hasP) {
    if (playing) ui(c, "play", px, 3, 10.15, 12); else ui(c, "pause", px, 3, 9.7, 12);
  }
  speaker(c, sx, 4, vol === 0);
}

function tiltOval(path, cx, cy, rx, ry, deg) {
  var a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  for (var i = 0; i < 28; i++) {
    var t = i / 28 * 2 * Math.PI, ex = rx * Math.cos(t), ey = ry * Math.sin(t);
    var px = cx + ex * ca - ey * sa, py = cy + ex * sa + ey * ca;
    if (i) path.lineTo(px, py); else path.moveTo(px, py);
  }
  path.close();
}

var PV_FADE = 0.22, SS_DUR = 7, SS_X = 1;
var fx = { menu: null, cur: null, prev: null, t0: 0 };
var ss = { a: null, b: null, i: 0, ib: 0, cache: -1, list: [] };
var PVI = { note: ["assets/ui/music_note.png", 175, 200] };
["gear", "shuffle", "repeat", "globe", "speaker", "wheel", "sun", "screen", "info", "reset", "grid", "clock", "stopwatch", "gamepad", "moon", "import", "trash"].forEach(function (n) {
  PVI[n] = ["assets/ui/pv_" + n + ".png", 128, 128];
});
function ssArts() {
  if (ss.cache !== rev) {
    ss.cache = rev;
    ss.list = albums.filter(function (a) { return a.art !== DEF_ART && !BADART[a.art]; }).map(function (a) { return a.art; });
  }
  return ss.list;
}
function ssSlide(path, t0) { return { path: path, t0: t0 || Date.now(), dir: Math.random() < 0.5 ? 1 : -1 }; }
function ssPick(not) {
  var l = ssArts(), j = Math.floor(Math.random() * l.length);
  if (l.length > 1) while (j === not) j = Math.floor(Math.random() * l.length);
  return j;
}
function ssStart() {
  var l = ssArts();
  if (!l.length) { ss.a = ss.b = null; return; }
  ss.i = ssPick(-1); ss.a = ssSlide(l[ss.i]); ss.b = null;
}
function icSpec(icon, title, text, extra) {
  var sp = { kind: "ic", icon: icon, title: title, text: text == null ? "" : String(text) };
  if (extra) for (var k in extra) sp[k] = extra[k];
  sp.k = "ic|" + (icon || "") + "|" + title + "|" + (sp.glyph || "") + (sp.sw ? "|sw" : "");
  return sp;
}
function showSpec() {
  if (ssArts().length) return { kind: "show", k: "show" };
  return icSpec("note", L("musicMenuScreenTitle", "Music"), T.length ? songsLabel(T.length) : L("noMusicFilesFound", "No Music"));
}
function npSpec() {
  var t = T[cur];
  return { kind: "art", k: "np|" + cur, art: artOf(t), cap: [t.title, t.artist] };
}
function pvSpecOf(m) {
  var items = menuItems(m), it = items[m.sel], p = it && it.pv;
  if (typeof p === "function") p = p();
  if (p) return p;
  if (it && it.art) return { kind: "art", k: "a|" + it.art + "|" + (it.info ? it.info[0] : ""), art: it.art, cap: it.info };
  if (cur >= 0) return npSpec();
  return icSpec("note", L("musicMenuScreenTitle", "Music"), T.length ? songsLabel(T.length) : L("noMusicFilesFound", "No Music"));
}
function pvSync() {
  if (mode !== "menu") return;
  var m = top();
  if (!m || !m.panel) { fx.menu = null; fx.cur = null; fx.prev = null; return; }
  var sp = pvSpecOf(m);
  if (fx.menu !== m || !fx.cur) {
    fx.menu = m; fx.cur = sp; fx.prev = null;
    if (sp.kind === "show") ssStart();
    return;
  }
  if (sp.k === fx.cur.k) { fx.cur = sp; return; }
  fx.prev = fx.cur; fx.cur = sp; fx.t0 = Date.now();
  if (sp.kind === "show") ssStart();
}
function kb(c, s, gx, gy, gw, gh, al) {
  var path = s.path, d = ARTDIM[path] || [ART_PX, ART_PX], q = Math.min(d[0], d[1]), ox = (d[0] - q) / 2, oy = (d[1] - q) / 2;
  var p = clamp((Date.now() - s.t0) / (SS_DUR * 1000), 0, 1), z = 1 + 0.2 * p, asp = gw / gh;
  var wh = q / z, ww = Math.min(q, wh * asp), u = s.dir > 0 ? p : 1 - p;
  try { c.image(path, gx, gy, gw, gh, al, [ox + (q - ww) * u, oy + (q - wh) * 0.5, ww, wh]); }
  catch (e) { BADART[path] = 1; }
}
function drawShow(c, gx, gy, gw, gh, al) {
  var l = ssArts();
  if (!l.length) return;
  var now = Date.now();
  if (!ss.a) ssStart();
  if (!ss.a) return;
  if (!ss.b && now - ss.a.t0 >= (SS_DUR - SS_X) * 1000) { ss.ib = ssPick(ss.i); ss.b = ssSlide(l[ss.ib], ss.a.t0 + (SS_DUR - SS_X) * 1000); }
  if (ss.b && now - ss.b.t0 >= SS_X * 1000) { ss.a = ss.b; ss.i = ss.ib; ss.b = null; }
  c.save(); c.clipRect(gx, gy, gw, gh);
  kb(c, ss.a, gx, gy, gw, gh, al);
  if (ss.b) kb(c, ss.b, gx, gy, gw, gh, al * clamp((now - ss.b.t0) / (SS_X * 1000), 0, 1));
  c.restore();
}
function drawIc(c, sp, gx, gy, gw, gh, al) {
  c.save(); if (al < 1) c.alpha(al);
  panelLinen(c, gx, gy, gw, gh);
  var cx = gx + gw / 2, cy = gy + gh * 0.47, tw = gw - 14, ih = 64;
  c.save(); c.shadow("#00000066", 3, 0, 2);
  ctext(c, sp.title, cx, gy + 22, { size: 13, bold: true, color: "#ffffff", align: "center", maxWidth: tw });
  if (sp.icon && PVI[sp.icon]) {
    var ic = PVI[sp.icon]; ih = sp.icon === "note" ? 84 : 64;
    var iw = ih * ic[1] / ic[2];
    c.image(ic[0], cx - iw / 2, cy - ih / 2, iw, ih, 1);
  } else if (sp.glyph) {
    ctext(c, sp.glyph, cx, cy + 12, { size: 46, bold: true, color: "#ffffff", align: "center" });
  } else if (sp.sw) {
    c.circle(cx, cy, 34, "#ffffff", 0); c.circle(cx, cy, 31, sp.sw[0], 0);
    if (sp.sw[1]) { c.circle(cx, cy, 15, "#ffffff", 0); c.circle(cx, cy, 13, sp.sw[1], 0); }
  }
  if (sp.text) ctext(c, sp.text, cx, cy + ih / 2 + 26, { size: 11, bold: true, color: "#ffffff", align: "center", maxWidth: tw });
  c.restore();
  c.restore();
}
function drawArtPanel(c, sp, gx, gy, gw, gh, al) {
  c.save(); if (al < 1) c.alpha(al);
  panelLinen(c, gx, gy, gw, gh);
  var as = Math.max(60, Math.min(gw - 22, gh - 74, 112)), ay = gy + Math.max(10, Math.round((gh - (as + 44)) * 0.4));
  c.save(); c.shadow("#00000070", 4, 0, 2); img(c, sp.art, gx + (gw - as) / 2, ay, as, as); c.restore();
  if (sp.cap) {
    c.save(); c.shadow("#00000050", 2, 0, 1);
    ctext(c, sp.cap[0], gx + gw / 2, ay + as + 19, { size: 12, bold: true, color: "#ffffff", align: "center", maxWidth: gw - 10 });
    ctext(c, sp.cap[1], gx + gw / 2, ay + as + 35, { size: 11, color: "#d9dce1", align: "center", maxWidth: gw - 10 });
    c.restore();
  }
  c.restore();
}
function drawSpec(c, sp, gx, gy, gw, gh, al) {
  if (sp.kind === "show") drawShow(c, gx, gy, gw, gh, al);
  else if (sp.kind === "art") drawArtPanel(c, sp, gx, gy, gw, gh, al);
  else drawIc(c, sp, gx, gy, gw, gh, al);
}
function drawMenu(c, mm, o) {
  o = o || {};
  var m = mm || top(), items = menuItems(m), pw = m.panel ? PANEL_W : 0, mw = LW - pw;
  if (o.part !== "panel") {
    c.save();
    c.fillRect(0, 0, mw, LH, "#ffffff");
    for (var i = 0; i < VIS; i++) {
      var idx = m.top + i; if (idx >= items.length) break;
      var it = items[idx], y = HEAD + i * ROW, sel = idx === m.sel, fg = sel ? "#ffffff" : (it.red ? "#d6261c" : TXT);
      if (sel) c.fillRect(0, y, mw, ROW, c.linearGradient(0, y, 0, y + ROW, BLUE));
      var right = 8;
      if (it.sub) {
        if (sel) ui(c, "arrow", mw - 24, y + (ROW - 24) / 2, 24, 24);
        right = 20;
      }
      if (it.playing) { if (!sel) ui(c, "volume", mw - right - 16, y + (ROW - 11.64) / 2, 16, 11.64); right += 22; }
      if (it.swatch) {
        var sx = mw - right - 18;
        c.fillRect(sx, y + 5, 18, 12, it.swatch, 3);
        c.strokeRect(sx + 0.5, y + 5.5, 17, 11, sel ? "#ffffffcc" : "#00000040", 1, 3);
        right += 24;
      }
      if (it.check) {
        c.strokePath(new UIBezierPath().moveTo(mw - right - 12, y + 11.5).lineTo(mw - right - 8.5, y + 15).lineTo(mw - right - 2, y + 7), sel ? "#ffffff" : "#1f1f1f", 2, { cap: "round", join: "round" });
        right += 18;
      }
      var vw = 0;
      if (it.val) { vw = fmeasure(it.val, { size: 12 }); ctext(c, it.val, mw - right, y + 15, { size: 12, color: sel ? "#ffffff" : TXT, align: "right" }); }
      ctext(c, it.label, 8, y + 15, { size: 12, bold: true, color: fg, maxWidth: mw - right - vw - 16 });
    }
    if (items.length > VIS) {
      var bh = Math.max(14, (LH - HEAD) * VIS / items.length), by = HEAD + (LH - HEAD - bh) * (m.top / (items.length - VIS));
      c.fillRect(mw - 4, by, 3, bh, "#00000040", 1.5);
    }
    c.restore();
  }
  if (m.panel && o.part !== "list") {
    var gx = mw, gy = HEAD, gw = pw, gh = LH - HEAD, live = (m === top() && !o.part && mode === "menu");
    c.save(); c.clipRect(gx, gy, gw, gh);
    if (live) {
      pvSync();
      var e = (Date.now() - fx.t0) / 1000;
      if (fx.prev && e < PV_FADE) { drawSpec(c, fx.prev, gx, gy, gw, gh, 1); drawSpec(c, fx.cur, gx, gy, gw, gh, e / PV_FADE); }
      else drawSpec(c, fx.cur || pvSpecOf(m), gx, gy, gw, gh, 1);
    } else drawSpec(c, pvSpecOf(m), gx, gy, gw, gh, 1);
    c.restore();
    if (o.part !== "panel") menuShadow(c, gx, LH);
  }
  if (!o.noHeader) header(c, m.title, LW);
}


function perspArt(c, path, x0, cy, wd, hL, hR, alpha, n) {
  var ab = artBox(path), q = ab[2], sx = ab[0], sy = ab[1], rs = sy + q * 0.55, rq = q * 0.45, sn = q / n;
  var sw_ = wd / n + 0.8, i, hh, b, rh, a2 = 0.55 * alpha;
  for (i = 0; i < n; i++) {
    hh = n === 1 ? hL : hL + (hR - hL) * (i + 0.5) / n;
    if (i === 0 && ARTDIM[path]) {

      try { c.image(path, x0, cy - hh / 2, sw_, hh, alpha, [sx, sy, sn, q]); }
      catch (e) {
        BADART[path] = 1; path = DEF_ART; ab = artBox(path); q = ab[2]; sx = ab[0]; sy = ab[1]; rs = sy + q * 0.55; rq = q * 0.45; sn = q / n;
        c.image(path, x0, cy - hh / 2, sw_, hh, alpha, [sx, sy, sn, q]);
      }
    } else c.image(path, x0 + wd * i / n, cy - hh / 2, sw_, hh, alpha, [sx + sn * i, sy, sn, q]);
  }

  c.save(); c.scale(1, -1);
  for (i = 0; i < n; i++) {
    hh = n === 1 ? hL : hL + (hR - hL) * (i + 0.5) / n;
    rh = hh * 0.45; b = cy + hh / 2;
    c.image(path, x0 + wd * i / n, -(b + rh), sw_, rh, a2, [sx + sn * i, rs, sn, rq]);
  }
  c.restore();
  for (i = 0; i < n; i++) {
    hh = n === 1 ? hL : hL + (hR - hL) * (i + 0.5) / n;
    rh = hh * 0.45; b = cy + hh / 2;
    c.fillRect(x0 + wd * i / n - 0.2, b, sw_ + 0.4, rh + 1, c.linearGradient(0, b, 0, b + rh, ["#ffffff66", "#ffffff"]));
  }
}

function bar(c, x, y, w, f, scrubbing) {
  var bh = 12, by = y - 4.5, fw = w * clamp(f, 0, 1);
  ui(c, "gloss_overlay", x, by, w, bh);
  if (scrubbing) ui(c, "scrubber", x + fw - bh / 2, by, bh, bh);
  else if (fw > 1) ui(c, "gloss_blue", x, by, fw, bh);
}
function drawNP(c) {
  var t = T[cur], cy = Math.round(HEAD + 0.4 * (LH - HEAD)), tx = 138, by = LH - 18, mw_ = LW - tx - 10;
  header(c, L("nowPlayingScreenTitle", "Now Playing"));
  perspArt(c, artOf(t), 10, cy, 104, 118, 106, 1, 12);
  ctext(c, t.title, tx, cy - 11, { size: 14, bold: true, color: "#000000", maxWidth: mw_ });
  ctext(c, t.artist, tx, cy + 9, { size: 12, color: "#707074", maxWidth: mw_ });
  ctext(c, t.album, tx, cy + 28, { size: 12, color: "#707074", maxWidth: mw_ });
  ctext(c, (qi + 1) + " " + L("commonOfText", "of") + " " + queue.length, tx, cy + 46, { size: 10, color: "#a0a1a6" });
  var flags = [prefs.shuffle ? L("shuffleSettingTitle", "Shuffle") : null, prefs.repeat === 1 ? L("repeatModeSettingTitle", "Repeat") + " " + L("repeatModeOne", "One") : (prefs.repeat === 2 ? L("repeatModeSettingTitle", "Repeat") + " " + L("repeatModeAll", "All") : null)].filter(Boolean).join("  ·  ");
  if (flags) ctext(c, flags, tx, cy + 62, { size: 10, bold: true, color: "#1766cc", maxWidth: mw_ });
  for (var k = 0; k < 3; k++) { c.fillRect(LW - 27, HEAD + 14 + k * 4, 2, 2, "#8c8e93"); c.fillRect(LW - 23, HEAD + 14 + k * 4, 10, 2, "#8c8e93"); }

  var showVol = !scrub && Date.now() < volUntil, s = scrub ? scrubPos : pos;
  var lt = showVol ? "Volume" : fmt(s), rt = showVol ? Math.round(vol * 100) + "%" : (t.dur > 0 ? "-" + fmt(t.dur - s) : "-:--");
  var slot = fmeasure("-00:00", { size: 10, bold: true });
  var lw = Math.max(slot, fmeasure(lt, { size: 10, bold: true })), rw = Math.max(slot, fmeasure(rt, { size: 10, bold: true }));
  ctext(c, lt, 9, by + 4, { size: 10, bold: true, color: scrub ? "#1766cc" : "#000000" });
  ctext(c, rt, LW - 9, by + 4, { size: 10, bold: true, color: "#000000", align: "right" });
  bar(c, 9 + lw + 6, by, LW - 18 - lw - rw - 12, showVol ? vol : (t.dur > 0 ? s / t.dur : 0), scrub);
}

var CF_N = 10, CF_MOVE_N = 7;
function coverAt(c, path, d) {
  var S = Math.min(104, Math.round((LH - HEAD) * 0.42)), cyc = Math.round(HEAD + 0.4 * (LH - HEAD));
  var ad = Math.abs(d), t = Math.min(1, ad), left = d < 0;
  var cx = LW / 2 + (left ? -1 : 1) * (ad <= 1 ? 66 * ad : 66 + 30 * (ad - 1));
  var wd = S * (1 - 0.5 * t), hIn = S * (1 - 0.22 * t), alpha = clamp(3.3 - ad, 0, 1), n = t < 0.02 ? 1 : Math.max(8, Math.ceil(wd / 3));
  perspArt(c, path, cx - wd / 2, cyc, wd, left ? S : hIn, left ? hIn : S, alpha, n);
}
function cfHeader(c, h) {
  if (h <= 0) return;
  c.save(); if (h < 1) c.alpha(h); header(c, L("coverFlowScreenTitle", "Cover Flow")); c.restore();
}
function drawCF(c, tf) {
  var capA = 1, hdrA = 1;
  if (tf && tf.kind === "trans") hdrA = 0;
  c.save(); if (tf && tf.kind === "trans" && tf.fade < 1) c.alpha(tf.fade);
  c.fillRect(0, 0, LW, LH, "#ffffff");
  if (!albums.length) { cfHeader(c, hdrA); ctext(c, songsLabel(0), LW / 2, LH / 2, { size: 14, bold: true, color: "#000000", align: "center" }); c.restore(); return; }
  var vis = [];
  for (var i = 0; i < albums.length; i++) if (Math.abs(i - cfPos) <= 3.3) vis.push(i);
  vis.sort(function (a, b) { return Math.abs(b - cfPos) - Math.abs(a - cfPos); });
  vis.forEach(function (i) { coverAt(c, albums[i].art, i - cfPos); });
  cfHeader(c, hdrA);
  var a = albums[cfIdx];
  c.fillRect(0, LH - 40, LW, 40, c.linearGradient(0, LH - 40, 0, LH - 30, ["#ffffff00", "#ffffff"]));
  if (capA > 0) {
    c.save(); if (capA < 1) c.alpha(capA);
    ctext(c, a.name, LW / 2, LH - 26, { size: 13, bold: true, color: "#000000", align: "center", maxWidth: LW - 20 });
    ctext(c, a.artist, LW / 2, LH - 10, { size: 11, color: "#707074", align: "center", maxWidth: LW - 20 });
    c.restore();
  }
  c.restore();
}

function hand(c, cx, cy, deg, len, w, col) {
  var a = deg * Math.PI / 180;
  c.line(cx, cy, cx + Math.sin(a) * len, cy - Math.cos(a) * len, col, w, { cap: "round" });
}
function drawClock(c) {
  header(c, "Clock");
  var d = new Date(), r = Math.min(66, Math.floor((LH - HEAD - 44) / 2)), cx = LW / 2, cy = HEAD + 8 + r, hh = d.getHours();
  c.circle(cx, cy, r + 3, "#9aa0ab", 0); c.circle(cx, cy, r, "#ffffff", 0);
  for (var i = 0; i < 12; i++) {
    var a = i * Math.PI / 6;
    c.line(cx + Math.sin(a) * (r - 9), cy - Math.cos(a) * (r - 9), cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2), "#222222", i % 3 === 0 ? 3 : 1.5);
  }
  hand(c, cx, cy, (hh % 12 + d.getMinutes() / 60) * 30, r * 0.5, 4, "#222222");
  hand(c, cx, cy, d.getMinutes() * 6 + d.getSeconds() / 10, r * 0.78, 3, "#222222");
  hand(c, cx, cy, d.getSeconds() * 6, r * 0.85, 1.5, "#d33");
  c.circle(cx, cy, 4, "#222222", 0);
  ctext(c, (hh % 12 || 12) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()) + (hh < 12 ? " AM" : " PM"), LW / 2, LH - 10, { size: 16, bold: true, color: "#111111", align: "center" });
}
function drawStopwatch(c) {
  header(c, "Stopwatch");
  var t = swTime(), m = Math.floor(t / 60), s = Math.floor(t % 60), ds = Math.floor((t * 10) % 10), my = Math.round(HEAD + (LH - HEAD) * 0.45);
  ctext(c, m + ":" + pad2(s) + "." + ds, LW / 2, my, { size: 52, bold: true, color: "#111111", align: "center" });
  ctext(c, sw.run ? "Center: Stop" : (t > 0 ? "Center: Start   Next: Reset" : "Center: Start"), LW / 2, my + 38, { size: 12, color: "#707074", align: "center" });
}

var CHANNELS = [["Red", "#f0675d"], ["Green", "#59cc55"], ["Blue", "#4f9cf2"]];
function drawRGB(c) {
  var hex = hexOf(ed.rgb);
  header(c, ed.key === "frame" ? "Frame Color" : "Wheel Color");
  var sh = Math.max(30, Math.min(44, LH - HEAD - 3 * 28 - 44));
  c.fillRect(12, HEAD + 10, LW - 24, sh, hex, 5);
  c.strokeRect(12.5, HEAD + 10.5, LW - 25, sh - 1, "#00000038", 1, 5);
  ctext(c, hex.toUpperCase(), LW / 2, HEAD + 10 + sh / 2 + 5, { size: 14, bold: true, color: lum(hex) > 0.55 ? "#000000b0" : "#ffffffe6", align: "center" });
  var y0 = HEAD + 10 + sh + 10, rh = Math.min(30, Math.floor((LH - y0 - 22) / 3));
  for (var i = 0; i < 3; i++) {
    var y = y0 + i * rh, sel = ed.ch === i, v = Math.round(ed.rgb[i]), ty = y + rh / 2 - 2.5, tw = LW - 64 - 50;
    if (sel) c.fillRect(0, y, LW, rh, c.linearGradient(0, y, 0, y + rh, BLUE));
    ctext(c, CHANNELS[i][0], 10, y + rh / 2 + 4, { size: 12, bold: true, color: sel ? "#ffffff" : "#000000" });
    c.fillRect(64, ty, tw, 5, sel ? "#ffffff55" : "#d3d5da", 2.5);
    if (v > 2) c.fillRect(64, ty, tw * v / 255, 5, sel ? "#ffffff" : CHANNELS[i][1], 2.5);
    ctext(c, String(v), LW - 10, y + rh / 2 + 4, { size: 12, color: sel ? "#ffffff" : "#000000", align: "right" });
  }
  ctext(c, "Wheel: adjust    Center: next", LW / 2, LH - 7, { size: 10, color: "#8c8e93", align: "center" });
}


function rollHeader(c, title, y, hw) {
  if (y <= -HEAD) return;
  c.save(); c.clipRect(0, 0, hw == null ? LW : hw, HEAD); c.translate(0, y); header(c, title, hw); c.restore();
}
function seg(p, t0, d) { return clamp((p - t0) / d, 0, 1); }
function drawTrans(c, p) {
  var pw = top().panel ? PANEL_W : 0;
  c.fillRect(0, 0, LW, LH, "#ffffff");
  var fade = seg(p, TR.f0, TR.f); fade = fade * fade * (3 - 2 * fade);
  var zm = TR.zoom0 + (1 - TR.zoom0) * easeOut(seg(p, TR.p0, TR.f0 + TR.f - TR.p0));
  if (fade > 0) {
    c.save(); c.translate(LW / 2, LH / 2); c.scale(zm, zm); c.translate(-LW / 2, -LH / 2);
    drawCF(c, { kind: "trans", fade: fade });
    c.restore();
  }
  var D = LW - pw, pd = D * easeIn(seg(p, TR.p0, TR.p)), ld = D * easeIn(seg(p, TR.l0, TR.l));
  if (pw && pd < pw) { c.save(); c.translate(pd, 0); drawMenu(c, null, { part: "panel", noHeader: true }); c.restore(); }
  if (ld < D) { c.save(); c.translate(-ld, 0); drawMenu(c, null, { part: "list", noHeader: true }); c.restore(); }
  var up = easeIn(seg(p, TR.h0, TR.h)), down = easeOut(seg(p, TR.r0, TR.r));
  if (p < TR.r0) rollHeader(c, top().title, -HEAD * up, LW);
  else rollHeader(c, L("coverFlowScreenTitle", "Cover Flow"), -HEAD * (1 - down));
}
function drawSlide(c) {
  var u = easeOut(trE() / TR.slide), nm = top(), om = tr.old, push_ = tr.kind === "push";
  var ox = push_ ? -LW * u : LW * u, nx = push_ ? LW * (1 - u) : -LW * (1 - u);
  c.save(); c.translate(ox, 0); c.clipRect(0, 0, LW, LH); drawMenu(c, om); c.restore();
  c.save(); c.translate(nx, 0); c.clipRect(0, 0, LW, LH); drawMenu(c, nm); c.restore();
}

function lcdRecreation(c) {

  c.save(); c.alpha(0.07); c.fillRect(0, 0, LW, LH, "#c9d4e2"); c.restore();
  c.save(); c.alpha(0.55); c.fillRect(0, 0, LW, LH, c.pattern("assets/ui/lcd_grid.png", 0.5)); c.restore();
  c.fillRect(0, 0, LW, 16, c.linearGradient(0, 0, 0, 16, [[0, "#00000038"], [1, "#00000000"]]));
  c.fillRect(0, LH - 12, LW, 12, c.linearGradient(0, LH - 12, 0, LH, [[0, "#00000000"], [1, "#00000030"]]));
  c.fillRect(0, 0, 12, LH, c.linearGradient(0, 0, 12, 0, [[0, "#00000028"], [1, "#00000000"]]));
  c.fillRect(LW - 12, 0, 12, LH, c.linearGradient(LW - 12, 0, LW, 0, [[0, "#00000000"], [1, "#00000028"]]));
}
function drawBoot(c) {
  var e = bootE(), a = e < BOOT_HOLD ? 1 : 1 - clamp((e - BOOT_HOLD) / BOOT_FADE, 0, 1);
  if (a <= 0) return;
  a = a * a * (3 - 2 * a);
  var iw = 800, ih = 600, asp = LW / LH, sx, sy, sw, sh;
  if (asp < iw / ih) { sh = ih; sw = ih * asp; sx = (iw - sw) / 2; sy = 0; } else { sw = iw; sh = iw / asp; sx = 0; sy = (ih - sh) / 2; }
  c.image("assets/ui/boot.png", 0, 0, LW, LH, a, [sx, sy, sw, sh]);
}
page = new UIView({ frame: [BORDER, BORDER, LW, LH], draw: function (c) {
  c.clipRect(0, 0, LW, LH, 3.5);
  if (boot && !boot.t0) boot.t0 = Date.now();
  if (bootSolid()) { drawBoot(c); if (prefs.lcd) lcdRecreation(c); if (prefs.glare) c.image("assets/ui/glare.png", 0, 0, LW, LH); return; }
  if (mode === "np" && cur >= 0) drawNP(c);
  else if (mode === "cf") {
    if (tr && tr.kind === "in") drawTrans(c, trE());
    else drawCF(c, null);
  }
  else if (mode === "game" && game) game.draw(c);
  else if (mode === "clock") drawClock(c);
  else if (mode === "stopwatch") drawStopwatch(c);
  else if (mode === "rgb" && ed) drawRGB(c);
  else if (tr && tr.kind === "out") {
    drawTrans(c, Math.max(0, TR.tot - trE()));
  }
  else if (tr && (tr.kind === "push" || tr.kind === "pop")) drawSlide(c);
  else drawMenu(c);
  if (boot) drawBoot(c);
  if (prefs.lcd) lcdRecreation(c);
  if (prefs.glare) c.image("assets/ui/glare.png", 0, 0, LW, LH);
} });
var lcd = new UIView({ frame: [LCD_X, TOP, LCD_W, LCD_H], background: "#000000", cornerRadius: 5, clipsToBounds: true, draw: function (c) {
  c.fillRect(BORDER, BORDER, LW, LH, "#ffffff", 3.5);
} });
lcd.addSubview(page);

var WC = { key: "" };
function wheelCols(f, w, down) {
  var key = f + "|" + w + "|" + down;
  if (WC.key === key) return WC;
  var wl = lum(w), cf = down ? shade(f, lum(f) > 0.5 ? -0.1 : 0.1) : f;
  WC = { key: key, ring: shade(w, wl > 0.5 ? -0.17 : 0.16), wl: wl, cf: cf,
         edge: shade(cf, lum(cf) > 0.5 ? -0.2 : 0.12), g0: shade(cf, 0.015), g1: shade(cf, -0.06) };
  return WC;
}
var wheel = new UIView({ frame: [(W - 2 * R) / 2, WY, 2 * R, 2 * R], draw: function (c) {
  var f = prefs.frame, w = prefs.wheel, wc = wheelCols(f, w, pressed);

  var ring = wc.ring;
  c.circle(R, R, R, ring, 0);
  c.circle(R, R, R - 0.8, w, 0);
  var wl = wc.wl, sfx = wl > 0.6 ? "_k" : "_w", wa = wl > 0.9 ? 0.4 : (wl > 0.6 ? 0.42 : 1);
  ui(c, "w_menu" + sfx, R - 22.5, 11, 45, 12.54, wa);
  ui(c, "w_ff" + sfx, R + 80 - 12.5, R - 6.06, 25, 12.12, wa);
  ui(c, "w_rw" + sfx, R - 80 - 12.5, R - 6.06, 25, 12.12, wa);
  ui(c, "w_pp" + sfx, R - 13.5, R + 80 - 6.23, 27, 12.46, wa);

  var cf = wc.cf;
  c.circle(R, R, BR, wc.edge, 0);
  c.circle(R, R, BR - 0.7, c.radialGradient(R, R, BR, [wc.g0, wc.g1]), 0);
  c.save(); c.clipPath(new UIBezierPath().oval(R - BR + 0.7, R - BR + 0.7, 2 * BR - 1.4, 2 * BR - 1.4));
  grain(c, R - BR, R - BR, 2 * BR, 2 * BR, cf); c.restore();
} });

var touch = null, holdT = null;
function stopHold() { if (holdT) { clearTimeout(holdT); holdT = null; } }
function startHold(btn) {
  stopHold();
  if (btn === "menu") {
    holdT = setTimeout(function () { holdT = null; if (touch && touch.total < 0.3 && mode !== "game") { touch.hold = true; goHome(); wake(); } }, 700);
    return;
  }
  if (btn !== "ff" && btn !== "rw") return;
  if (cur < 0 || !(T[cur].dur > 0) || (mode !== "menu" && mode !== "np")) return;
  var dir = btn === "ff" ? 1 : -1, t0 = Date.now() + 450;
  holdT = setTimeout(function () {
    if (!touch || touch.total >= 0.3 || cur < 0) { holdT = null; return; }
    touch.hold = true; scrub = true; scrubPos = pos; scrubAt = Date.now(); wake();
    (function rep() {
      if (!touch || !touch.hold || cur < 0) { holdT = null; return; }
      var sp = Math.min(24, 3 + (Date.now() - t0) / 1000 * 8);
      scrubPos = clamp(scrubPos + dir * sp, 0, Math.max(0, T[cur].dur - 0.05)); scrubAt = Date.now();
      holdT = setTimeout(rep, 100);
    })();
  }, 450);
}
wheel.onTouch = function (phase, x, y) {
  if (boot) { touch = null; pressed = false; return; }
  wakeTick();
  var dx = x - R, dy = y - R, r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
  if (phase === "began") {
    touch = r <= R + 6 ? { x0: x, y0: y, a: a, acc: 0, total: 0, zone: r < BR ? "c" : "r", hold: false } : null;
    pressed = !!touch && touch.zone === "c";
    if (touch && touch.zone === "r") {
      var bx = x - R, by = y - R;
      startHold(Math.abs(by) > Math.abs(bx) ? (by < 0 ? "menu" : "pp") : (bx < 0 ? "rw" : "ff"));
    }
    return;
  }
  if (!touch) return;
  if (phase === "moved") {
    if (touch.hold) return;
    if (touch.zone === "c") { pressed = r <= BR; return; }
    if (touch.zone === "r" && r > BR * 0.8) {
      var d = a - touch.a;
      if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      touch.a = a; touch.acc += d; touch.total += Math.abs(d);
      var SR = SENS_RAD[prefs.sens] || 0.3;
      while (touch.acc >= SR) { touch.acc -= SR; wheelStep(1); }
      while (touch.acc <= -SR) { touch.acc += SR; wheelStep(-1); }
    }
    return;
  }
  var tc = touch, wasDown = pressed; touch = null; pressed = false;
  stopHold();
  if (tc.hold) { if (scrub) commitScrub(); wake(); return; }
  if (phase !== "ended") return;
  var moved = Math.sqrt((x - tc.x0) * (x - tc.x0) + (y - tc.y0) * (y - tc.y0));
  if (tc.zone === "c") { if (wasDown && r <= BR) centerPress(); return; }
  if (tc.total < 0.3 && moved < 14) {
    var ax = tc.x0 - R, ay = tc.y0 - R;
    if (mode === "game") {
      if (Math.abs(ay) > Math.abs(ax)) { if (ay < 0) menuButton(); else if (game) { game.playpause(); gameWake(); } }
      else if (game) { game.skip(ax < 0 ? -1 : 1); gameWake(); }
      return;
    }
    if (Math.abs(ay) > Math.abs(ax)) { if (ay < 0) menuButton(); else if (mode !== "rgb") togglePlay(); }
    else if (mode === "stopwatch" && ax > 0) { if (!sw.run) sw.acc = 0; }
    else if (mode === "rgb") {   }
    else if (ax < 0) prevTrack(); else nextTrack();
  }
};

setTimeout(function () { T.forEach(function (t) { if (t.imp && !t.tg) queueScan(t); }); }, 1200);
setTimeout(wake, 30);
UIApplication.run(new UIViewController({ background: "#000000", views: [clock, body, lcd, wheel] }));
