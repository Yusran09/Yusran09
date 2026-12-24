/* The spoken status on the 3D page: a strip below the model with the sentence that is read, the figure it is about and the controls.
   While it speaks the model takes the colours of the sentence, and in a round the camera goes from area to area.
   Text: brief.js. Voice, words and settings are the ones of the question panel, so both speak alike and only one of them at a time. */
import { S, K, $, $$, esc, ic, calm, small, bar, select, view, flyTo, front, tint, paint, mark, clock, pads, state, curve } from './page.js';
import { words, text, title, here, worst, areas, sections, whole } from './brief.js';
import { now, round, kind, hide, spot } from './expo.js';

let M = null, V = null, auto = false, own = 0, told = {};                        // M = question panel module; V = what is being read; auto = read what is chosen; own = the choice was made by the page; told = notes about the voice that were shown
const T = (a, b) => M.words.T(a, b), set = () => M.talk.set, scene = (f, ms) => { if (!K.in) f(calm() ? 0 : ms); };
export const speaking = () => !!V, ready = () => words().then((m) => (M = m));
/** a choice made by a link or by a round does not count as made by hand */
export const quietly = (f) => { own++; try { return f(); } finally { own--; } };

/* ---------------- what is read ---------------- */
const ROUND = {
  late: () => { const W = worst(); return [{ k: '', kind: 'late' }, ...W.map((u) => ({ k: u.k, kind: 'share' })), { k: '', kind: 'end', done: W.map((u) => u.k) }]; },
  all: () => [{ k: '' }, ...sections().map((k) => ({ k })), { k: '', kind: 'end' }],
  sec: () => { const f = S.u.slice(0, 3); return [{ k: f }, ...areas(f).map((u) => ({ k: u.k })), { k: f, kind: 'end', f }]; },
};
/** reads one place, or a round of places; focus = the keyboard goes to the controls */
export function play(L, focus) {
  if (!M) { ready().then(() => K && K.root.isConnected && play(L, focus)); return; } M.talk.unlock(); if (S.x && !L[0].x) hide({});
  if (!V) { V = { n: 0, was: { mode: S.mode, pick: S.pick, T: S.T, plan: S.plan, panel: K.root.getAttribute('data-panel') } }; if (S.T != null || S.plan) clock(null, false); open(); }
  clearTimeout(V.tm); V.round = L.length > 1; V.stops = L; V.at0 = -1; go(0); if (focus && V) $('[data-y=play]', V.el).focus({ preventScroll: true });
}
/** text of the stop that is open; i = its place in the round */
const line = () => text(V.round ? Object.assign({ i: V.i }, V.stops[V.i]) : V.stops[V.i], set().lang, !V.round && !!set().long);
/** one stop: camera, text, voice. at = sentence to start with, by number or by name */
function go(i, at) {
  const q = V.stops[i], n = ++V.n, g = set().lang; if (!q) return done(); V.i = i; V.over = false; M.words.setLang(g);
  const t = line(), z = V.stops.length - 2; if (t.L[0] && i && i <= z && (!(i % 2) || (i === z && i > 2))) t.L[0].s = (i === z && i > 2 ? T('And finally, ', 'Terakhir, ') : T(['Next, ', 'Then, '], ['Berikutnya, ', 'Lalu, '])[(i / 2) % 2]) + t.L[0].s; V.L = t.L; V.wait = t.wait; K.news = news; heading(q); marks();
  V.p = M.talk.play(V.L, { lang: g, from: typeof at === 'string' ? Math.max(0, V.L.findIndex((x) => x.id === at)) : at || 0, open: () => V && n === V.n && V.wait, at: show, state: ctl, note, end: (ok) => { if (V && n === V.n) { if (ok) go(i + 1); else stop(); } } }); ctl();
  if (V.round && V.at0 !== i) { V.at0 = i; if (q.x) return spot(q.r, q.r && q.r.kind); quietly(() => { if (q.k) select(q.k, null, 'data'); else { if (S.u) select(''); scene((ms) => view(front(), ms), 1150); } }); }          // after the strip is filled: the camera needs its height
}
/** a table has arrived: the sentences that were missing follow */
function news() {
  if (!V || V.over) return; if (S.x && V.round) { const n = V.stops.length, L = V.stops = round(); if (V.i === n - 1 && L.length > n) return go(V.i); heading(L[V.i]); } const t = line(), now = Math.max(V.at || 0, V.p ? V.p.j : 0), had = new Set(V.L.slice(0, now + 1).map((x) => x.id)); V.L.splice(now + 1, 1e3, ...t.L.filter((x) => !had.has(x.id))); V.wait = t.wait; marks(); ctl(); V.p.feed();
}
function done() { V.over = true; V.n++; K.news = null; V.i = V.stops.length - 1; ctl(); if (V.p && V.p.voice) V.tm = setTimeout(() => { if (V && V.over && !V.el.matches(':hover') && !$(':focus-visible', V.el)) stop(); }, 3500); }
/** silence; colours, date and panel are again as they were before */
export function stop() {
  if (!V) return false; const v = V; V = null; clearTimeout(v.tm); if (v.p) v.p.stop(); if (!K) return true; K.news = null; S.cue = null;
  const r = K.root, f = v.el.contains(document.activeElement); v.el.remove(); r.style.removeProperty('--m3-y'); if (small() && v.was.panel !== r.getAttribute('data-panel') && !v.hand) { r.setAttribute('data-panel', v.was.panel); curve(); }
  tint(v.free ? S.mode : v.was.mode, v.free ? S.pick : v.was.pick); if (v.was.T != null || v.was.plan) clock(v.was.T, v.was.plan); mark(); state(); if (f && r.isConnected) $('[data-x=say]', r).focus({ preventScroll: true }); if (r.isConnected) frame(); return true;
}
/** something was chosen: by hand it ends the round, or it is read itself */
export function picked(how) { if (own) return; if (auto && S.u) play([here()]); else if (V && how !== 'walk' && (V.round || S.u)) stop(); }
/** the colours were chosen by hand: they stay */
export const taken = () => { if (V) { V.free = 1; if (S.cue) { S.cue = null; mark(); } } };
export const here1 = () => (V ? stop() : play(S.x ? now() : [here()]));
export function key(e) { if (!V) return false; if (e.key === 'Escape') return stop(); if (e.key !== ' ' || /^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(e.target.nodeName)) return false; e.preventDefault(); toggle(); return true; }
addEventListener('hashchange', () => { if (/^#\/model([/?]|$)/.test(location.hash)) return; stop(); if (S.x) { S.mode = S.x.was.mode; S.pick = S.x.was.pick; S.x = null; } });          // another page: silent, and the exposure is off

/* ---------------- the strip ---------------- */
const btn = (y, i, c) => '<button type="button" class="ui-iconbtn' + (c || '') + '" data-y="' + y + '">' + (i ? ic(i) : '') + '</button>';
function open() {
  const r = K.root, e = V.el = document.createElement('section'); e.className = 'm3-say'; e.innerHTML = '<div class="m3-say__p"></div><p class="m3-say__h"></p><div class="m3-say__f"></div><p class="m3-say__c"></p><div class="m3-say__b">' + btn('prev', 'm3-prev') + btn('play', '', ' m3-say__go') + btn('next', 'm3-next') + '<div class="ui-seg" role="group" aria-label="Language"><button type="button" data-g="id">ID</button><button type="button" data-g="en">EN</button></div>' + btn('close', 'x') + '</div><div class="m3-say__n" role="status" hidden></div>';
  e.onclick = onStrip; if (small()) r.setAttribute('data-panel', 'off'); $('.m3-scene', r).appendChild(e); mark(); state(); requestAnimationFrame(grown);
}
/** the strip has a new height: the picture keeps clear of it */
function grown() { if (!V) return; K.root.style.setProperty('--m3-y', V.el.offsetHeight + 'px'); if (!V.round) frame(); }
/** the same view beside the strip; a move to the chosen place that has just begun goes on */
const frame = () => scene((ms) => { const g = K.E.goal(); if (g && S.u) flyTo(S.u, S.o); else K.E.go(Object.assign({}, g || K.E.cam, { pad: pads() }), ms); }, 380);
function heading(q) { const t = title(q), n = V.round && V.i && V.i < V.stops.length - 1 ? V.i + ' / ' + (V.stops.length - 2) : '', h = $('.m3-say__h', V.el); h.innerHTML = '<b>' + esc(t[1]) + '</b><span>' + esc(t[0]) + '</span>' + (n ? '<i>' + n + '</i>' : ''); V.el.setAttribute('aria-label', T('Spoken status', 'Status yang dibacakan')); $$('[data-g]', V.el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.g === set().lang)); }
const marks = () => { $('.m3-say__p', V.el).innerHTML = V.L.map((x, i) => '<button type="button" data-n="' + i + '" aria-label="' + esc(x.f ? x.f.n : i + 1) + '" title="' + esc(x.f ? x.f.n : '') + '"' + (i < V.at ? ' data-s="was"' : i === V.at ? ' data-s="on"' : '') + '></button>').join(''); };
/** the sentence that starts now */
function show(i) {
  const x = V.L[i], f = x.f, c = $('.m3-say__c', V.el); V.at = i; c.textContent = x.c; if (!calm() && c.animate) c.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  $('.m3-say__f', V.el).innerHTML = f ? '<span>' + esc(f.n) + '</span><b>' + esc(f.v) + '</b>' + M.rag(f.r) + (f.a == null ? '' : bar(f.a, f.p, f.r)) + (f.t ? '<small>' + esc(f.t) + '</small>' : '') : ''; marks(); cue(x.q); ctl();
}
/** the model shows what the sentence is about: its colours, and only the discipline or the items it names */
function cue(q) {
  if (S.x) return q.x && kind(q.x); if (K.in || V.free || !q.m) return; let t = q.t; if (t && !K.V.O.concat(K.F ? K.F.O : []).some((o) => t.has(o.tag))) t = null; const c = q.g != null || t ? { g: q.g, t } : null, w = S.cue, same = c === w || (c && w && c.g === w.g && !c.t && !w.t); S.cue = c;
  if (S.mode !== q.m) tint(q.m); else if (!same) paint(); if (!same) mark();
}
function ctl() {
  if (!V) return; const on = V.p && V.p.on && !V.over, last = V.i >= V.stops.length - 1, b = (y, i, t, off) => { const n = $('[data-y=' + y + ']', V.el); if (n.dataset.i !== i) { n.dataset.i = i; n.innerHTML = ic(i); } n.setAttribute('aria-label', t); n.title = t; n.disabled = !!off; };
  b('play', on ? 'm3-stop' : 'm3-play', V.over ? T('Listen again', 'Putar ulang') : on ? T('Pause', 'Jeda') : T('Continue', 'Lanjutkan')); b('prev', 'm3-prev', V.round ? S.x ? T('Previous one', 'Sebelumnya') : T('Previous area', 'Area sebelumnya') : T('Previous sentence', 'Kalimat sebelumnya'), V.round ? !V.i : !V.at); b('next', 'm3-next', V.round ? S.x ? T('Next one', 'Berikutnya') : T('Next area', 'Area berikutnya') : T('Next sentence', 'Kalimat berikutnya'), V.over || (V.round ? last : V.at >= V.L.length - 1)); b('close', 'x', T('Close', 'Tutup'));
  $('.m3-say__c', V.el).setAttribute('aria-live', V.p && V.p.voice ? 'off' : 'polite');
}
const toggle = () => { if (V.over) { V.at0 = -1; go(0); } else if (V.p.on) V.p.pause(); else V.p.play(); ctl(); };
function onStrip(e) {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, step = d.y === 'next' ? 1 : -1; M.talk.unlock();
  if (d.n) { if (V.over) go(V.i, +d.n); else V.p.go(+d.n); } else if (d.g) { M.talk.save('lang', d.g); go(V.i, V.L[V.at].id); } else if (d.y === 'play') toggle(); else if (d.y === 'close') stop(); else if (d.y === 'net' || d.y === 'text' || d.y === 'keep') { $('.m3-say__n', V.el).hidden = true; grown(); if (d.y === 'keep') return; if (d.y === 'net') { set().v[set().lang] = M.talk.online().voiceURI; M.talk.save(); } else M.talk.save('on', false); go(V.i, V.L[V.at].id); }
  else if (V.round) go(V.i + step); else if (V.over) go(0, V.L.length - 2); else V.p.go(V.at + step);
}
/** without a voice on this device the text runs on as captions; the voice service of the browser is only used after a yes */
function note(w) {
  const id = set().lang + w; if (told[id]) return; told[id] = 1; const q = M.noVoice(w), n = $('.m3-say__n', V.el), b = (y, t) => '<button type="button" class="ui-btn ui-btn--sm" data-y="' + y + '">' + t + '</button>'; n.innerHTML = '<p>' + esc(q.t) + '</p>' + (q.net ? b('net', T('Use that voice', 'Pakai suara itu')) + b(w === 'better' ? 'keep' : 'text', q.no) : ''); n.hidden = false; grown();
}

/* ---------------- the menu ---------------- */
export async function menu(n) {
  if (!M) { n.innerHTML = '<p class="m3-pop__t">…</p>'; await ready(); } M.words.setLang(set().lang); const q = S.x ? now()[0] : here(), f = S.u.slice(0, 3), W = worst(), t = title(q), A1 = S.u ? areas(f) : [], Z = sections(), it = (a, i, x, c) => '<button type="button" data-b="' + a + '">' + ic(i, 'sm') + '<span>' + esc(x) + '</span>' + (c ? '<small>' + c + '</small>' : '') + '</button>';
  n.innerHTML = '<p class="m3-pop__t">' + T('Listen to the status of', 'Dengarkan status') + '</p>' + it('here', 'speaker', t[1]) + (W.length > 1 ? it('late', 'speaker', T('Areas that need attention', 'Area yang perlu perhatian'), W.length) : '') + (A1.length > 1 ? it('sec', 'speaker', T('All areas of ', 'Semua area ') + K.B.fname(f), A1.length) : Z.length > 1 ? it('all', 'speaker', T('All sections, one by one', 'Semua section, satu per satu'), Z.length) : '')
    + '<hr>' + it('copy', 'copy', T('Copy the text', 'Salin teks')) + '<hr><div class="m3-set"></div><label class="hub-check"><input type="checkbox" data-b="auto"' + (auto ? ' checked' : '') + '> ' + T('Speak when I select something', 'Bacakan saat saya memilih') + '</label>';
  M.settings($('.m3-set', n), { length: 1, changed: (k) => { if (k === 'lang') { menu(n); $('[data-v=' + set().lang + ']', n).focus(); } if (V && !V.over && k !== 'tones') go(V.i, V.L[V.at].id); } });
  n.onclick = (e) => { e.stopPropagation(); const b = e.target.closest('button[data-b]'), a = b && b.dataset.b; if (!a) return; K.pop.say.close(); if (a === 'copy') { const p = title(q); whole(q, set().lang, !!set().long).then((L) => M.copy([p[1] + (p[0] ? ' (' + p[0] + ')' : ''), '', ...L.map((x) => x.c)].join('\n'))); } else play(a !== 'here' ? ROUND[a]() : S.x ? now() : [q], true); };
  $('[data-b=auto]', n).onchange = (e) => { auto = e.target.checked; };
}
