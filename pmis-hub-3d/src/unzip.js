/* Page modules are stored compressed (deflate, then five characters for four bytes, see tools/d3_pack.py) and unpacked on the first visit.
   The small decoder below needs no feature of the browser. */
window.HUB.unpack = function (t) {
  'use strict';
  var M = [], N = t.length, s = new Uint8Array(Math.ceil(N / 5) * 4), z = 0, i, j, k = 0;
  for (i = 33; i < 126; i++) if ('"$&\'<>\\`'.indexOf(String.fromCharCode(i)) < 0) M[i] = k++;
  for (i = 0; i < N; i += 5) { for (k = j = 0; j < 5; j++) k = k * 85 + (i + j < N ? M[t.charCodeAt(i + j)] : 84); s[z++] = k >>> 24; s[z++] = k >>> 16; s[z++] = k >>> 8; s[z++] = k; }
  var out = new Uint8Array(z * 6), n = 0, p = 0, hold = 0, have = 0;
  var LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  function bits(k) { while (have < k) { hold |= s[p++] << have; have += 8; } var v = hold & ((1 << k) - 1); hold >>>= k; have -= k; return v; }
  /** code lengths → number of codes per length, symbols in order */
  function tree(L) { var c = new Uint16Array(16), o = new Uint16Array(17), y = new Uint16Array(L.length), i; for (i = 0; i < L.length; i++) c[L[i]]++; c[0] = 0; for (i = 1; i < 16; i++) o[i + 1] = o[i] + c[i]; for (i = 0; i < L.length; i++) if (L[i]) y[o[L[i]]++] = i; return [c, y]; }
  function next(T) { var code = 0, first = 0, at = 0, l = 1, k; for (; l < 16; l++) { code |= bits(1); k = T[0][l]; if (code - k < first) return T[1][at + code - first]; at += k; first = (first + k) << 1; code <<= 1; } throw new Error('Page module is damaged'); }
  function room(k) { if (n + k > out.length) { var b = new Uint8Array((n + k) * 2); b.set(out); out = b; } }
  var last, kind, A, B, L;
  do {
    last = bits(1); kind = bits(2);
    if (!kind) { hold = have = 0; k = s[p] | (s[p + 1] << 8); p += 4; room(k); while (k--) out[n++] = s[p++]; continue; }
    if (kind === 1) { L = []; for (i = 0; i < 288; i++) L.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8); A = tree(L); B = tree(new Array(30).fill(5)); } else {
      var a = bits(5) + 257, b = bits(5) + 1, c = bits(4) + 4, O = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]; L = new Array(19).fill(0); for (i = 0; i < c; i++) L[O[i]] = bits(3); A = tree(L); L = [];
      while (L.length < a + b) { k = next(A); if (k < 16) L.push(k); else { i = k === 16 ? L[L.length - 1] : 0; k = k === 16 ? 3 + bits(2) : k === 17 ? 3 + bits(3) : 11 + bits(7); while (k--) L.push(i); } }
      A = tree(L.slice(0, a)); B = tree(L.slice(a));
    }
    for (;;) {
      k = next(A); if (k < 256) { if (n === out.length) room(1); out[n++] = k; continue; } if (k === 256) break; k -= 257;
      var len = LB[k] + (k < 8 || k === 28 ? 0 : bits((k - 4) >> 2)), d = next(B), far = DB[d] + (d < 4 ? 0 : bits((d - 2) >> 1)); room(len); while (len--) { out[n] = out[n - far]; n++; }
    }
  } while (!last);
  return new TextDecoder().decode(out.subarray(0, n));
};
window.HUB.unzip = function (t) { return new Function('ADH', 'HUB', window.HUB.unpack(t))(window.ADH, window.HUB); };
/** styles of a page module: they come with the module, once, before or behind those of the view layer */
window.HUB.css = function (id, t, front) {
  var D = document, x = D.getElementById('x3-css'), s = D.getElementById(id); if (s) return;
  s = D.createElement('style'); s.id = id; s.textContent = t; x.parentNode.insertBefore(s, front ? x : x.nextSibling);
};
