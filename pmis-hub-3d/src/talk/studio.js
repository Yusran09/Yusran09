/* The studio voice: natural speech made by Google's speech service and fetched through the Web App of the project (apps_script/Hub.gs), so every device sounds the same.
   One sound holds several sentences, read in one breath; the pauses in it tell where each sentence begins. All sound of the hub leaves through one output with a soft finish. */
const AC = window.AudioContext || window.webkitAudioContext, KEY = 'adh-studio', CLIPS = new Map();
let ac = null, bus = null, src = null, lvl = null, pos = null, asked = null;

/** what is known about the studio voice of this project; until the Web App has answered, what it said the last time */
export const studio = { voices: HUB.store.get(KEY) || [], sure: !!HUB.store.get(KEY), rest: 0 };
export const ready = () => studio.voices.length > 0 && Date.now() > studio.rest;
/** asked once per visit; null while the answer is on its way */
export const known = () => asked || (asked = HUB.api('voice.status', {}, { quiet: true }).then((d) => (d && d.on && d.voices) || [], (e) => (/NETWORK|TIMEOUT/.test(e.code) ? studio.voices : [])).then((L) => { studio.voices = L; studio.sure = true; HUB.store.set(KEY, L, true); return L; }));

/** the output: a little warmth below, less edge above, quiet and loud words closer together */
export function output() {
  if (!ac && AC) {
    ac = new AC({ latencyHint: 'playback' }); const f = (type, hz, db) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.gain.value = db; return n; }, c = ac.createDynamicsCompressor();
    c.threshold.value = -24; c.knee.value = 24; c.ratio.value = 2.2; c.attack.value = 0.012; c.release.value = 0.24; bus = f('lowshelf', 190, 1.5); bus.connect(f('highshelf', 6200, -2.5)).connect(c).connect(ac.destination);
  }
  if (ac && ac.state === 'suspended') ac.resume(); return ac;
}

/* ---------------- sounds ---------------- */
/** sentences that are read together: the first ones are few, so the voice begins soon */
export const cut = (L, from = 0) => { const K = []; for (let a = from; a < L.length;) { let b = a, n = L[a].s.length; while (b + 1 < L.length && n + L[b + 1].s.length < (a ? 520 : 170)) n += L[++b].s.length + 1; K.push({ i: a, j: b, t: L.slice(a, b + 1).map((x) => x.s).join(' ') }); a = b + 1; } return K; };
/** the sound of a text, still packed; the same text is asked for once */
export function clip(t, g, voice, pace) {
  const k = [g, voice, pace, t].join('|'); let c = CLIPS.get(k); if (c) return c;
  c = HUB.api('voice.say', { text: t, lang: g, voice, pace }, { quiet: true }).then((d) => { const s = atob(d.audio), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return { b, m: d.mime || '' }; });
  CLIPS.set(k, c); c.catch(() => CLIPS.delete(k)); if (CLIPS.size > 90) CLIPS.delete(CLIPS.keys().next().value); return c;
}
/** ready to play: samples, the beginning of every sentence, the end, an even loudness */
export async function open({ b, m }, L) {
  const o = output(), r = /L16/i.test(m) && +(/rate=(\d+)/.exec(m) || [0, 24000])[1]; let s;
  if (r) { const n = b.length >> 1, v = new DataView(b.buffer, b.byteOffset, n * 2); s = o.createBuffer(1, n, r); const d = s.getChannelData(0); for (let i = 0; i < n; i++) d[i] = v.getInt16(i * 2, true) / 32768; } else s = await new Promise((y, n) => { const p = o.decodeAudioData(b.slice().buffer, y, n); if (p && p.then) p.then(y, n); });
  return Object.assign({ s }, listen(s, L));
}
/** loudness in steps of 10 ms: speech from a to z, the pauses between, and for every sentence the pause that fits its place by the length of the text (a figure takes longer to say than to write) */
export function listen(s, L) {
  const d = s.getChannelData(0), h = Math.round(s.sampleRate / 100), n = Math.floor(d.length / h), e = new Float32Array(n);
  for (let i = 0; i < n; i++) { let q = 0; for (let j = i * h, z = j + h; j < z; j += 2) q += d[j] * d[j]; e[i] = Math.sqrt(q / (h / 2)); }
  const top = Float32Array.from(e).sort()[Math.floor(n * 0.95)] || 0, lim = Math.max(0.0012, top * 0.045), R = []; let a = 0, z = n - 1, q = 0, c = 0; while (a < z && e[a] < lim) a++; while (z > a && e[z] < lim) z--;
  for (let i = a, w = -1; i <= z; i++) { if (e[i] < lim) { if (w < 0) w = i; } else { q += e[i] * e[i]; c++; if (w >= 0 && i - w >= 12) R.push([w, i]); w = -1; } }
  const W = L.map((x) => x.s.length + 5.5 * x.s.replace(/\D/g, '').length + 7), all = W.reduce((x, y) => x + y, 0), T = z - a, E = []; W.reduce((x, y, i) => { if (i) E.push(a + (T * x) / all); return x + y; }, 0); let M = E.slice();
  if (E.length && R.length >= E.length) {                                               // the best pause for each beginning, in their order
    const fit = (r, k) => Math.min(r[1] - r[0], 60) / 22 - (Math.abs(r[1] - E[k]) / (T / L.length)) * 1.6, B = [];
    E.forEach((_, k) => { const p = B[k - 1]; let best = -1e9, at = -1; B.push(R.map((r, i) => { if (k && i && p[i - 1].v > best) { best = p[i - 1].v; at = i - 1; } return { v: k ? (i < k ? -1e9 : best + fit(r, k)) : fit(r, 0), at }; })); });
    let i = B[B.length - 1].reduce((x, y, j, A) => (y.v > A[x].v ? j : x), E.length - 1); for (let k = E.length - 1; k >= 0; k--) { M[k] = R[i][1]; i = B[k][i].at; }
  }
  return { at: [a, ...M].map((x) => Math.max(0, x / 100 - 0.05)), end: Math.min(s.duration, z / 100 + 0.12), g: Math.max(0.5, Math.min(2.6, 0.11 / (Math.sqrt(q / (c || 1)) || 0.11))) };
}

/* ---------------- playing ---------------- */
/** from second at on; the beginning and a stop are faded, so nothing clicks */
export function start(c, at, ended) {
  halt(); const n = ac.createBufferSource(), v = ac.createGain(), t = ac.currentTime + 0.01; n.buffer = c.s; n.connect(v).connect(bus); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(c.g, t + 0.02); n.start(t, at, Math.max(0.05, c.end - at)); n.onended = () => { if (src === n) { src = null; ended(); } }; src = n; lvl = v; pos = { t, at };
}
/** the second that is heard now */
export const where = () => (src ? pos.at + Math.max(0, ac.currentTime - pos.t) : null);
export function halt() { if (!src) return; const n = src, v = lvl, t = ac.currentTime; src = null; try { v.gain.cancelScheduledValues(t); v.gain.setValueAtTime(v.gain.value, t); v.gain.linearRampToValueAtTime(0, t + 0.07); n.stop(t + 0.09); } catch (e) { /* it had ended by itself */ } }
/** two soft notes, like a small wooden bar: up = listening, down = heard */
export function note(k) {
  const o = output(); if (!o) return; ({ up: [392, 523.3], down: [523.3, 392], alert: [440] }[k] || [392]).forEach((hz, i) => [[1, 0.034, 0.5], [3.98, 0.006, 0.12]].forEach(([m, g, s]) => {
    const w = o.createOscillator(), v = o.createGain(), a = o.currentTime + 0.02 + i * 0.13; w.type = 'sine'; w.frequency.value = hz * m; v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(g, a + 0.012); v.gain.exponentialRampToValueAtTime(0.0002, a + s); w.connect(v).connect(bus); w.start(a); w.stop(a + s + 0.05);
  }));
}
