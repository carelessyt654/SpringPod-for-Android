



var CH = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var DEC = new Uint8Array(128);
for (var ci_ = 0; ci_ < 64; ci_++) DEC[CH.charCodeAt(ci_)] = ci_;

function u32(b, o) { return ((b[o] * 16777216) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]); }
function u32le(b, o) { return ((b[o + 3] * 16777216) + (b[o + 2] << 16) + (b[o + 1] << 8) + b[o]); }
function ss(b, o) { return ((b[o] & 127) << 21) | ((b[o + 1] & 127) << 14) | ((b[o + 2] & 127) << 7) | (b[o + 3] & 127); }

function latin1(a, s, e) {
  var out = [];
  for (var i = s; i < e; i++) out.push(String.fromCharCode(a[i]));
  return out.join("");
}
function utf8(a, s, e) {
  var out = [], i = s;
  while (i < e) {
    var c = a[i++], cp;
    if (c < 0x80) cp = c;
    else if (c >= 0xC0 && c < 0xE0 && i < e) cp = ((c & 31) << 6) | (a[i++] & 63);
    else if (c >= 0xE0 && c < 0xF0 && i + 1 < e) { cp = ((c & 15) << 12) | ((a[i] & 63) << 6) | (a[i + 1] & 63); i += 2; }
    else if (c >= 0xF0 && i + 2 < e) { cp = ((c & 7) << 18) | ((a[i] & 63) << 12) | ((a[i + 1] & 63) << 6) | (a[i + 2] & 63); i += 3; }
    else cp = 0xFFFD;
    if (cp > 0xFFFF) { cp -= 0x10000; out.push(String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 1023))); }
    else out.push(String.fromCharCode(cp));
  }
  return out.join("");
}
function utf16(a, s, e, be) {
  var out = [];
  if (e - s >= 2) {
    if (a[s] === 0xFF && a[s + 1] === 0xFE) { be = false; s += 2; }
    else if (a[s] === 0xFE && a[s + 1] === 0xFF) { be = true; s += 2; }
  }
  for (var i = s; i + 1 < e; i += 2) out.push(String.fromCharCode(be ? (a[i] << 8) | a[i + 1] : (a[i + 1] << 8) | a[i]));
  return out.join("");
}

function decode(enc, a, s, e) {
  if (enc === 1) return utf16(a, s, e, false);
  if (enc === 2) return utf16(a, s, e, true);
  if (enc === 3) return utf8(a, s, e);
  return latin1(a, s, e);
}
function tidy(s) { return String(s == null ? "" : s).replace(/\uFEFF/g, "").replace(/[\u0000-\u001F]+/g, " ").replace(/\s+/g, " ").trim(); }
function list(s, sep) {
  return s.split(sep || "\u0000").map(tidy).filter(Boolean).slice(0, 4).join(", ");
}
function unsync(a) {
  var out = new Uint8Array(a.length), o = 0;
  for (var i = 0; i < a.length; i++) { out[o++] = a[i]; if (a[i] === 0xFF && i + 1 < a.length && a[i + 1] === 0) i++; }
  return out.subarray(0, o);
}
function encode(a) {
  var out = [], n = a.length, i = 0;
  for (; i + 2 < n; i += 3) {
    var v = (a[i] << 16) | (a[i + 1] << 8) | a[i + 2];
    out.push(CH[v >> 18] + CH[(v >> 12) & 63] + CH[(v >> 6) & 63] + CH[v & 63]);
  }
  if (n - i === 1) { var w = a[i] << 16; out.push(CH[w >> 18] + CH[(w >> 12) & 63] + "=="); }
  else if (n - i === 2) { var x = (a[i] << 16) | (a[i + 1] << 8); out.push(CH[x >> 18] + CH[(x >> 12) & 63] + CH[(x >> 6) & 63] + "="); }
  return out.join("");
}


function sniff(b) {
  if (b.length > 4 && b[0] === 0xFF && b[1] === 0xD8) {
    var i = 2;
    while (i + 4 <= b.length) {
      if (b[i] !== 0xFF) { i++; continue; }
      var m = b[i + 1];
      if (m === 0xFF) { i++; continue; }
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      var l = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC && i + 9 <= b.length)
        return { ext: "jpg", h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
      i += 2 + l;
    }
    return null;
  }
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return { ext: "png", w: u32(b, 16), h: u32(b, 20) };
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return { ext: "gif", w: b[6] | (b[7] << 8), h: b[8] | (b[9] << 8) };
  return null;
}

function scan(b64) {
  if (/[\r\n]/.test(b64.substr(0, 512))) b64 = b64.replace(/[\r\n]/g, "");
  var n = b64.length, pad = 0;
  if (n > 0 && b64.charCodeAt(n - 1) === 61) pad++;
  if (n > 1 && b64.charCodeAt(n - 2) === 61) pad++;
  var total = (n >> 2) * 3 - pad;


  function rd(off, len) {
    if (off < 0) off = 0;
    if (off >= total || len <= 0) return new Uint8Array(0);
    if (off + len > total) len = total - off;
    var skip = off % 3, ci = ((off - skip) / 3) * 4, ce = Math.min(n, Math.ceil((off + len) / 3) * 4);
    var out = new Uint8Array(((ce - ci) >> 2) * 3), o = 0;
    for (var i = ci; i < ce; i += 4) {
      var a = DEC[b64.charCodeAt(i)], b = DEC[b64.charCodeAt(i + 1)], c = DEC[b64.charCodeAt(i + 2)], d = DEC[b64.charCodeAt(i + 3)];
      out[o++] = (a << 2) | (b >> 4); out[o++] = ((b & 15) << 4) | (c >> 2); out[o++] = ((c & 3) << 6) | d;
    }
    return out.subarray(skip, skip + len);
  }

  function range(off, len) {
    if (off % 3 === 0 && len % 3 === 0 && off + len <= total) return b64.substr((off / 3) * 4, (len / 3) * 4);
    return encode(rd(off, len));
  }

  var res = { title: "", artist: "", albumartist: "", album: "", genre: "", pic: null, src: b64 };
  var best = null;

  function offerPic(ptype, off, len, mem) {
    if (len < 16 || len > 6 * 1024 * 1024) return;
    if (!best || (ptype === 3 && best.ptype !== 3)) best = { ptype: ptype, off: off, len: len, mem: mem || null };
  }


  function id3v2() {
    var h = rd(0, 10);
    if (h.length < 10 || h[0] !== 0x49 || h[1] !== 0x44 || h[2] !== 0x33) return false;
    var ver = h[3], fl = h[5], size = ss(h, 6), end = 10 + size, p = 10;
    var mem = null, get = rd;
    if (ver < 2 || ver > 4) return true;
    if ((fl & 0x80) && ver < 4) {
      mem = unsync(rd(10, Math.min(size, 16 * 1024 * 1024)));
      get = function (o, l) { return mem.subarray(o - 10, o - 10 + l); };
      end = 10 + mem.length;
    }
    if (fl & 0x40) { var eh = get(p, 6); p += ver === 4 ? ss(eh, 0) : u32(eh, 0) + 4; }
    var hl = ver === 2 ? 6 : 10, guard = 0;
    while (p + hl <= end && guard++ < 4000) {
      var fh = get(p, hl);
      if (fh.length < hl || fh[0] === 0) break;
      var id, fs, fmt = 0;
      if (ver === 2) { id = latin1(fh, 0, 3); fs = (fh[3] << 16) | (fh[4] << 8) | fh[5]; }
      else { id = latin1(fh, 0, 4); fs = ver === 4 ? ss(fh, 4) : u32(fh, 4); fmt = fh[9]; }
      var bs = p + hl; p = bs + fs;
      if (fs <= 0) continue;
      if (p > end) break;
      var skip = 0, skipFrame = false, fUnsync = false;
      if (ver === 3) { if (fmt & 0xC0) skipFrame = true; if (fmt & 0x20) skip += 1; }
      if (ver === 4) { if (fmt & 0x0C) skipFrame = true; if (fmt & 0x40) skip += 1; if (fmt & 0x01) skip += 4; if (fmt & 0x02) fUnsync = true; }
      if (skipFrame) continue;
      var key = ver === 2 ? ({ TT2: "title", TP1: "artist", TP2: "albumartist", TAL: "album", TCO: "genre", PIC: "pic" })[id]
                          : ({ TIT2: "title", TPE1: "artist", TPE2: "albumartist", TALB: "album", TCON: "genre", APIC: "pic" })[id];
      if (!key) continue;
      if (key !== "pic") {
        if (res[key]) continue;
        var body = get(bs + skip, Math.min(fs - skip, 4096));
        if (fUnsync) body = unsync(body);
        if (body.length < 2) continue;
        var v = list(decode(body[0], body, 1, body.length));
        if (key === "genre") { v = v.replace(/\(\d+\)/g, "").trim(); if (/^\d+$/.test(v)) v = ""; if (/^\(?[A-Za-z]/.test(v) === false) v = ""; }
        if (v) res[key] = v;
        continue;
      }
      if (fUnsync) continue;
      var head = get(bs + skip, Math.min(fs - skip, 8192)), enc = head[0], i = 1;
      if (head.length < 8) continue;
      if (ver === 2) i = 4;
      else { while (i < head.length && head[i] !== 0) i++; i++; }
      var ptype = head[i++];
      if (enc === 1 || enc === 2) { while (i + 1 < head.length && !(head[i] === 0 && head[i + 1] === 0)) i += 2; i += 2; }
      else { while (i < head.length && head[i] !== 0) i++; i++; }
      if (i >= head.length) continue;
      if (mem) offerPic(ptype, 0, fs - skip - i, mem.subarray(bs - 10 + skip + i, bs - 10 + fs));
      else offerPic(ptype, bs + skip + i, fs - skip - i, null);
    }
    return true;
  }


  function id3v1() {
    if (total < 128) return;
    var t = rd(total - 128, 128);
    if (t[0] !== 0x54 || t[1] !== 0x41 || t[2] !== 0x47) return;
    var f = function (s, e) { return tidy(latin1(t, s, e)); };
    if (!res.title) res.title = f(3, 33);
    if (!res.artist) res.artist = f(33, 63);
    if (!res.album) res.album = f(63, 93);
  }


  function flac() {
    var p = 4, guard = 0;
    while (guard++ < 128) {
      var h = rd(p, 4);
      if (h.length < 4) break;
      var last = h[0] & 0x80, type = h[0] & 0x7F, len = (h[1] << 16) | (h[2] << 8) | h[3], bs = p + 4;
      if (type === 4) {
        var b = rd(bs, Math.min(len, 1 << 20)), q = 4 + u32le(b, 0), cnt = u32le(b, q), got = {};
        q += 4;
        for (var k = 0; k < cnt && q + 4 <= b.length; k++) {
          var l = u32le(b, q); q += 4;
          var s = utf8(b, q, Math.min(q + l, b.length)); q += l;
          var eq = s.indexOf("=");
          if (eq < 1) continue;
          var name = s.substr(0, eq).toUpperCase(), val = tidy(s.substr(eq + 1));
          if (!val) continue;
          var map = { TITLE: "title", ARTIST: "artist", ALBUMARTIST: "albumartist", ALBUM: "album", GENRE: "genre" }[name];
          if (map) got[map] = got[map] ? got[map] + ", " + val : val;
        }
        for (var g in got) if (!res[g]) res[g] = got[g];
      } else if (type === 6) {
        var d = rd(bs, Math.min(len, 8192)), ptype = u32(d, 0), ml = u32(d, 4), dl = u32(d, 8 + ml), at = 8 + ml + 4 + dl + 16;
        if (at + 4 <= d.length) { var dlen = u32(d, at); offerPic(ptype, bs + at + 4, dlen, null); }
      }
      p = bs + len;
      if (last) break;
    }
  }


  function boxes(start, end) {
    var out = [], p = start, guard = 0;
    while (p + 8 <= end && guard++ < 5000) {
      var h = rd(p, 16);
      if (h.length < 8) break;
      var sz = u32(h, 0), hdr = 8, type = latin1(h, 4, 8);
      if (sz === 1 && h.length >= 16) { sz = u32(h, 8) * 4294967296 + u32(h, 12); hdr = 16; }
      else if (sz === 0) sz = end - p;
      if (sz < hdr) break;
      out.push({ type: type, cs: p + hdr, ce: Math.min(end, p + sz) });
      p += sz;
    }
    return out;
  }
  function pick(list_, type) { for (var i = 0; i < list_.length; i++) if (list_[i].type === type) return list_[i]; return null; }
  function mp4() {
    var moov = pick(boxes(0, total), "moov");
    var udta = moov && pick(boxes(moov.cs, moov.ce), "udta");
    var meta = udta && pick(boxes(udta.cs, udta.ce), "meta");
    var ilst = meta && pick(boxes(meta.cs + 4, meta.ce), "ilst");
    if (!ilst) return;
    boxes(ilst.cs, ilst.ce).forEach(function (it) {
      var d = pick(boxes(it.cs, it.ce), "data");
      if (!d) return;
      var len = d.ce - d.cs - 8;
      if (len <= 0) return;
      if (it.type === "covr") { offerPic(3, d.cs + 8, len, null); return; }
      var key = { "\u00A9nam": "title", "\u00A9ART": "artist", "aART": "albumartist", "\u00A9alb": "album", "\u00A9gen": "genre" }[it.type];
      if (!key || res[key]) return;
      var v = tidy(utf8(rd(d.cs + 8, Math.min(len, 2048)), 0, Math.min(len, 2048)));
      if (v) res[key] = v;
    });
  }

  var head = rd(0, 12);
  if (head.length >= 8 && latin1(head, 4, 8) === "ftyp") mp4();
  else if (head.length >= 4 && latin1(head, 0, 4) === "fLaC") flac();
  else { id3v2(); id3v1(); }

  if (best) {
    var info = sniff(best.mem ? best.mem.subarray(0, 65536) : rd(best.off, Math.min(best.len, 65536)));
    if (info && info.w > 0 && info.h > 0) {
      res.pic = {
        ext: info.ext, w: info.w, h: info.h, len: best.len,
        chunk: function (i, count) {
          count = Math.min(count, best.len - i);
          return best.mem ? encode(best.mem.subarray(i, i + count)) : range(best.off + i, count);
        }
      };
    }
  }
  return res;
}

module.exports = { scan: scan };
