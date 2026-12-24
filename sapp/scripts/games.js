




module.exports = function (U) {
  var LW = U.LW, LH = U.LH, HEAD = U.HEAD, clamp = U.clamp, ctext = U.ctext, BLUE = U.BLUE;
  var HI = "#4aa6ee";

  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffled(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }


  function Klondike() {
    var CW = 34, CH = 46, GAP = (LW - 7 * CW) / 8;
    var RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
    var SUITS = ["s", "h", "d", "c"];
    var g = { live: false };
    var stock, waste, found, tab, ci, depth, hold, hi, dests, won, moves, hint;

    function red(s) { return s === "h" || s === "d"; }
    function colX(i) { return GAP + i * (CW + GAP); }
    var TY = HEAD + 4, BY = TY + CH + 6;

    function deal() {
      var deck = [];
      SUITS.forEach(function (s) { for (var r = 0; r < 13; r++) deck.push({ r: r, s: s, up: false }); });
      deck = shuffled(deck);
      stock = []; waste = []; found = [[], [], [], []]; tab = [];
      for (var i = 0; i < 7; i++) {
        var col = [];
        for (var k = 0; k <= i; k++) col.push(deck.pop());
        col[col.length - 1].up = true;
        tab.push(col);
      }
      stock = deck;
      ci = 0; depth = 1; hold = null; won = false; moves = 0; hint = "";
    }

    function targets() {
      var t = [{ z: "stock", i: 0 }, { z: "waste", i: 0 }];
      for (var i = 0; i < 4; i++) t.push({ z: "found", i: i });
      for (var j = 0; j < 7; j++) t.push({ z: "tab", i: j });
      return t;
    }
    var TG = targets();
    function pile(z, i) { return z === "stock" ? stock : z === "waste" ? waste : z === "found" ? found[i] : tab[i]; }
    function ups(col) { var n = 0; for (var i = 0; i < col.length; i++) if (col[i].up) n++; return n; }

    function canDrop(cards, z, i) {
      var c0 = cards[0];
      if (z === "found") {
        if (cards.length !== 1) return false;
        var f = found[i];
        if (!f.length) return c0.r === 0;
        var top = f[f.length - 1];
        return top.s === c0.s && c0.r === top.r + 1;
      }
      if (z === "tab") {
        var t = tab[i];
        if (!t.length) return c0.r === 12;
        var tp = t[t.length - 1];
        return tp.up && red(tp.s) !== red(c0.s) && tp.r === c0.r + 1;
      }
      return false;
    }
    function takeCards() {
      var src = pile(hold.z, hold.i);
      return src.slice(src.length - hold.n);
    }
    function listDests() {
      var cards = takeCards(), out = [{ z: hold.z, i: hold.i, cancel: true }];
      TG.forEach(function (t) {
        if ((t.z === "found" || t.z === "tab") && !(t.z === hold.z && t.i === hold.i) && canDrop(cards, t.z, t.i)) out.push({ z: t.z, i: t.i });
      });
      return out;
    }
    function flip(z, i) {
      if (z !== "tab") return;
      var t = tab[i];
      if (t.length && !t[t.length - 1].up) t[t.length - 1].up = true;
    }
    function checkWin() {
      var n = 0; found.forEach(function (f) { n += f.length; });
      if (n === 52) { won = true; hold = null; }
    }
    function moveCards(fz, fi, n, tz, ti) {
      var src = pile(fz, fi), cards = src.splice(src.length - n, n), dst = pile(tz, ti);
      cards.forEach(function (c) { dst.push(c); });
      flip(fz, fi); moves++; checkWin();
    }
    function autoMove() {
      var any = true, count = 0;
      while (any) {
        any = false;
        var srcs = [{ z: "waste", i: 0 }];
        for (var k = 0; k < 7; k++) srcs.push({ z: "tab", i: k });
        for (var s = 0; s < srcs.length && !any; s++) {
          var p = pile(srcs[s].z, srcs[s].i);
          if (!p.length) continue;
          var top = p[p.length - 1];
          if (!top.up) continue;
          for (var f = 0; f < 4; f++) {
            if (canDrop([top], "found", f)) { moveCards(srcs[s].z, srcs[s].i, 1, "found", f); any = true; count++; break; }
          }
        }
      }
      hint = count ? "" : "No moves to foundations";
    }

    g.start = function () { deal(); };
    g.update = function () {};
    g.wheel = function (dir) {
      hint = "";
      if (won) return;
      if (hold) { hi = clamp(hi + dir, 0, dests.length - 1); return; }
      var n = clamp(ci + dir, 0, TG.length - 1);
      if (n !== ci) { ci = n; depth = 1; }
    };
    g.skip = function (dir) {
      if (hold || won) return;
      var t = TG[ci];
      if (t.z !== "tab") return;
      var u = ups(tab[t.i]);
      depth = clamp(depth + (dir > 0 ? 1 : -1), 1, Math.max(1, u));
    };
    g.playpause = function () { if (!hold && !won) autoMove(); };
    g.center = function () {
      hint = "";
      if (won) { deal(); return; }
      var t = TG[ci];
      if (hold) {
        var d = dests[hi];
        if (d.cancel) { hold = null; return; }
        moveCards(hold.z, hold.i, hold.n, d.z, d.i);
        hold = null; depth = 1;
        return;
      }
      if (t.z === "stock") {
        if (stock.length) { var c = stock.pop(); c.up = true; waste.push(c); moves++; }
        else if (waste.length) { while (waste.length) { var w = waste.pop(); w.up = false; stock.push(w); } moves++; }
        return;
      }
      var p = pile(t.z, t.i);
      if (!p.length) return;
      var n = t.z === "tab" ? clamp(depth, 1, ups(p)) : 1;
      if (n < 1) return;
      hold = { z: t.z, i: t.i, n: n };
      dests = listDests();
      hi = dests.length > 1 ? 1 : 0;
    };
    g.menu = function () {
      if (hold) { hold = null; return true; }
      return false;
    };


    function suit(c, s, cx, cy, r, col) {
      if (s === "d") {
        c.fillPath(new U.Path().moveTo(cx, cy - r).lineTo(cx + r * 0.72, cy).lineTo(cx, cy + r).lineTo(cx - r * 0.72, cy).close(), col);
      } else if (s === "h") {
        c.circle(cx - r * 0.5, cy - r * 0.3, r * 0.55, col, 0); c.circle(cx + r * 0.5, cy - r * 0.3, r * 0.55, col, 0);
        c.fillPath(new U.Path().moveTo(cx - r * 1.03, cy - r * 0.1).lineTo(cx, cy + r).lineTo(cx + r * 1.03, cy - r * 0.1).close(), col);
      } else if (s === "s") {
        c.circle(cx - r * 0.5, cy + r * 0.1, r * 0.55, col, 0); c.circle(cx + r * 0.5, cy + r * 0.1, r * 0.55, col, 0);
        c.fillPath(new U.Path().moveTo(cx - r * 1.03, cy + r * 0.0).lineTo(cx, cy - r).lineTo(cx + r * 1.03, cy + r * 0.0).close(), col);
        c.fillPath(new U.Path().moveTo(cx, cy).lineTo(cx - r * 0.38, cy + r).lineTo(cx + r * 0.38, cy + r).close(), col);
      } else {
        c.circle(cx, cy - r * 0.5, r * 0.5, col, 0); c.circle(cx - r * 0.55, cy + r * 0.2, r * 0.5, col, 0); c.circle(cx + r * 0.55, cy + r * 0.2, r * 0.5, col, 0);
        c.fillPath(new U.Path().moveTo(cx, cy).lineTo(cx - r * 0.38, cy + r).lineTo(cx + r * 0.38, cy + r).close(), col);
      }
    }
    function face(c, x, y, card, cut) {
      c.fillRect(x, y, CW, CH, "#ffffff", 3);
      c.strokeRect(x + 0.5, y + 0.5, CW - 1, CH - 1, "#00000050", 1, 3);
      var col = red(card.s) ? "#d4202c" : "#111111";
      ctext(c, RANKS[card.r], x + 3, y + 11, { size: 10, bold: true, color: col });
      suit(c, card.s, x + CW - 8, y + 8, 4, col);
      if (!cut) suit(c, card.s, x + CW / 2, y + CH / 2 + 5, 9, col);
    }
    function back(c, x, y) {
      c.fillRect(x, y, CW, CH, "#ffffff", 3);
      c.fillRect(x + 2, y + 2, CW - 4, CH - 4, "#2a5db0", 2);
      for (var k = 1; k < 5; k++) c.line(x + 2, y + 2 + k * 8, x + CW - 2, y + 2 + k * 8, "#ffffff40", 1);
      c.strokeRect(x + 0.5, y + 0.5, CW - 1, CH - 1, "#00000050", 1, 3);
    }
    function slot(c, x, y) { c.strokeRect(x + 0.5, y + 0.5, CW - 1, CH - 1, "#ffffff55", 1, 3); }
    function cols(col) {
      var downs = 0, u = 0, i;
      for (i = 0; i < col.length; i++) { if (col[i].up) u++; else downs++; }
      var avail = LH - BY - 3, off = clamp(Math.floor((avail - CH - downs * 4) / Math.max(1, u - 1)), 5, 13), ys = [], y = BY;
      for (i = 0; i < col.length; i++) { ys.push(y); y += col[i].up ? off : 4; }
      return ys;
    }
    function ring(c, x, y, w, h) { c.strokeRect(x - 1, y - 1, w + 2, h + 2, HI, 2, 4); }

    g.draw = function (c) {
      c.fillRect(0, 0, LW, LH, "#0e6b34");
      var i, k;

      if (stock.length) back(c, colX(0), TY); else slot(c, colX(0), TY);
      if (waste.length) face(c, colX(1), TY, waste[waste.length - 1]); else slot(c, colX(1), TY);
      for (i = 0; i < 4; i++) {
        if (found[i].length) face(c, colX(3 + i), TY, found[i][found[i].length - 1]);
        else { slot(c, colX(3 + i), TY); suit(c, SUITS[i], colX(3 + i) + CW / 2, TY + CH / 2, 6, "#ffffff40"); }
      }

      var yss = [];
      for (i = 0; i < 7; i++) {
        var col = tab[i], ys = cols(col); yss.push(ys);
        if (!col.length) slot(c, colX(i), BY);
        for (k = 0; k < col.length; k++) {
          var last = k === col.length - 1;
          if (hold && hold.z === "tab" && hold.i === i && k >= col.length - hold.n) continue;
          if (col[k].up) face(c, colX(i), ys[k], col[k], !last); else back(c, colX(i), ys[k]);
        }
      }
      if (hold && hold.z === "waste" && waste.length) {
        c.fillRect(colX(1), TY, CW, CH, "#0e6b34");
        if (waste.length > 1) face(c, colX(1), TY, waste[waste.length - 2]); else slot(c, colX(1), TY);
      }

      var cur = hold ? dests[hi] : TG[ci], cx = colX(cur.z === "tab" ? cur.i : cur.z === "stock" ? 0 : cur.z === "waste" ? 1 : 3 + cur.i);
      if (hold) {
        var cards = takeCards(), base, dy = 0;
        if (cur.z === "tab") {
          var t = tab[cur.i];
          if (cur.cancel) {
            var ys0 = yss[cur.i]; base = ys0[t.length - hold.n] != null ? ys0[t.length - hold.n] : BY;
          } else base = t.length ? yss[cur.i][t.length - 1] + 12 : BY;
        } else base = TY;
        if (!cur.cancel || cur.z !== "tab") base += 0;
        c.save(); c.shadow("#00000090", 4, 0, 2);
        cards.forEach(function (cd, n) { face(c, cx, base + n * 12, cd, n < cards.length - 1); });
        c.restore();
        ring(c, cx, base, CW, CH + (cards.length - 1) * 12);
      } else if (cur.z === "tab") {
        var col2 = tab[cur.i], yy = yss[cur.i];
        if (!col2.length) ring(c, cx, BY, CW, CH);
        else {
          var d0 = clamp(depth, 1, Math.max(1, ups(col2))), top0 = yy[col2.length - d0];
          ring(c, cx, top0, CW, yy[col2.length - 1] + CH - top0);
        }
      } else ring(c, cx, TY, CW, CH);
      U.header(c, "Klondike");
      if (hint) ctext(c, hint, LW / 2, LH - 4, { size: 10, bold: true, color: "#ffffff", align: "center" });
      if (won) {
        c.fillRect(0, HEAD, LW, LH - HEAD, "#000000a0");
        ctext(c, "You Win!", LW / 2, LH / 2, { size: 16, bold: true, color: "#ffffff", align: "center" });
        ctext(c, moves + " moves   Center: New Game", LW / 2, LH / 2 + 20, { size: 11, color: "#ffffff", align: "center" });
      }
    };
    return g;
  }



  function Vortex() {
    var g = { live: false };
    var FY = HEAD, FH = LH - HEAD;
    var COLORS = ["#e04040", "#f2892b", "#f4d03f", "#4cb862", "#34b3b0", "#2f7fd8", "#8a5cd0", "#f08cb1"];
    var level, score, lives, bricks, ball, pad, tx, state, paused, flash, bw, bh, left;

    function build() {
      var rows = Math.min(8, 3 + Math.floor((level + 1) / 2)), cols = 8, i, j;
      bw = (LW - 12) / cols; bh = 11; bricks = [];
      for (i = 0; i < rows; i++) for (j = 0; j < cols; j++) {
        if (level % 3 === 0 && (i + j) % 4 === 3) continue;
        if (level % 3 === 2 && j % 3 === 1 && i % 2 === 1) continue;
        bricks.push({ x: 6 + j * bw, y: FY + 22 + i * (bh + 2), hp: i < Math.floor(level / 3) + (level > 2 ? 1 : 0) ? 2 : 1, c: COLORS[i % COLORS.length] });
      }
      left = bricks.length;
    }
    function serve() { ball = { x: pad.x + pad.w / 2, y: pad.y - 5, vx: 0, vy: 0, r: 4, stuck: true }; }
    function speed() { return 130 + level * 14; }
    function newGame() {
      level = 1; score = 0; lives = 3; state = "play"; paused = false; flash = 0;
      pad = { w: 46, h: 6, x: LW / 2 - 23, y: LH - 12 }; tx = pad.x;
      build(); serve();
    }
    g.start = function () { newGame(); g.live = true; };
    g.wheel = function (dir) { if (state !== "play") return; tx = clamp(tx + dir * 15, 0, LW - pad.w); };
    g.skip = function () {};
    g.playpause = function () { if (state === "play") { paused = !paused; g.live = !paused; } };
    g.center = function () {
      if (state === "over") { newGame(); g.live = true; return; }
      if (paused) { paused = false; g.live = true; return; }
      if (ball.stuck) {
        var a = (Math.random() * 40 - 20) * Math.PI / 180, s = speed();
        ball.vx = s * Math.sin(a); ball.vy = -s * Math.cos(a); ball.stuck = false;
      }
    };
    g.menu = function () {
      if (!paused && state === "play" && !ball.stuck) { paused = true; g.live = false; return true; }
      return false;
    };
    g.update = function (dt) {
      if (paused || state !== "play") return;
      dt = Math.min(dt, 0.05);
      pad.x += (tx - pad.x) * (1 - Math.exp(-22 * dt));
      if (flash > 0) flash -= dt;
      if (ball.stuck) { ball.x = pad.x + pad.w / 2; ball.y = pad.y - ball.r - 1; return; }
      var sp = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy), n = Math.max(1, Math.ceil(sp * dt / 2.5)), k;
      for (k = 0; k < n; k++) {
        ball.x += ball.vx * dt / n; ball.y += ball.vy * dt / n;
        if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
        if (ball.x > LW - ball.r) { ball.x = LW - ball.r; ball.vx = -Math.abs(ball.vx); }
        if (ball.y < FY + ball.r) { ball.y = FY + ball.r; ball.vy = Math.abs(ball.vy); }
        if (ball.vy > 0 && ball.y + ball.r >= pad.y && ball.y - ball.r <= pad.y + pad.h && ball.x >= pad.x - ball.r && ball.x <= pad.x + pad.w + ball.r) {
          var hit = clamp((ball.x - (pad.x + pad.w / 2)) / (pad.w / 2 + ball.r), -1, 1), a = hit * 62 * Math.PI / 180, s = speed();
          ball.vx = s * Math.sin(a); ball.vy = -s * Math.cos(a); ball.y = pad.y - ball.r;
        }
        for (var i = 0; i < bricks.length; i++) {
          var b = bricks[i]; if (b.hp <= 0) continue;
          var nx = clamp(ball.x, b.x, b.x + bw - 1), ny = clamp(ball.y, b.y, b.y + bh), dx = ball.x - nx, dy = ball.y - ny;
          if (dx * dx + dy * dy < ball.r * ball.r) {
            if (Math.abs(dx) > Math.abs(dy)) ball.vx = dx > 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
            else ball.vy = dy > 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
            b.hp--; score += 10 * level; if (b.hp <= 0) left--;
            break;
          }
        }
        if (left <= 0) { level++; build(); serve(); flash = 1.2; return; }
        if (ball.y > LH + 6) {
          lives--;
          if (lives <= 0) { state = "over"; g.live = false; return; }
          serve(); return;
        }
      }
    };
    g.draw = function (c) {
      c.fillRect(0, 0, LW, LH, c.linearGradient(0, 0, 0, LH, ["#10163a", "#05060f"]));
      var i;
      for (i = 0; i < bricks.length; i++) {
        var b = bricks[i]; if (b.hp <= 0) continue;
        c.fillRect(b.x, b.y, bw - 1, bh, b.c, 2);
        c.fillRect(b.x, b.y, bw - 1, bh / 2, "#ffffff30", 2);
        if (b.hp > 1) c.strokeRect(b.x + 0.5, b.y + 0.5, bw - 2, bh - 1, "#ffffffb0", 1, 2);
      }
      c.fillRect(pad.x, pad.y, pad.w, pad.h, c.linearGradient(0, pad.y, 0, pad.y + pad.h, ["#e8eaee", "#8c9098"]), 3);
      c.circle(ball.x, ball.y, ball.r, "#ffffff", 0);
      U.header(c, "Vortex");
      ctext(c, "Score " + score, 6, FY + 13, { size: 10, bold: true, color: "#ffffff" });
      ctext(c, "Level " + level, LW / 2, FY + 13, { size: 10, bold: true, color: "#ffffff", align: "center" });
      for (i = 0; i < lives; i++) c.circle(LW - 10 - i * 11, FY + 9, 3.5, "#ffffff", 0);
      if (state === "play" && ball.stuck) ctext(c, "Center: Serve", LW / 2, LH - 24, { size: 11, color: "#ffffffb0", align: "center" });
      if (flash > 0) ctext(c, "Level " + level, LW / 2, LH / 2, { size: 16, bold: true, color: "#ffffff", align: "center" });
      if (paused) {
        c.fillRect(0, FY, LW, FH, "#000000a0");
        ctext(c, "Paused", LW / 2, LH / 2, { size: 16, bold: true, color: "#ffffff", align: "center" });
        ctext(c, "Center: Resume   Menu: Exit", LW / 2, LH / 2 + 20, { size: 11, color: "#ffffff", align: "center" });
      }
      if (state === "over") {
        c.fillRect(0, FY, LW, FH, "#000000b0");
        ctext(c, "Game Over", LW / 2, LH / 2 - 6, { size: 16, bold: true, color: "#ffffff", align: "center" });
        ctext(c, "Score " + score, LW / 2, LH / 2 + 14, { size: 12, color: "#ffffff", align: "center" });
        ctext(c, "Center: New Game", LW / 2, LH / 2 + 32, { size: 11, color: "#ffffffb0", align: "center" });
      }
    };
    return g;
  }



  function Quiz() {
    var g = { live: false };
    var ROUNDS = 8, TIME = 12, REVEAL = 1.8;
    var state, round, score, qi, opts, sel, picked, t, rt, last, streak;

    function enough() { return U.T.length >= 2; }
    function nextRound() {
      round++;
      if (round > ROUNDS) { state = "end"; U.stopClip(); g.live = false; return; }
      var n = U.T.length, pick;
      do { pick = rnd(n); } while (n > 1 && pick === last);
      last = pick; qi = pick;
      var others = shuffled(U.T.map(function (_, i) { return i; }).filter(function (i) { return i !== pick; })).slice(0, 3);
      opts = shuffled(others.concat([pick]));
      sel = 0; picked = -1; t = TIME; state = "play"; g.live = true;
      U.playClip(pick);
    }
    function answer(n) {
      picked = n; state = "reveal"; rt = REVEAL;
      if (n >= 0 && opts[n] === qi) { score += 100 + Math.round(t * 10); streak++; } else streak = 0;
    }
    g.start = function () { state = "intro"; round = 0; score = 0; last = -1; streak = 0; g.live = false; };
    g.update = function (dt) {
      dt = Math.min(dt, 0.1);
      if (state === "play") { t -= dt; if (t <= 0) { t = 0; answer(-1); } }
      else if (state === "reveal") { rt -= dt; if (rt <= 0) nextRound(); }
    };
    g.wheel = function (dir) { if (state === "play") sel = clamp(sel + dir, 0, opts.length - 1); };
    g.skip = function () {};
    g.playpause = function () {};
    g.center = function () {
      if (state === "intro" && enough()) { round = 0; score = 0; streak = 0; nextRound(); return; }
      if (state === "play") answer(sel);
      else if (state === "reveal") { rt = 0; }
      else if (state === "end") { g.start(); }
    };
    g.menu = function () { U.stopClip(); return false; };
    g.draw = function (c) {
      c.fillRect(0, 0, LW, LH, "#ffffff");
      U.header(c, "Music Quiz");
      var y0 = HEAD;
      if (!enough()) {
        ctext(c, "Add at least two songs", LW / 2, LH / 2, { size: 13, bold: true, color: "#000000", align: "center" });
        return;
      }
      if (state === "intro") {
        ctext(c, "Music Quiz", LW / 2, y0 + 50, { size: 16, bold: true, color: "#000000", align: "center" });
        ctext(c, "Name the song that is playing.", LW / 2, y0 + 74, { size: 12, color: "#707074", align: "center" });
        ctext(c, ROUNDS + " rounds, " + TIME + " seconds each.", LW / 2, y0 + 92, { size: 12, color: "#707074", align: "center" });
        ctext(c, "Press Center to start", LW / 2, y0 + 124, { size: 12, bold: true, color: "#1766cc", align: "center" });
        return;
      }
      if (state === "end") {
        ctext(c, "Quiz Over", LW / 2, y0 + 50, { size: 16, bold: true, color: "#000000", align: "center" });
        ctext(c, "Score " + score, LW / 2, y0 + 78, { size: 22, bold: true, color: "#000000", align: "center" });
        ctext(c, "Center: Play Again", LW / 2, y0 + 112, { size: 12, bold: true, color: "#1766cc", align: "center" });
        return;
      }
      ctext(c, "Round " + round + " of " + ROUNDS, 8, y0 + 16, { size: 11, bold: true, color: "#000000" });
      ctext(c, "Score " + score, LW - 8, y0 + 16, { size: 11, bold: true, color: "#000000", align: "right" });
      c.fillRect(8, y0 + 24, LW - 16, 4, "#d9dadd", 2);
      var f = clamp(t / TIME, 0, 1);
      if (f > 0.02) c.fillRect(8, y0 + 24, (LW - 16) * f, 4, f < 0.25 ? "#df303b" : HI, 2);
      ctext(c, "Which song is playing?", LW / 2, y0 + 48, { size: 12, color: "#707074", align: "center" });
      var rh = Math.min(30, Math.floor((LH - y0 - 62) / 4));
      for (var i = 0; i < opts.length; i++) {
        var y = y0 + 58 + i * rh, on = state === "play" && i === sel, right = opts[i] === qi, fg = "#000000";
        if (on) { c.fillRect(0, y, LW, rh, c.linearGradient(0, y, 0, y + rh, BLUE)); fg = "#ffffff"; }
        if (state === "reveal") {
          if (right) { c.fillRect(0, y, LW, rh, "#4cb862"); fg = "#ffffff"; }
          else if (i === picked) { c.fillRect(0, y, LW, rh, "#df303b"); fg = "#ffffff"; }
        }
        ctext(c, U.T[opts[i]].title, 10, y + rh / 2 + 4, { size: 12, bold: true, color: fg, maxWidth: LW - 20 });
      }
      if (state === "reveal") {
        var msg = picked < 0 ? "Time's up" : (opts[picked] === qi ? "Correct!" : "Not quite");
        ctext(c, msg, LW / 2, LH - 6, { size: 11, bold: true, color: picked >= 0 && opts[picked] === qi ? "#2f9a2a" : "#df303b", align: "center" });
      }
    };
    return g;
  }

  return { list: [["Klondike", Klondike], ["Music Quiz", Quiz], ["Vortex", Vortex]] };
};
