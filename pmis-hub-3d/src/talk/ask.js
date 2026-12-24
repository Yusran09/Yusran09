/* "Ask the project": the microphone of the hub. A panel beside the page listens, or takes a typed or chosen question, finds the locked question it belongs to
   and shows the answer from the project tables: sentences (read aloud when wanted), indicators, bars, points to act on, and the way to the page and the 3D model. */
import { ANS, who } from './answers.js';
import { DO, Q, TOPIC, byId, find, filter, tagged } from './match.js';
import * as words from './words.js';
import { talk } from './speech.js';
import { listen, canHear, onDevice } from './listen.js';
import { settings, noVoice } from './voice.js';

const { setLang, T, said, date, cap } = words, A = window.ADH, H = window.HUB, esc = A.util.esc, set = talk.set, D = document, $ = (s, r) => (r || el).querySelector(s), small = () => innerWidth < 760;
const ic = (n, c) => A.icon(n, { cls: c || 'sm' });
let el = null, S = { view: 'guide', open: '', hist: [], ear: null, hear: '', msg: '' }, P = null, run = 0, back = null;

/** questions that fit the page: the ones of the page itself, then what goes with it */
const NEAR = { executive: ['summary', 'highlight', 'delay'], model: ['exposure', 'summary', 'modules'], progress: ['progress', 'phases', 'behind'], schedule: ['delay', 'critical', 'milestones'], engineering: ['engineering', 'ifc', 'phases'], procurement: ['procurement', 'longlead', 'phases'], yard: ['fabrication', 'modules', 'behind'], weight: ['weight', 'modules', 'fabrication'], marine: ['marine', 'milestones', 'ahead'], onshore: ['onshore', 'completion', 'milestones'], completion: ['completion', 'milestones', 'ahead'], interface: ['interfaces', 'impact', 'drivers'], manpower: ['manpower', 'productivity', 'hse'], productivity: ['productivity', 'manpower', 'recovery'], recovery: ['recovery', 'delay', 'drivers'], cost: ['cost', 'evm', 'risk'], evm: ['evm', 'cost', 'progress'], cashflow: ['cashflow', 'cost', 'variations'], change: ['variations', 'impact', 'cost'], impact: ['impact', 'drivers', 'delay'], risk: ['risk', 'cost', 'impact'] };
const NEXT = { summary: ['highlight', 'behind', 'drivers'], highlight: ['decisions', 'drivers', 'recovery'], changes: ['progress', 'highlight', 'delay'], decisions: ['variations', 'highlight', 'recovery'], phases: ['behind', 'engineering', 'fabrication'], discipline: ['behind', 'productivity', 'phases'], behind: ['exposure', 'drivers', 'recovery'], exposure: ['drivers', 'recovery', 'impact'], drivers: ['recovery', 'impact', 'delay'], ahead: ['milestones', 'critical', 'ifc'], dcma: ['critical', 'delay', 'milestones'], place: ['behind', 'phases', 'highlight'], hse: ['manpower', 'highlight', 'summary'] };
const page = () => ((H.route() || {}).path || 'executive').split('/')[0], pages = () => [...D.querySelectorAll('.ui-nav__a')].map((a) => [a.getAttribute('href').replace('#/', ''), a.textContent.trim()]).filter((p) => !/^soon/.test(p[0])), pageName = (r) => (pages().find((p) => p[0] === r) || [r, r])[1];
/** a place of the contract for the example */
const SAMPLE = { K2: 'flowlines', K3: 'ORF Utilities', K4: 'Train C Process', K5: 'Lintang Utara Wells' };
const text = (id) => { const c = /^do:/.test(id) && DO.find((x) => 'do:' + x[0] === id); return c ? c[set.lang === 'id' ? 2 : 1].replace('{place}', SAMPLE[H.scope] || 'M03') : byId[id] ? byId[id][set.lang === 'id' ? 4 : 3] : ''; }, todo = () => DO.map((c) => ask('do:' + c[0])).join('');

/* ---------------- building blocks ---------------- */
const btn = (a, x, i, c) => '<button type="button" class="ui-btn ui-btn--sm ' + (c || '') + '" data-a="' + a + '">' + (i ? ic(i) : '') + esc(x) + '</button>';
const ask = (id, x) => '<button type="button" class="tk-q" data-q="' + id + '"><span>' + esc(x || text(id)) + '</span>' + ic('chevron-right') + '</button>';
const rag = (r, w) => (r && r !== 'neutral' ? '<span class="ui-rag" data-rag="' + r + '">' + (w ? esc(w) : '') + (w ? '' : { ok: T('On track', 'Sesuai rencana'), warn: T('At risk', 'Berisiko'), crit: T('Critical', 'Kritis') }[r]) + '</span>' : '');
const word = (r) => (r && r !== 'neutral' ? '<i class="tk-d" data-r="' + r + '"></i><span class="sr-only">' + { ok: T('On track', 'Sesuai rencana'), warn: T('At risk', 'Berisiko'), crit: T('Critical', 'Kritis') }[r] + '</span>' : '');
const num3 = (v) => Math.max(0, Math.min(1, v || 0)).toFixed(3), bar = (r) => (r.a == null ? '' : '<i class="m3-pb" aria-hidden="true" style="--a:' + num3(r.a) + ';--p:' + num3(r.p == null ? r.a : r.p) + '"' + (r.p == null ? ' data-np' : '') + (r.r ? ' data-rag="' + r.r + '"' : '') + '></i>');
const line = (r) => { const t = r.go ? 'a' : r.act ? 'button' : 'div'; return '<li><' + t + (r.go ? ' href="' + esc(r.go) + '"' : r.act ? ' type="button" data-act="' + esc(r.act) + '"' : '') + ' class="tk-w"><span class="tk-w__n">' + word(r.r) + esc(r.n) + '</span><b>' + esc(r.v) + '</b>' + bar(r) + (r.t ? '<small>' + esc(r.t) + '</small>' : '') + '</' + t + '></li>'; };
const list = (b) => (b && b.L.length ? '<section class="tk-sec"><h4>' + esc(b.t) + '</h4><ul class="tk-l">' + b.L.map(line).join('') + '</ul></section>' : '');
/** a line must not end inside this word */
const whole = (s) => esc(s).replace(/S-curve/g, '<nobr>$&</nobr>');
const tiles = (L) => { const k = (L || []).filter(Boolean); return k.length ? '<dl class="tk-k">' + k.map((q) => '<div><dt>' + whole(q.n) + '</dt><dd>' + esc(q.v) + '</dd>' + (q.r || q.t ? '<dd class="tk-k__t">' + rag(q.r) + (q.t ? '<span>' + esc(q.t) + '</span>' : '') + '</dd>' : '') + '</div>').join('') + '</dl>' : ''; };

/* ---------------- views ---------------- */
function guide() {
  const L = NEAR[page()] || NEAR.executive, o = S.open;
  return (S.msg ? '<p class="tk-msg" role="status">' + S.msg + '</p>' : '') + '<section class="tk-sec"><h3>' + T('For this page', 'Untuk halaman ini') + '</h3>' + L.map((id) => ask(id)).join('') + '</section>' + (page() === 'model' ? '<section class="tk-sec"><h3>' + T('Say what the model should do', 'Perintah untuk model') + '</h3>' + todo() + '</section>' : '') + '<section class="tk-sec"><h3>' + T('All questions', 'Semua pertanyaan') + '</h3>'
    + Object.keys(TOPIC).map((t) => fold(t, T(...TOPIC[t]), Q.filter((q) => q[1] === t).map((q) => ask(q[0])).join(''), o)).join('') + fold('place', T('One section, module or area', 'Satu section, modul, atau area'), '<div class="tk-pick"><span class="ui-select"><select aria-label="' + T('Section, module or area', 'Section, modul, atau area') + '">' + options() + '</select></span>' + btn('place', T('Show status', 'Lihat status'), '', 'ui-btn--primary') + '</div><p class="tk-sub">' + T('An item works too: say or type its tag number.', 'Satu item juga bisa: ucapkan atau ketik nomor tag-nya.') + '</p>', o) + (page() === 'model' ? '' : fold('do', T('What the 3D model can do', 'Perintah untuk model 3D'), todo(), o)) + fold('set', T('Language and voice', 'Bahasa dan suara'), '<div class="tk-set"></div>', o) + '</section>';
}
const fold = (id, n, body, o) => '<div class="tk-f"><button type="button" class="tk-t" data-f="' + id + '" aria-expanded="' + (o === id) + '"><span>' + esc(n) + '</span>' + ic('chevron-down') + '</button><div class="tk-f__b"' + (o === id ? '' : ' hidden') + '>' + body + '</div></div>';
function options() {
  const d = S.d; if (!d) return '<option>…</option>'; const n = (t) => esc(String(t || '').replace(/\s*\(.*$/, ''));
  return d.facL.filter((f) => f.facility_code !== 'F00').map((f) => '<optgroup label="' + n(f.facility_name) + '"><option value="' + f.facility_code + '">' + f.facility_code + ' · ' + T('whole section', 'seluruh section') + '</option>' + Object.values(d.area).filter((a) => a.facility_code === f.facility_code && !/-A00$/.test(a.area_code)).map((a) => '<option value="' + esc(a.area_code) + '">' + esc(a.area_code) + ' · ' + n(a.area_name) + '</option>').join('') + '</optgroup>').join('');
}
const hearing = () => '<section class="tk-hear" data-on="' + (S.ear ? 1 : 0) + '"><i class="tk-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></i><p class="tk-hear__s">' + T('Listening. Say your question.', 'Mendengarkan. Silakan bertanya.') + '</p><p class="tk-hear__t" aria-live="polite">' + esc(S.hear) + '</p></section><section class="tk-sec"><h3>' + T('You can ask, for example', 'Contoh pertanyaan') + '</h3>' + (page() === 'model' ? ['do:recover', 'do:note', 'exposure', 'summary'] : NEAR[page()] || NEAR.executive).map((id) => ask(id)).join('') + '</section>';
const choose = () => '<section class="tk-sec"><h3>' + esc(S.pick.t) + '</h3>' + (S.pick.said ? '<p class="tk-sub">“' + esc(S.pick.said) + '”</p>' : '') + S.pick.L.map((x) => '<button type="button" class="tk-q" data-' + (x.p ? 'p' : 'q') + '="' + esc(x.p || x.q) + '"><span>' + esc(x.n) + '</span>' + ic('chevron-right') + '</button>').join('') + '</section>' + '<div class="tk-act">' + btn('home', T('All questions', 'Semua pertanyaan')) + '</div>';
function sheet() {
  const a = S.a, cut = /^(cost|evm|cashflow|change|risk)$/.test(a.page), m = H.data.meta;
  return '<article class="tk-a"><div class="tk-top"><button type="button" class="tk-back" data-a="home">' + ic('chevron-left') + T('All questions', 'Semua pertanyaan') + '</button>' + (a.L.length ? btn('say', T('Listen', 'Dengarkan'), 'speaker') : '') + '</div><h3>' + esc(a.title) + '</h3>' + (a.own ? '<p class="tk-sub">' + esc(a.sub) + '</p>' : '') + tiles(a.k) + '<div class="tk-s">' + a.L.map((x, i) => (x.v ? '' : '<p data-i="' + i + '">' + whole(x.c) + '</p>')).join('') + '</div>' + (a.busy ? '<p class="tk-load" role="status">' + esc(a.step || T('Reading the project tables', 'Membaca tabel proyek')) + '…</p>' : '')
    + (a.h.length ? '<section class="tk-sec"><h4>' + T('To highlight', 'Perlu di-highlight') + '</h4><ol class="tk-h">' + a.h.map((x) => '<li><a href="' + esc(x.go) + '" data-i="' + a.L.findIndex((q) => q.v && q.c === x.c) + '">' + rag(x.r) + '<span>' + esc(x.c) + '</span></a></li>').join('') + '</ol></section>' : '') + a.g.map((g, i) => '<div class="tk-g" data-g="' + i + '"></div>').join('') + a.b.map(list).join('')
    + (a.busy ? '' : '<p class="tk-src">' + T('Source: ', 'Sumber: ') + '<a href="#/' + a.page + '">' + esc(pageName(a.page)) + '</a>, ' + (cut ? T('cost cut-off ', 'cut-off biaya ') + date(m.cost_cutoff, 1) : T('data date ', 'tanggal data ') + date(m.data_date, 1)) + (a.note ? '. ' + esc(a.note) : '') + '</p><div class="tk-act">' + (a.page !== page() && !a.at ? btn('page', T('Open the page', 'Buka halaman'), 'external') : '') + (a.at && (small() || page() !== 'model') ? btn('model', T('Show on the 3D model', 'Lihat di model 3D'), 'quantity') : '') + btn('copy', T('Copy the text', 'Salin teks'), 'copy') + '</div><section class="tk-sec"><h4>' + T('Ask next', 'Pertanyaan berikutnya') + '</h4>' + (NEXT[a.id] || NEAR[a.page] || NEAR.executive).filter((x) => x !== a.id).slice(0, 3).map((id) => ask(id)).join('') + '</section>') + '</article>';
}
function draw() {
  if (!el) return; setLang(set.lang); const held = $('.tk-b').contains(D.activeElement), b = $('.tk-b'), v = S.ear ? 'hear' : S.view, top = v === S.was && v !== 'guide' ? b.scrollTop : 0; el.dataset.v = v; b.innerHTML = v === 'hear' ? hearing() : v === 'sheet' ? sheet() : v === 'pick' ? choose() : v === 'type' ? typed() : guide(); b.scrollTop = v === 'guide' && S.was === 'guide' ? S.top || 0 : top; S.was = v;
  if (v === 'guide' && S.open === 'set') settings($('.tk-set'), { changed: (k) => { if (k !== 'lang') return head(); draw(); const f = $('.tk-set [data-v="' + set.lang + '"]'); if (f) f.focus(); } }); if (v === 'sheet') { charts(); mark(); } head(); if (held && D.activeElement === D.body) $('.tk-mic').focus({ preventScroll: true });          // the button that was pressed is gone: the keyboard stays in the panel
}
const typed = () => { const L = filter($('.tk-in').value, set.lang); return '<section class="tk-sec"><h3>' + T('Matching questions', 'Pertanyaan yang cocok') + '</h3>' + (L.length ? L.map((id) => ask(id)).join('') : '<p class="tk-sub">' + T('Press Enter to search by meaning.', 'Tekan Enter untuk mencari menurut maknanya.') + '</p>') + '</section>'; };
function head() {
  const k = H.scope, d = S.d, m = H.data.meta || {}; $('.tk-hd h2').textContent = T('Ask the project', 'Tanya proyek'); $('.tk-hd p').textContent = (k === 'ALL' ? T('All contracts', 'Semua kontrak') : k + ((d && d.con[k]) ? ' ' + d.con[k].contract_name : '')) + (m.data_date ? ' · ' + date(m.data_date, 1) : '');
  el.querySelectorAll('[data-l]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === set.lang)); const v = $('[data-a=voice]'); v.setAttribute('aria-pressed', set.on); v.innerHTML = ic(set.on ? 'speaker' : 'mute', 'md'); v.setAttribute('aria-label', set.on ? T('Answers are read aloud', 'Jawaban dibacakan') : T('Answers are not read aloud', 'Jawaban tidak dibacakan')); v.title = v.getAttribute('aria-label');
  const i = $('.tk-in'), c = $('.tk-mic'); i.placeholder = T('Type or choose a question', 'Ketik atau pilih pertanyaan'); i.setAttribute('aria-label', i.placeholder); c.setAttribute('aria-pressed', !!S.ear); c.setAttribute('aria-label', S.ear ? T('Stop listening', 'Berhenti mendengarkan') : T('Ask by voice', 'Bertanya dengan suara')); c.title = c.getAttribute('aria-label'); c.innerHTML = ic(S.ear ? 'halt' : 'mic', 'md');
}
function charts() { S.a.g.forEach((g, i) => { const n = $('[data-g="' + i + '"]'); try { A.charts[g.f](n, g.o); } catch (e) { n.remove(); } }); }
/** the sentence that is being read is marked; the button shows whether the voice is on */
function mark() {
  const on = P && P.a === S.a && P.on; el.querySelectorAll('[data-i]').forEach((p) => { const h = on && +p.dataset.i === P.i; p.toggleAttribute('data-on', h); if (h && P.voice) { const b = $('.tk-b'), r = p.getBoundingClientRect(), q = b.getBoundingClientRect(); if (r.top < q.top + 8 || r.bottom > q.bottom - 8) p.scrollIntoView({ block: 'nearest' }); } });
  const s = $('[data-a=say]'); if (s) s.innerHTML = ic(on ? 'halt' : 'speaker') + (on ? P.wait ? T('Preparing the voice', 'Menyiapkan suara') : T('Stop', 'Berhenti') : T('Listen', 'Dengarkan'));
}

/* ---------------- asking ---------------- */
const quiet = () => { if (P) { const p = P; P = null; p.stop(); } };
const FOR = { fabrication: 'K1', modules: 'K1', weight: 'K1' };
async function answer(id, o = {}) {
  quiet(); const n = ++run, only = FOR[id], k = only || o.k || H.scope, q = byId[id], a = (S.a = { id, o, page: q ? q[2] : 'model', L: [], k: [], b: [], g: [], h: [], busy: 1, title: o.title || (q ? text(id) : ''), sub: '' }), ok = () => n === run && S.a === a; S.view = 'sheet'; S.msg = ''; S.pick = null; $('.tk-in').value = ''; const scope = (d) => { a.own = k !== H.scope; a.sub = (k === 'ALL' ? T('All contracts', 'Semua kontrak') : k + ' ' + ((d.con[k] || {}).contract_name || '')) + ', ' + date(H.data.meta.data_date, 1) + (only && H.scope !== 'ALL' && H.scope !== only ? T('. This belongs to ' + only + ' only.', '. Ini hanya milik ' + only + '.') : ''); };
  draw(); const add = (p) => { if (!p) return; (p.raw || (p.s || []).filter(Boolean).map((x) => ({ c: cap(x).c, s: said(x.s) }))).concat((p.v || []).map((x) => ({ c: cap(x).c, s: said(x.s), v: 1 }))).forEach((x) => a.L.push(x)); if (p.title) a.title = p.title; if (p.k) a.k = a.k.concat(p.k.filter(Boolean)); if (p.b && p.b.L.length) a.b.push(p.b); if (p.g) a.g.push(p.g); if (p.h) a.h = p.h; if (p.note) a.note = p.note; if (p.at) { a.at = p.at; a.tag = p.tag; } };
  try {
    const [d, up, E] = await Promise.all([H.data.dims(), H.data.up(), H.exec.compute(k)]); if (!ok()) return; S.d = d; scope(d); draw();
    const c = { k, E, d, up, dd: H.data.meta.data_date, lang: set.lang, p: o.p, disc: o.disc, step: (t) => { if (ok()) { a.step = t; const s = $('.tk-load'); if (s) s.textContent = t + '…'; } } }, r = (setLang(set.lang), ANS[id](c));
    if (r[Symbol.asyncIterator]) for (let x = await r.next(); !x.done; x = await (setLang(set.lang), r.next())) { if (!ok()) return; add(x.value); draw(); talkTo(a); } else { const x = await r; if (!ok()) return; add(x); }
  } catch (e) { if (!ok()) return; const no = e && (e.denied || /^FORBIDDEN/.test(e.code || '')); a.L = [{ c: no ? T('Your role has no access to these tables.', 'Peran Anda tidak punya akses ke tabel ini.') : T('The tables for this question could not be read. Please try again.', 'Tabel untuk pertanyaan ini tidak dapat dibaca. Silakan coba lagi.') }]; a.L[0].s = a.L[0].c; a.bad = 1; if (!no) (H.errors || []).push && H.errors.push({ where: 'ask:' + id, message: String((e && e.message) || e) }); }
  a.busy = 0; a.step = ''; if (a.at && small() && page() === 'model' && (await H.loadModule('model')).tell(a.at, a.tag)) return close();          // no room for both on a phone: the page itself reads it
  draw(); talkTo(a); if (P && P.a === a) P.feed(); if (a.at && !small() && page() === 'model') show(a);
}
/** starts the voice with the first sentences; later ones follow by themselves */
function talkTo(a, force) {
  if ((!set.on && !force) || !a.L.length || (P && P.a === a) || a.done) return; a.done = 1; const was = set.on; set.on = true;
  P = talk.play(a.L, { open: () => a.busy, at: mark, state: mark, end: () => { P = null; if (el && S.view === 'sheet') mark(); }, note: (w) => note(w) }); set.on = was; if (P) { P.a = a; if (!P.voice) { const p = P; P = null; p.stop(); } } mark();
}
/** without a voice on this device: say so once, and offer the voice service of the browser */
function note(w) {
  if (!el || S.noted === set.lang) return; S.noted = set.lang; const b = D.createElement('div'), { net, t, no } = noVoice(w); b.className = 'tk-note'; b.setAttribute('role', 'status');
  b.innerHTML = '<p>' + esc(t) + '</p>' + (net ? '<div class="tk-act">' + btn('net', T('Use that voice', 'Pakai suara itu')) + btn(w === 'better' ? 'keep' : 'nonet', no) + '</div>' : ''); const s = $('.tk-s'); if (s) s.after(b);
}
const VIEW = { x: 'exposure', chg: 'changes', rec: 'recovery' };
function show(a) { const p = a.at; location.hash = VIEW[p] ? '#/model?show=' + VIEW[p] : '#/model/' + p + (a.tag ? '?tag=' + encodeURIComponent(a.tag) : ''); if (small()) close(); }
/** a place on the list: an area, a section, or the tag number of an item */
const spot = (k) => { const g = S.d && S.d.tag && S.d.tag[k]; return g ? { k: g.area_code, tag: k } : { k }; };
/** something to do on the 3D model: the panel makes room for it */
async function command(c) {
  quiet(); run++; S.view = 'guide'; S.msg = ''; S.pick = null; $('.tk-in').value = ''; const m = await H.loadModule('model'); setLang(set.lang);
  if (/^(?:next|back)$/.test(c.do) && !m.meeting()) { S.view = 'pick'; S.pick = { t: T('No weekly review is running. Start it here:', 'Rapat mingguan belum berjalan. Mulai dari sini:'), L: [{ q: 'do:review', n: text('do:review') }] }; return draw(); }
  close(); setLang(set.lang); m.run(c);
}
/** what somebody said or typed */
async function put(texts) {
  const L = [].concat(texts), n = ++run; quiet(); if (!S.d) S.d = await H.data.dims();
  if (!S.d.tagL && L.some(tagged)) { S.view = 'guide'; S.msg = esc(T('Looking up the tag number…', 'Mencari nomor tag…')); draw(); await H.loadModule('xlib').then((X) => X.dims()).catch(() => {}); }          // the list of tags comes with the tables of the execution pages
  if (n !== run) return; S.msg = ''; S.d.project = (H.data.meta || {}).project; setLang(set.lang); const r = find(L, S.d, pages()), nm = (k) => { const g = spot(k).tag, a = S.d.area[k], f = S.d.fac[k]; if (g) return g + ' · ' + S.d.tag[g].tag_desc; return k + ' · ' + String((a && a.area_name) || (f && f.facility_name) || '').replace(/\s*\(.*$/, ''); };
  if (r.do && !r.many) return command(r); if (r.go) { S.view = 'guide'; S.msg = esc(T('Opened: ', 'Dibuka: ') + pageName(r.go)); $('.tk-in').value = ''; H.go(r.go); if (small()) close(); else draw(); return; }
  if (r.many) { S.view = 'pick'; S.pick = { t: T('Which one do you mean?', 'Yang mana maksud Anda?'), said: L[0], c: r.do && r, L: r.many.map((k) => ({ p: k, n: nm(k) })) }; return draw(); }
  if (r.id) return answer(r.id, { k: r.k, p: r.p, disc: r.disc });
  S.view = 'pick'; S.pick = { t: T('I did not find a locked question for this. Closest matches:', 'Belum ada pertanyaan terkunci untuk itu. Yang paling dekat:'), said: L[0], L: r.near.map((id) => ({ q: id, n: text(id) })) }; draw();
}
talk.ear = () => { if (S.ear) { S.ear.abort(); S.ear = null; run++; draw(); } };
const FAIL = { 'not-allowed': ['The microphone is blocked for this page. Allow it in the address bar of the browser, or type your question.', 'Mikrofon diblokir untuk halaman ini. Izinkan lewat bilah alamat browser, atau ketik pertanyaan Anda.'], 'service-not-allowed': ['Speech recognition is switched off in this browser. Type or choose a question.', 'Pengenalan suara dimatikan di browser ini. Ketik atau pilih pertanyaan.'], network: ['The speech service of the browser cannot be reached. Type or choose a question.', 'Layanan suara browser tidak dapat dihubungi. Ketik atau pilih pertanyaan.'], 'no-speech': ['Nothing was heard. Tap the microphone and try again.', 'Tidak ada suara yang terdengar. Tekan mikrofon dan coba lagi.'], 'audio-capture': ['No microphone was found on this device. Type or choose a question.', 'Mikrofon tidak ditemukan di perangkat ini. Ketik atau pilih pertanyaan.'], 'language-not-supported': ['This browser does not recognise this language. Switch the language, or type your question.', 'Browser ini belum mengenali bahasa ini. Ganti bahasa, atau ketik pertanyaan Anda.'] };
function hear() {
  if (S.ear) { S.ear.stop(); return; } quiet(); talk.stop(); talk.unlock(); setLang(set.lang);
  if (!canHear) { S.view = 'guide'; S.msg = T('This browser has no speech recognition. Chrome and Edge have it. You can type or choose a question here.', 'Browser ini tidak punya pengenalan suara. Chrome dan Edge memilikinya. Di sini Anda bisa mengetik atau memilih pertanyaan.'); return draw(); }
  if (!set.mic) { onDevice(set.lang).then((near) => { S.view = 'guide'; S.msg = '<b>' + T('Before the first question', 'Sebelum pertanyaan pertama') + '</b>' + (near ? T('Your voice is turned into text on this device.', 'Suara Anda diubah menjadi teks di perangkat ini.') : T('The browser turns your voice into text with its own speech service.', 'Browser mengubah suara Anda menjadi teks dengan layanannya sendiri.')) + (set.on && talk.voice() && talk.voice().studio ? T(' The answer is read by the studio voice of this project; its text goes through the Web App to the speech service of Google.', ' Jawaban dibacakan suara studio proyek ini; teksnya dikirim lewat Web App ke layanan suara Google.') : T(' The project data stays in this hub.', ' Data proyek tetap di hub ini.')) + '<span class="tk-act">' + btn('first', T('Start listening', 'Mulai mendengarkan'), 'mic', 'ui-btn--primary') + '</span>'; draw(); $('.tk-b').scrollTop = 0; }); return; }
  S.hear = ''; S.msg = ''; talk.tone('up'); const n = ++run; S.ear = listen({ lang: set.lang, text: (t) => { S.hear = t; const p = $('.tk-hear__t'); if (p) p.textContent = t; }, end: (L) => { S.ear = null; if (n !== run) return; talk.tone('down'); put(L); }, fail: (w) => { S.ear = null; if (n !== run || w === 'aborted') return draw(); S.view = 'guide'; S.msg = T(...(FAIL[w] || FAIL.network)); draw(); } }); draw();
}

/* ---------------- the panel ---------------- */
function make() {
  el = D.createElement('aside'); el.className = 'tk'; el.id = 'askPanel'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'askT');
  el.innerHTML = '<header class="tk-hd"><div><h2 id="askT"></h2><p></p></div><div class="ui-seg" role="group" aria-label="Language"><button type="button" data-l="id">ID</button><button type="button" data-l="en">EN</button></div><button type="button" class="ui-iconbtn" data-a="voice"></button><button type="button" class="ui-iconbtn" data-a="close" aria-label="Close">' + ic('x', 'md') + '</button></header><div class="tk-b"></div><form class="tk-c"><button type="button" class="tk-mic" data-a="mic"></button><input class="ui-input tk-in" type="text" autocomplete="off" enterkeyhint="search"></form>';
  D.body.appendChild(el); const place = () => { const t = D.querySelector('.ui-topbar'), r = t && t.getBoundingClientRect(); el.style.setProperty('--tk-top', small() || !r ? '0px' : Math.max(0, Math.round(r.bottom)) + 'px'); }; el.fit = place; addEventListener('resize', place); D.querySelector('#main') && addEventListener('scroll', place, { passive: true });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button,a'); if (!b || !el.contains(b)) return; const d = b.dataset, a = S.a; talk.unlock();
    if (/^do:/.test(d.q)) { if (d.q === 'do:note') command({ do: 'note', t: '' }); else put(text(d.q)); } else if (d.q) answer(d.q); else if (d.p && S.pick && S.pick.c) command(Object.assign({}, S.pick.c, { p: spot(d.p), many: null })); else if (d.p) answer('place', { p: spot(d.p) }); else if (d.act) H.loadModule('xlib').then((X) => X.drill && X.drill('act', d.act));
    else if (d.f) { S.open = S.open === d.f ? '' : d.f; S.top = $('.tk-b').scrollTop; draw(); const n = $('[data-f="' + d.f + '"]'); n.focus({ preventScroll: true }); if (S.open) n.parentNode.scrollIntoView({ block: 'nearest' }); }
    else if (d.l) { talk.save('lang', d.l); S.noted = ''; if (S.view === 'sheet' && a) answer(a.id, a.o); else draw(); }
    else if (d.a === 'mic') hear(); else if (d.a === 'first') { talk.save('mic', 1); S.msg = ''; hear(); } else if (d.a === 'close') close(); else if (d.a === 'home') { quiet(); run++; S.view = 'guide'; S.msg = ''; $('.tk-in').value = ''; S.was = ''; draw(); }
    else if (d.a === 'voice') { talk.save('on', !set.on); if (!set.on) quiet(); draw(); } else if (d.a === 'say') { if (P) quiet(); else { a.done = 0; S.noted = ''; talkTo(a, 1); } mark(); }
    else if (d.a === 'net') { set.v[set.lang] = talk.online().voiceURI; talk.save(); quiet(); b.closest('.tk-note').remove(); a.done = 0; talkTo(a, 1); } else if (d.a === 'keep') b.closest('.tk-note').remove(); else if (d.a === 'nonet') { talk.save('on', false); draw(); }
    else if (d.a === 'page') { H.go(a.page); if (small()) close(); } else if (d.a === 'model') show(a); else if (d.a === 'place') { const v = $('.tk-pick select').value; if (v) answer('place', { p: { k: v } }); }
    else if (d.a === 'copy') copy([a.title, a.sub, '', ...a.L.filter((x) => !x.v).map((x) => x.c), ...(a.h.length ? ['', ...a.h.map((x) => '- ' + x.c)] : [])].join('\n')); else if (b.nodeName === 'A' && small()) close();
  });
  $('.tk-c').onsubmit = (e) => { e.preventDefault(); const v = $('.tk-in').value.trim(); if (v) { talk.unlock(); put(v); } };
  $('.tk-in').addEventListener('input', () => { S.view = $('.tk-in').value.trim() ? 'type' : 'guide'; S.msg = ''; quiet(); run++; draw(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (S.ear) { S.ear.abort(); S.ear = null; draw(); } else if (P) { quiet(); mark(); } else close(); } });
  D.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || e.target !== D.body || !el.classList.contains('is-open') || !(S.ear || P)) return; e.stopPropagation(); if (S.ear) { S.ear.abort(); S.ear = null; draw(); } else { quiet(); mark(); } }, true);
  addEventListener('hashchange', () => { if (el && !el.hidden && S.view === 'guide' && !S.ear) setTimeout(draw, 0); if (el && !D.querySelector('.ui-topbar')) close(); });
  D.addEventListener('change', (e) => { if (e.target.id === 'hubContract' && el && !el.hidden) setTimeout(() => (S.view === 'sheet' && S.a && !S.a.o.k ? answer(S.a.id, S.a.o) : draw()), 0); });
}
const copy = (t) => { const ok = () => A.toast(T('Text copied.', 'Teks disalin.'), { tone: 'ok' }), old = () => { const x = D.createElement('textarea'); x.value = t; x.style.position = 'fixed'; x.style.opacity = 0; D.body.appendChild(x); x.select(); try { D.execCommand('copy'); ok(); } finally { x.remove(); } }; if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(ok, old); else old(); };
/** the page keeps its width: on a laptop the menu shrinks to icons while the panel is open */
function room(on) {
  const a = D.querySelector('.ui-app'); if (!a) return;
  if (on) { if (innerWidth >= 1180 && innerWidth < 1800 && a.dataset.sidebar !== 'rail') { S.side = a.dataset.sidebar || ''; a.dataset.sidebar = 'rail'; } return; }
  if (S.side == null) return; if (a.dataset.sidebar === 'rail') { if (S.side) a.dataset.sidebar = S.side; else a.removeAttribute('data-sidebar'); } S.side = null;
}
function open(o = {}) {
  if (!el) make(); back = D.activeElement; el.hidden = false; el.fit(); draw(); void el.offsetWidth; el.classList.add('is-open'); D.documentElement.classList.add('tk-on'); room(1); btnState(true); if (!S.d) H.data.dims().then((d) => { S.d = d; if (S.view === 'guide' && !S.ear) draw(); }).catch(() => {});
  if (o.q) answer(o.q, o); else if (o.hear && (canHear || !S.told)) { S.told = 1; hear(); } else if (!matchMedia('(pointer:coarse)').matches) $('.tk-in').focus({ preventScroll: true });
}
function close() { if (!el || !el.classList.contains('is-open')) return; quiet(); run++; if (S.ear) { S.ear.abort(); S.ear = null; } el.classList.remove('is-open'); D.documentElement.classList.remove('tk-on'); room(0); btnState(false); const e = el; setTimeout(() => { if (!e.classList.contains('is-open')) e.hidden = true; }, 260); if (back && back.isConnected) back.focus({ preventScroll: true }); }
const btnState = (on) => { const b = D.getElementById('hubAsk'); if (b) b.setAttribute('aria-expanded', on); };

H.register('ask', { words, talk, settings, noVoice, rag, copy, open, close, toggle: (o) => (el && el.classList.contains('is-open') ? close() : open(o)), put, answer, find, Q, DO, ANS, setLang, said, state: () => ({ S, P, el }) });
