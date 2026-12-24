/* The microphone: speech to text with the recogniser of the browser. It reports what it hears while somebody speaks and stops by itself after a short silence. */
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition, TAG = { id: 'id-ID', en: 'en-US' };
export const canHear = !!Rec;
let near = {};
/** true when the browser can recognise this language on the device itself, without a service on the internet */
export async function onDevice(g) { if (!Rec || !Rec.available) return false; if (near[g] == null) { try { near[g] = (await Rec.available({ langs: [TAG[g]], processLocally: true })) === 'available'; } catch (e) { near[g] = false; } } return near[g]; }
/** o = { lang, text(t), end(list of readings), fail(code) }; returns { stop, abort } */
export function listen(o) {
  const r = new Rec(), hand = matchMedia('(pointer:coarse)').matches; let done = [], now = '', alt = [], over = false, t = 0; r.lang = TAG[o.lang]; r.interimResults = true; r.maxAlternatives = 4; r.continuous = !hand; if (near[o.lang]) r.processLocally = true;
  const line = () => (done.map((x) => x[0]).join(' ') + ' ' + now).replace(/\s+/g, ' ').trim(), still = (ms) => { clearTimeout(t); t = setTimeout(() => { try { r.stop(); } catch (e) { end(); } }, ms); };
  const end = () => { if (over) return; over = true; clearTimeout(t); const x = line(); if (!x) return o.fail('no-speech'); const n = Math.max(1, ...done.map((d) => d.length)); alt = Array.from({ length: Math.min(4, n) }, (_, i) => (done.map((d) => d[i] || d[0]).join(' ') + ' ' + now).replace(/\s+/g, ' ').trim()); o.end([...new Set(alt)]); };
  r.onresult = (e) => { done = []; now = ''; for (let i = 0; i < e.results.length; i++) { const q = e.results[i]; if (q.isFinal) done.push(Array.from(q).map((a) => a.transcript.trim())); else now += ' ' + q[0].transcript; } o.text(line()); still(now ? 2600 : 1500); };
  r.onerror = (e) => { if (over) return; if (e.error === 'no-speech' && line()) return end(); over = true; clearTimeout(t); o.fail(e.error || 'failed'); };
  r.onend = end; still(9000);
  try { r.start(); } catch (e) { over = true; clearTimeout(t); setTimeout(() => o.fail('failed'), 0); }
  return { stop: () => { try { r.stop(); } catch (e) { end(); } setTimeout(end, 1200); }, abort: () => { over = true; clearTimeout(t); try { r.abort(); } catch (e) { /* already closed */ } } };
}
