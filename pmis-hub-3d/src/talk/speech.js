/* One speaker for the whole hub. It reads sentences one after the other, tells where it is, and can pause, go back and go forward.
   A voice of this device is the default; a voice that sends the text to a service of the browser is used only when somebody chooses it.
   Without a voice the sentences run as captions with the same timing, so every control keeps working. */
const KEY = 'adh-voice', RX = { id: /^(id|in)([-_]|$)/i, en: /^en([-_]|$)/i }, TZ = /^Asia\/(Jakarta|Pontianak|Makassar|Jayapura)$/;
const syn = () => window.speechSynthesis, touch = () => matchMedia('(pointer:coarse)').matches;

function make() {
  let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* no time zone */ }
  const set = Object.assign({ lang: [].concat(navigator.languages || navigator.language || []).some((x) => RX.id.test(x)) || TZ.test(zone) ? 'id' : 'en', rate: 1, on: true, tones: true, v: {}, mic: 0, long: 1 }, HUB.store.get(KEY));
  let cur = null, tick = 0, timer = 0, dog = 0, last = 0, ac = null; const wait = new Set();
  const all = () => { try { return syn() ? syn().getVoices() : []; } catch (e) { return []; } };
  const voices = (g) => all().filter((v) => RX[g || set.lang].test(v.lang)), near = (v) => v.localService !== false;
  const voice = (g) => { const L = voices(g), w = set.v[g || set.lang], m = L.find((v) => v.voiceURI === w); return m || L.filter(near).sort((a, b) => rank(b) - rank(a))[0] || null; };
  const rank = (v) => (/natural|neural|premium|enhanced|siri/i.test(v.name) ? 4 : 0) + (v.default ? 2 : 0) + (/[-_](US|GB)$/i.test(v.lang) ? 1 : 0);
  if (syn() && syn().addEventListener) syn().addEventListener('voiceschanged', () => wait.forEach((f) => f()));
  /** the list of voices can arrive late */
  const ready = () => new Promise((f) => { if (!syn() || all().length) return f(); const g = () => { wait.delete(g); clearTimeout(t); f(); }, t = setTimeout(g, 1200); wait.add(g); });
  const est = (s) => (s.length / 14.5 + 0.7) * 1000 / set.rate, quiet = () => { tick++; clearTimeout(timer); clearTimeout(dog); try { if (syn() && (syn().speaking || syn().pending)) { syn().cancel(); last = performance.now(); } } catch (e) { /* nothing is speaking */ } };

  /** L = [{ c, s }], it may still grow: o.open() says so and feed() goes on; o = { lang, from, at(i, ms), state(), end(done), note(code) }. Returns the player: play, pause, go(i), stop, i, on, voice */
  function play(L, o) {
    if (cur) cur.stop(); if (api.ear) api.ear(); const g = o.lang || set.lang, p = cur = { L, i: 0, on: true, voice: set.on ? voice(g) : null, play: () => { if (!p.over) { p.on = true; p.hold = 0; say(p.i); } }, pause: () => { p.on = false; quiet(); if (o.state) o.state(); }, go: (i) => { if (p.over) return; p.i = Math.max(0, Math.min(p.L.length - 1, i)); if (p.on) say(p.i); else if (o.at) o.at(p.i, 0); }, stop: () => over(false), feed: () => { if (p.hold) { p.hold = 0; if (p.on) next(); } } };
    const over = (done) => { if (p.over) return; p.over = true; p.on = false; if (cur === p) { quiet(); cur = null; } if (o.end) o.end(done); };
    const next = () => { if (p.i + 1 < p.L.length) { p.i++; say(p.i); } else if (o.open && o.open()) p.hold = 1; else over(true); };
    function say(i) {
      quiet(); const t = tick, x = p.L[i], ms = est(x.s), ok = () => t === tick && cur === p; p.i = i; if (o.at) o.at(i, ms); if (o.state) o.state();
      const mute = (why) => { p.voice = null; if (why && o.note) o.note(why); timer = setTimeout(() => ok() && next(), ms); };
      if (!p.voice) return mute(i || !set.on ? '' : syn() ? 'novoice' : 'nospeech');
      const go = () => {
        if (!ok()) return; const u = p.u = new SpeechSynthesisUtterance(x.s); u.voice = p.voice; u.lang = p.voice.lang.replace('_', '-'); u.rate = set.rate;
        u.onend = () => { if (ok()) { clearTimeout(dog); timer = setTimeout(() => ok() && next(), 140); } };
        u.onerror = (e) => { if (!ok() || /cancel|interrupt/.test(e.error)) return; clearTimeout(dog); mute(e.error || 'failed'); };
        dog = setTimeout(() => { if (ok()) { try { syn().cancel(); } catch (e) { /* already silent */ } last = performance.now(); if (u.said) next(); else mute('silent'); } }, ms * 2 + 5000);
        u.onstart = () => { u.said = 1; }; try { syn().speak(u); } catch (e) { clearTimeout(dog); mute('failed'); }
      };
      const h = performance.now() - last; if (h < 90) timer = setTimeout(go, 90 - h); else go();
    }
    say(Math.min(L.length - 1, o.from || 0)); return p;
  }
  /** two soft notes: up = listening, down = heard, end = finished */
  function tone(k) {
    if (!set.tones) return; try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime + 0.02;
      ({ up: [587, 880], down: [880, 587], stop: [440], alert: [659, 659] }[k] || [660]).forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), a = t + i * 0.11; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.05, a + 0.015); g.gain.exponentialRampToValueAtTime(0.0005, a + 0.16); o.connect(g).connect(ac.destination); o.start(a); o.stop(a + 0.2); });
    } catch (e) { /* no sound output */ }
  }
  /** some browsers speak later only when the first call came with a click */
  let free = 0; const unlock = () => { if (free || !syn()) return; free = 1; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; syn().speak(u); } catch (e) { /* no speech */ } };
  window.addEventListener('pagehide', () => { if (cur) cur.stop(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && cur && cur.on && touch()) cur.pause(); });
  const api = { ear: null, set, save: (k, v) => { if (k) set[k] = v; HUB.store.set(KEY, set, true); }, voices, voice, near, ready, play, tone, unlock, est, get cur() { return cur; }, stop: () => cur && cur.stop() };                                  // ear: closes the microphone, it must not hear the speaker
  return api;
}
/** the same speaker for every module of the hub */
export const talk = HUB.talk = HUB.talk || make();
