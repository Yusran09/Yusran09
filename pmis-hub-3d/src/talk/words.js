/* Sentences in two forms, English or Indonesian: c for the screen and s for the voice, with signs, numbers, tags and abbreviations written the way they are said. */
const F = ADH.fmt, C = HUB.calc;
export let l = 'en';
export const setLang = (x) => { l = x === 'id' ? 'id' : 'en'; };
export const T = (en, id) => (l === 'id' ? id : en), full = (a) => Math.round(a * 1e4) >= 1e4;
/** template that keeps both forms of every value */
export const tx = (p, ...v) => p.reduce((o, q, i) => { const x = i < v.length ? v[i] ?? '' : '', d = x.c != null ? x : { c: x, s: x }; o.c += q + d.c; o.s += q + d.s; return o; }, { c: '', s: '' });

/** decimal sign of the language; the voice gets "minus", no thousands mark in Indonesian and no ",0" */
export const num = (v, d) => { if (v == null || !isFinite(v)) return { c: '–', s: T('no figure', 'tanpa angka') }; const t = F.num(Math.abs(v), d || 0), q = l === 'id' ? t.replace(/[.,]/g, (m) => (m === ',' ? '.' : ',')) : t, w = l === 'id' ? q.replace(/\./g, '') : q, neg = v < 0 && /[1-9]/.test(t); return { c: (neg ? '−' : '') + q, s: (neg ? 'minus ' : '') + (d ? w.replace(/[.,]0+$/, '') : w) }; };
export const pct = (v, d) => { const n = num(v == null ? null : v * 100, d ?? 1); return v == null ? n : { c: n.c + '%', s: n.s + T(' percent', ' persen') }; };
export const pts = (v) => tx`${num(Math.abs(v), 1)} ${T('points', 'poin')}`, days = (v) => tx`${num(Math.abs(v))} ${T(Math.abs(Math.round(v)) === 1 ? 'day' : 'days', 'hari')}`, tons = (v) => tx`${num(v)} ${T('tonnes', 'ton')}`;
const MON = { en: 'January February March April May June July August September October November December'.split(' '), id: 'Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split(' ') };
/** 15 November 2028, short: 15 Nov 2028 */
export const date = (d, s) => { const [y, m, q] = C.d10(d).split('-').map(Number), n = MON[l][m - 1]; return n ? q + ' ' + (s ? n.slice(0, 3) : n) + ' ' + y : '–'; };
export const month = (d) => { const [y, m] = C.d10(d).split('-').map(Number); return MON[l][m - 1] + ' ' + y; };
export const money = (v) => { if (v == null || !isFinite(v)) return num(null); const a = Math.abs(v), b = a >= 1e9, n = num(b ? a / 1e9 : a / 1e6, b ? 2 : a < 1e8 ? 1 : 0), w = b ? T('billion', 'miliar') : T('million', 'juta'); return { c: 'USD ' + n.c + ' ' + w, s: n.s + ' ' + w + T(' US dollars', ' dolar Amerika') }; };
/** a, b and c */
export const list = (L) => { const two = L.some((x) => / (and|dan) /.test(x.c ?? x)); return L.reduce((o, x, i) => tx`${o}${!i ? '' : i < L.length - 1 ? ', ' : T(two ? ', and ' : ' and ', (L.length > 2 ? ',' : '') + (two ? ' serta ' : ' dan '))}${x}`, ''); };
export const cap = (x) => { const u = (t) => t[0].toUpperCase() + t.slice(1); return x.c == null ? u(x) : { c: u(x.c), s: u(x.s) }; };
export const plus = (d) => (d == null ? '' : (d > 0 ? '+' : '') + num(d).c + T(' d', ' hari'));
export const gap = (v) => (Math.abs(v) < 0.05 ? T('in line with the plan', 'sesuai rencana') : v < 0 ? T(tx`${pts(v)} behind`, tx`tertinggal ${pts(v)}`) : T(tx`${pts(v)} ahead`, tx`lebih cepat ${pts(v)}`));
export const against = (d) => (d == null ? '' : !Math.round(d) ? T(', on the baseline date', ', tepat pada baseline') : d > 0 ? T(tx`, ${days(d)} after the baseline`, tx`, ${days(d)} setelah baseline`) : T(tx`, ${days(d)} before the baseline`, tx`, ${days(d)} sebelum baseline`));

const SPELL = /^(FPSO|ORF|LER|EAC|ITR|IFC|SPI|CPI|TRIR|ESD|RFSU|AFE|VAC|BAC|TCPI|LLI|PO|VO|HSE|TOC|NTE|DCMA|BEI|CPLI|EMV|IPC|EOT|PI|RFC|QA|EPC|EPCI|ROV)$/;
/** how a text is said: signs as words, abbreviations letter by letter */
export const said = (t) => t.replace(/[“”"]/g, '').replace(/\s*[–—]\s*/g, ', ').replace(/\s*&\s*/g, ' and ').replace(/\s*[/·|]\s*/g, ', ').replace(/[±≈~]\s*/g, T('about ', 'sekitar ')).replace(/≥\s*/g, T('at least ', 'minimal ')).replace(/≤\s*/g, T('at most ', 'maksimal ')).replace(/(\d)\s?%/g, T('$1 percent', '$1 persen')).replace(/\bincl\./gi, T('including', 'termasuk')).replace(/\s*→\s*/g, T(' to ', ' ke ')).replace(/\+\s?(?=\d)/g, 'plus ').replace(/(\d)\s?d\b/g, T('$1 days', '$1 hari'))
  .replace(/(\d)(?:in|″)(?=[\s,.]|$)/g, T('$1 inch', '$1 inci')).replace(/\bKP\s*(\d+)\s*-\s*(\d+)/g, T('K P $1 to $2', 'K P $1 sampai $2')).replace(/[()]/g, ', ').replace(/\s*,(\s*,)*/g, ',').replace(/,\s*([.!?:;])/g, '$1')
  .replace(/\b[A-Z]{2,6}\b/g, (w) => (SPELL.test(w) || !/[AEIOU]/.test(w) ? w.split('').join(' ') : w)).replace(/\s{2,}/g, ' ').trim();
/** a tag letter by letter, without the code of its area */
export const tagged = (t, u) => ({ c: t, s: (u && t.startsWith(u + '-') ? t.slice(u.length + 1) : t).replace(/^[A-Z]\d\d-(?=.)/, '').replace(/[^A-Za-z0-9]+/g, ', ').replace(/[A-Za-z0-9]+/g, (w) => w.split('').join(' ')) });
