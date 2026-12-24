/* Test only: a browser with voices and a microphone. __utt = texts the voice was given (at, end = when), __said = sentences it has reached so far, __speed = pace, __flat = 1: a voice without word marks,
   __heard = what the microphone hears next, __mic = error it reports, __voices = other list of voices, __alive = false: voices that never start. */
(() => {
  const V = [['Damayanti', 'id-ID', 1], ['Google Bahasa Indonesia', 'id-ID', 0], ['Daniel', 'en-GB', 1], ['Google US English', 'en-US', 0]].map(([name, lang, l]) => ({ name, lang, localService: !!l, voiceURI: name, default: false }));
  window.__said = []; window.__utt = []; window.__speed = 1; window.__flat = 0; window.__alive = true; let cur = null, tm = 0;
  const syn = {
    speaking: false, pending: false, getVoices: () => window.__voices || V, addEventListener() {}, pause() {}, resume() {},
    speak(u) {
      if (!u.text.trim()) return; cur = u; syn.speaking = true; const e = { v: u.voice && u.voice.name, l: u.lang, r: u.rate }, now = () => Math.round(performance.now()), S = [...u.text.matchAll(/\S.*?[.!?](?=\s+[^a-z]|$)|\S.*$/g)].map((m) => [m.index, m[0]]);
      const q = Object.assign({ t: u.text, at: now(), n: S.length }, e); __utt.push(q); const say = () => { const [i, t] = S.shift(); __said.push(Object.assign({ t, at: now() }, e)); if (i && !window.__flat && u.onboundary) u.onboundary({ name: 'word', charIndex: i }); }; say(); if (!window.__alive) return;
      setTimeout(() => u.onstart && u.onstart({}), 5); let pos = 0, last = performance.now(); clearInterval(tm); tm = setInterval(() => { const n = performance.now(); pos += ((n - last) / 60) * __speed; last = n; while (cur === u && S.length && pos >= S[0][0]) say(); if (cur !== u || pos < u.text.length) return; clearInterval(tm); syn.speaking = false; cur = null; q.end = now(); if (u.onend) u.onend({}); }, 10);
    },
    cancel() { clearInterval(tm); const u = cur; cur = null; syn.speaking = false; if (u) setTimeout(() => u.onerror && u.onerror({ error: 'canceled' }), 0); },
  };
  Object.defineProperty(window, 'speechSynthesis', { value: syn, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  window.__heard = ''; window.__mic = ''; window.__ears = 0;
  const Rec = function () { this.go = 0; };
  Rec.prototype.start = function () {
    this.go = 1; window.__ears++; if (window.__mic) { setTimeout(() => { if (this.onerror) this.onerror({ error: window.__mic }); this.end(); }, 60); return; }
    const w = window.__heard.split(' '), res = (n, fin) => { const q = [{ transcript: w.slice(0, n).join(' ') }]; q.isFinal = fin; return { results: [q] }; }; let i = 0;
    this.tm = setInterval(() => { if (!this.go) return clearInterval(this.tm); i++; if (i >= w.length) { clearInterval(this.tm); if (this.onresult) this.onresult(res(w.length, true)); return; } if (i % 3 === 0 && this.onresult) this.onresult(res(i, false)); }, 60 / __speed);
  };
  Rec.prototype.end = function () { if (!this.go) return; this.go = 0; window.__ears--; clearInterval(this.tm); if (this.onend) this.onend({}); };
  Rec.prototype.stop = function () { setTimeout(() => this.end(), 30); }; Rec.prototype.abort = function () { this.end(); };
  if (!window.__deaf) window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
})();
