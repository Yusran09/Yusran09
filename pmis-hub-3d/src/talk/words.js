/* Sentences in two forms, English or Indonesian: c for the screen, with exact figures, and s for the voice. The voice talks the way a colleague does: figures to the
   half ("almost 47 percent"), everyday words, signs, tags and abbreviations written the way they are said. */
const F = ADH.fmt, C = HUB.calc;
export let l = 'en';
export const setLang = (x) => { l = x === 'id' ? 'id' : 'en'; };
export const T = (en, id) => (l === 'id' ? id : en), full = (a) => Math.round(a * 1e4) >= 1e4;
/** template that keeps both forms of every value */
export const tx = (p, ...v) => p.reduce((o, q, i) => { const x = i < v.length ? v[i] ?? '' : '', d = x.c != null ? x : { c: x, s: x }; o.c += q + d.c; o.s += q + d.s; return o; }, { c: '', s: '' });

/** the screen keeps one form, the voice another */
export const two = (a, b) => (b ? { c: a.c ?? a, s: b.s ?? b } : a);
/* signs in front of a rounded figure: said() writes "about" or "almost" for the first one of a sentence */
const NEAR = '\ue001', LESS = '\ue002';
/** decimal sign of the language; the voice gets "minus", no thousands mark in Indonesian, no zeros at the end, and counts above a thousand rounded */
export const num = (v, d) => { if (v == null || !isFinite(v)) return { c: '–', s: T('no figure', 'tanpa angka') }; const a = Math.abs(v), t = F.num(a, d || 0), sg = (x) => (l === 'id' ? x.replace(/[.,]/g, (m) => (m === ',' ? '.' : ',')) : x), pl = (x) => (l === 'id' ? sg(x).replace(/\./g, '') : x), neg = v < 0 && /[1-9]/.test(t), k = a >= 1e4 ? 100 : 50, r = !d && a >= 1000 ? Math.round(a / k) * k : 0; return { c: (neg ? '−' : '') + sg(t), s: (neg ? 'minus ' : '') + (r ? (Math.abs(r - a) < 0.5 ? '' : NEAR) + pl(F.num(r, 0)) : d ? pl(t).replace(/([.,]\d*?)0+$/, '$1').replace(/[.,]$/, '') : pl(t)) }; };
/** a share or a gap the way one says it: exact below three, else to the half */
const easy = (v) => { const a = Math.abs(v), r = Math.round(a), h = Math.floor(a) + 0.5; return a < 3 || v < 0 ? num(v, 1).s : Math.abs(a - r) < 0.05 ? '' + r : Math.abs(a - h) < 0.2 ? NEAR + Math.floor(a) + T(' and a half', ' setengah') : (a < r ? LESS : NEAR) + r; };
export const pct = (v, d) => { const n = num(v == null ? null : v * 100, d ?? 1); return v == null ? n : { c: n.c + '%', s: (d == null || d ? easy(+(v * 100).toFixed(d ?? 1)) : n.s) + T(' percent', ' persen') }; };
export const pts = (v) => tx`${{ c: num(Math.abs(v), 1).c, s: easy(+Math.abs(v).toFixed(1)) }} ${T('points', 'poin')}`, days = (v) => tx`${num(Math.abs(v))} ${T(Math.abs(Math.round(v)) === 1 ? 'day' : 'days', 'hari')}`, tons = (v) => tx`${num(v)} ${T('tonnes', 'ton')}`;
/** progress, plan and gap as spoken figures: whole numbers when their difference is the rounded gap, else with the decimal. vr in points */
export const three = (a, p, vr) => { const r = Math.round, L = [a * 100, p * 100, Math.abs(vr)], w = L[2] >= 1 && Math.abs(r(L[1]) - r(L[0])) === r(L[2]); return L.map((v) => (!w ? num(v, 1).s : (Math.abs(v - r(v)) < 0.05 ? '' : v < r(v) ? LESS : NEAR) + r(v))); };
/** progress against the plan, spoken; alt = the other of the two forms, for the next place of a round */
export const stand = (n, a, p, v, alt) => { const [A, P, G] = three(a, p, v), k = Math.abs(v), on = (e, i) => T(tx`${n} is at ${A} percent, ${e}.`, tx`${n} sekarang ${A} persen, ${i}.`); return k < 0.05 ? on('right on plan', 'pas dengan rencana') : k < 0.95 ? on(tx`almost on plan, just ${G} points ${v < 0 ? 'behind' : 'ahead'}`, tx`hampir pas dengan rencana, cuma ${v < 0 ? 'kurang' : 'lebih'} ${G} poin`) : v < 0 ? alt ? T(tx`${n} has reached ${A} percent, against ${P} in the plan. That's ${G} points short.`, tx`${n} baru ${A} persen, sementara rencananya ${P}. Kurang ${G} poin.`) : T(tx`${n} is at ${A} percent. It should have been ${P} by now, so it's ${G} points behind.`, tx`${n} sekarang ${A} persen. Harusnya sudah ${P}, jadi masih ketinggalan ${G} poin.`) : T(tx`${n} is at ${A} percent. The plan was ${P}, so it's ${G} points ahead.`, tx`${n} sekarang ${A} persen. Rencananya ${P}, jadi lebih cepat ${G} poin.`); };
/** SPI against last week and what was earned in it, spoken */
export const trend = (s, w, d) => { const a = num(s, 2), b = num(w, 2); if (w == null) return T(tx`The SPI is ${a}.`, tx`SPI-nya ${a}.`); const go = a.c === b.c ? 0 : s - w; return T(tx`The SPI is ${a}, ${go ? tx`${go > 0 ? 'up' : 'down'} from ${b} last week` : 'the same as last week'}.${d > 0.05 ? tx` In that week we gained ${pts(d)}.` : ''}`, tx`SPI-nya ${a}, ${go ? tx`${go > 0 ? 'naik' : 'turun'} dari ${b} minggu lalu` : 'masih sama dengan minggu lalu'}.${d > 0.05 ? tx` Dalam seminggu itu progresnya naik ${pts(d)}.` : ''}`); };
const MON = { en: 'January February March April May June July August September October November December'.split(' '), id: 'Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split(' ') };
/** 15 November 2028, short: 15 Nov 2028 */
export const date = (d, s) => { const [y, m, q] = C.d10(d).split('-').map(Number), n = MON[l][m - 1]; return n ? q + ' ' + (s ? n.slice(0, 3) : n) + ' ' + y : '–'; };
export const month = (d) => { const [y, m] = C.d10(d).split('-').map(Number); return MON[l][m - 1] + ' ' + y; };
export const money = (v) => { if (v == null || !isFinite(v)) return num(null); const a = Math.abs(v), b = a >= 1e9, n = num(b ? a / 1e9 : a / 1e6, b ? 2 : a < 1e8 ? 1 : 0), w = b ? T('billion', 'miliar') : T('million', 'juta'); return { c: 'USD ' + n.c + ' ' + w, s: n.s + ' ' + w + T(' dollars', ' dolar') }; };
/** a, b and c */
export const list = (L) => { const two = L.some((x) => / (and|dan) /.test(x.c ?? x)); return L.reduce((o, x, i) => tx`${o}${!i ? '' : i < L.length - 1 ? ', ' : T(two ? ', and ' : ' and ', (L.length > 2 ? ',' : '') + (two ? ' serta ' : ' dan '))}${x}`, ''); };
export const cap = (x) => { const u = (t) => t[0].toUpperCase() + t.slice(1); return x.c == null ? u(x) : { c: u(x.c), s: u(x.s) }; };
export const plus = (d) => (d == null ? '' : (d > 0 ? '+' : '') + num(d).c + T(' d', ' hari'));
export const gap = (v) => (Math.abs(v) < 0.05 ? T('in line with the plan', 'sesuai rencana') : v < 0 ? T(tx`${pts(v)} behind`, tx`tertinggal ${pts(v)}`) : T(tx`${pts(v)} ahead`, tx`lebih cepat ${pts(v)}`));
export const against = (d) => (d == null ? '' : !Math.round(d) ? T(', on the baseline date', ', tepat pada baseline') : d > 0 ? T(tx`, ${days(d)} after the baseline`, tx`, ${days(d)} setelah baseline`) : T(tx`, ${days(d)} before the baseline`, tx`, ${days(d)} sebelum baseline`));

/** a long delay in months, for the voice: 159 days -> "about 5 months" */
export const months = (d) => { const m = Math.round(Math.abs(d) / 15.2) / 2; return d == null || Math.abs(d) < 45 ? '' : T(', about ', ', sekitar ') + (m % 1 ? T(Math.floor(m) + ' and a half', Math.floor(m) + ' setengah') : m) + T(' months', ' bulan'); };
/** days against the baseline, spoken: ", 159 days late, about 5 months" */
export const shift = (d) => (d == null ? '' : !Math.round(d) ? T(', right on the baseline', ', pas dengan baseline') : d > 0 ? T(tx`, ${days(d)} later than the baseline${months(d)}`, tx`, mundur ${days(d)} dari baseline${months(d)}`) : T(tx`, ${days(d)} earlier than the baseline`, tx`, maju ${days(d)} dari baseline`));

/* everyday words for the voice; the screen keeps the terms of a report */
const EASY = {
  id: [[/\b(\d+ hari) setelah baseline/g, 'mundur $1 dari baseline'], [/\b(\d+ hari) sebelum baseline/g, 'maju $1 dari baseline'], [/ mencapai (?=[\d\ue001\ue002])/g, ' sekarang '], [/, (?:dari )?rencana (?=[\d\ue001\ue002])/g, ', rencananya '], [/ (?:dari|terhadap) rencana (?=[\d\ue001\ue002])/g, ', rencananya '], [/\bterlambat\b/g, 'telat'], [/\bTerlambat\b/g, 'Telat'], [/\btertinggal\b/g, 'ketinggalan'], [/\bTertinggal\b/g, 'Ketinggalan'], [/\bPerkiraan selesai\b/g, 'Perkiraan selesainya'], [/\bberstatus kritis/g, 'sudah kritis'], [/\b(?:melewati|setelah) tanggal kebutuhan/g, 'lewat dari tanggal butuhnya'], [/\bpurchase order\b/gi, 'order'], [/\bsudah terkirim/g, 'sudah datang'], [/\bPemicu utamanya adalah\b/g, 'Penyebab utamanya'], [/^Terdiri dari\b/g, 'Isinya'], [/\bberada di\b/g, 'posisinya di'], [/\bArtinya\b/g, 'Jadi'], [/\bEstimasi biaya akhir \(EAC\)/g, 'Perkiraan biaya akhirnya'], [/\bditandatangani\b/g, 'diteken'], [/\bhingga\b/g, 'sampai'], [/\bterdapat\b/g, 'ada'], [/\bmemerlukan\b/g, 'butuh'], [/^Penyebab terbuka yang terbesar adalah\b/, 'Penyebab yang paling besar']],
  en: [[/\b([Ii]s|[Aa]re|[Hh]as|[Hh]ave|[Dd]oes|[Dd]o|[Ww]as|[Ww]ere) not\b/g, "$1n't"], [/\b([Tt]hat|[Tt]here|[Ii]t) is\b/g, "$1's"], [/\bcannot\b/g, "can't"], [/, against a plan of /g, ', and the plan was '], [/, against (?=[\d\ue001\ue002])/g, ', compared with '], [/ is forecast for (?=\d)/g, ' is now expected on '], [/\bThe forecast finish is\b/g, "It's now expected to finish on"], [/ days after the baseline/g, ' days later than the baseline'], [/\bpurchase orders?\b/g, (m) => m.slice(9)], [/\bafter the need date\b/g, 'after the date we need them'], [/\bThe main driver is\b/g, 'The main reason is'], [/ planned\b(?=[.,])/g, ' in the plan']],
};
const SPELL = /^(FPSO|ORF|LER|EAC|ITR|IFC|SPI|CPI|TRIR|ESD|RFSU|AFE|VAC|BAC|TCPI|LLI|PO|VO|HSE|TOC|NTE|DCMA|BEI|CPLI|EMV|IPC|EOT|PI|RFC|QA|EPC|EPCI|ROV)$/;
/** how a text is said: signs as words, abbreviations letter by letter */
export const said = (t) => { let k = 0; return EASY[l].reduce((s, [r, w]) => s.replace(r, w), t).replace(/([\ue001\ue002])\s*/g, (m, c) => (k++ ? '' : c === LESS ? T('almost ', 'hampir ') : T('about ', 'sekitar '))).replace(/[“”"]/g, '').replace(/\s*[–—]\s*/g, ', ').replace(/\s*&\s*/g, ' and ').replace(/\s*[/·|]\s*/g, ', ').replace(/[±≈~]\s*/g, T('about ', 'sekitar ')).replace(/≥\s*/g, T('at least ', 'minimal ')).replace(/≤\s*/g, T('at most ', 'maksimal ')).replace(/(\d)\s?%/g, T('$1 percent', '$1 persen')).replace(/\bincl\./gi, T('including', 'termasuk')).replace(/\s*→\s*/g, T(' to ', ' ke ')).replace(/\+\s?(?=\d)/g, 'plus ').replace(/(\d)\s?d\b/g, T('$1 days', '$1 hari'))
  .replace(/(\d)(?:in|″)(?=[\s,.]|$)/g, T('$1 inch', '$1 inci')).replace(/\bKP\s*(\d+)\s*-\s*(\d+)/g, T('K P $1 to $2', 'K P $1 sampai $2')).replace(/[()]/g, ', ').replace(/\s*,(\s*,)*/g, ',').replace(/,\s*([.!?:;])/g, '$1')
  .replace(/\b[A-Z]{2,6}\b/g, (w) => (SPELL.test(w) || !/[AEIOU]/.test(w) ? w.split('').join(' ') : w)).replace(/\s{2,}/g, ' ').trim().replace(/^[a-z]/, (c) => c.toUpperCase()); };
/** a tag letter by letter, without the code of its area */
export const tagged = (t, u) => ({ c: t, s: (u && t.startsWith(u + '-') ? t.slice(u.length + 1) : t).replace(/^[A-Z]\d\d-(?=.)/, '').replace(/[^A-Za-z0-9]+/g, ', ').replace(/[A-Za-z0-9]+/g, (w) => w.split('').join(' ')) });
