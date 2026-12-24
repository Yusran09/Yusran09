/* Test only: a browser with voices and a microphone. __said = what was read, __speed = pace, __heard = what the microphone hears next,
   __mic = error it reports, __voices = other list of voices, __alive = false: voices that never start. */
(() => {
  const V = [['Damayanti', 'id-ID', 1], ['Google Bahasa Indonesia', 'id-ID', 0], ['Daniel', 'en-GB', 1], ['Google US English', 'en-US', 0]].map(([name, lang, l]) => ({ name, lang, localService: !!l, voiceURI: name, default: false }));
  window.__said = []; window.__speed = 1; window.__alive = true; let cur = null, tm = 0;
  const syn = {
    speaking: false, pending: false, getVoices: () => window.__voices || V, addEventListener() {}, pause() {}, resume() {},
    speak(u) { if (!u.text.trim()) return; cur = u; syn.speaking = true; __said.push({ t: u.text, v: u.voice && u.voice.name, l: u.lang, r: u.rate, at: Math.round(performance.now()) }); if (!window.__alive) return; setTimeout(() => u.onstart && u.onstart({}), 5); tm = setTimeout(() => { syn.speaking = false; cur = null; if (u.onend) u.onend({}); }, Math.max(20, u.text.length * 60 / __speed)); },
    cancel() { clearTimeout(tm); const u = cur; cur = null; syn.speaking = false; if (u) setTimeout(() => u.onerror && u.onerror({ error: 'canceled' }), 0); },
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
