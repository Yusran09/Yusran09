/* Language, voice and pace of the spoken text: the same fields in the question panel and on the 3D page. */
import { talk } from './speech.js';
import { T, setLang } from './words.js';

const esc = ADH.util.esc, set = talk.set, RATE = [[0.85, 'Slow', 'Lambat'], [1, 'Normal', 'Normal'], [1.2, 'Fast', 'Cepat']];
const seg = (n, k, L, on) => '<div class="tk-r"><span>' + esc(n) + '</span><div class="ui-seg" role="group" aria-label="' + esc(n) + '">' + L.map(([v, t]) => '<button type="button" data-v-k="' + k + '" data-v="' + v + '" aria-pressed="' + (v === on) + '">' + esc(t) + '</button>').join('') + '</div></div>';

/** what to say when this device cannot read the language; net = the voice service of the browser could */
export const noVoice = () => { const net = talk.voices().filter((v) => !talk.near(v))[0], n = set.lang === 'id' ? 'bahasa Indonesia' : 'English'; return { net, t: net ? T('This device has no ' + n + ' voice of its own. The voice service of the browser can read the text; the text is then sent to that service.', 'Perangkat ini belum punya suara ' + n + '. Layanan suara browser bisa membacakan teksnya; teks itu akan dikirim ke layanan tersebut.') : T('This device has no ' + n + ' voice, so the text is shown without sound.', 'Perangkat ini belum punya suara ' + n + ', jadi teks ditampilkan tanpa suara.') }; };

/** fields into n; o.length adds "short / full" of the 3D briefing, o.changed() is called after every change */
export function settings(n, o = {}) {
  const paint = () => {
    if (!n.isConnected) return; setLang(set.lang); const L = talk.voices(), near = L.filter(talk.near), far = L.filter((v) => !talk.near(v)), v = set.on ? talk.voice() : null, opt = (x) => '<option value="' + esc(x.voiceURI) + '"' + (v && v.voiceURI === x.voiceURI ? ' selected' : '') + '>' + esc(x.name.replace(/^(Microsoft|Google) /, '').replace(/ Online \(Natural\).*$/, '')) + '</option>';
    n.innerHTML = seg(T('Language', 'Bahasa'), 'lang', [['id', 'Indonesia'], ['en', 'English']], set.lang) + (o.length ? seg(T('Length', 'Panjang'), 'long', [[0, T('Short', 'Singkat')], [1, T('Full', 'Lengkap')]], set.long ? 1 : 0) : '')
      + '<label class="tk-r"><span>' + T('Voice', 'Suara') + '</span><span class="ui-select"><select data-v-k="voice">' + (near.length ? '<optgroup label="' + T('On this device', 'Di perangkat ini') + '">' + near.map(opt).join('') + '</optgroup>' : '') + (far.length ? '<optgroup label="' + T('Voice service of the browser', 'Layanan suara browser') + '">' + far.map(opt).join('') + '</optgroup>' : '') + '<option value=""' + (v ? '' : ' selected') + '>' + T('Text only, no voice', 'Teks saja, tanpa suara') + '</option></select></span></label>'
      + (far.length ? '<p class="tk-sub">' + T('A voice of the browser service receives the text it has to read. A voice on this device does not send anything.', 'Suara dari layanan browser menerima teks yang dibacakan. Suara di perangkat ini tidak mengirim apa pun.') + '</p>' : '')
      + seg(T('Speed', 'Kecepatan'), 'rate', RATE.map((r) => [r[0], T(r[1], r[2])]), set.rate) + '<label class="hub-check"><input type="checkbox" data-v-k="tones"' + (set.tones ? ' checked' : '') + '>' + T('Short signal tones', 'Nada tanda singkat') + '</label>';
  };
  paint(); talk.ready().then(paint);
  n.onclick = (e) => { const b = e.target.closest('button[data-v-k]'); if (!b) return; const k = b.dataset.vK; talk.save(k, k === 'lang' ? b.dataset.v : +b.dataset.v); paint(); if (o.changed) o.changed(k); const f = n.querySelector('[data-v-k="' + k + '"][data-v="' + b.dataset.v + '"]'); if (f) f.focus(); };
  n.onchange = (e) => { const k = e.target.dataset.vK; if (!k) return; if (k === 'tones') talk.save(k, e.target.checked); else if (e.target.value) { set.v[set.lang] = e.target.value; talk.save('on', true); } else talk.save('on', false); if (o.changed) o.changed(k); };
}
