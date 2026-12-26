/* From a spoken or typed sentence to one of the locked questions. Words lead to subjects, subjects to a question; contracts, sections, areas, modules, disciplines and
   tags are recognised only when they stand in the project tables. Nothing is guessed: without a clear winner the closest questions are offered. */

/** id, topic, page, question in English and Indonesian, weight of each subject. "*" adds the general subjects of a status question */
export const Q = [
  ['summary', 'ov', 'executive', 'Summarise our progress, the delay, the status and what to highlight', 'Rangkum progres kita saat ini, delay, status, dan apa yang perlu di-highlight', 'sum6 prog2 delay2 stat1.5 high2 plan.5 proj1.6 worst.5'],
  ['highlight', 'ov', 'executive', 'What should I highlight?', 'Apa yang perlu saya highlight?', 'high6 stat.5'],
  ['changes', 'ov', 'executive', 'What changed since last week?', 'Apa yang berubah sejak minggu lalu?', 'chg6 last3.5 prog1 stat.5'],
  ['decisions', 'ov', 'executive', 'Which decisions are pending?', 'Keputusan apa yang masih menunggu?', 'dec6 wait2'],
  ['progress', 'ps', 'progress', 'What is our progress against plan?', 'Berapa progres kita terhadap rencana?', 'prog4 plan2 stat1 last.5 proj1'],
  ['phases', 'ps', 'progress', 'What is the progress of engineering, procurement and construction?', 'Berapa progres engineering, procurement, dan konstruksi?', 'phase5 prog1.5 con3 stat1 plan1 eng1 proc1 fab1'],
  ['delay', 'ps', 'schedule', 'How large is our delay?', 'Seberapa besar delay kita?', 'delay5 when3 gas4 stat.5 prog.5 sched1 worst1 proj.5'],
  ['drivers', 'ps', 'impact', 'What is causing the delay?', 'Apa penyebab utama delay kita?', 'why6 delay2 prog.5 proj.5 worst.5'],
  ['behind', 'ps', 'progress', 'Which areas are furthest behind?', 'Area mana yang paling tertinggal?', 'area3.5 worst3 delay2 prog1 sched.5'],
  ['exposure', 'ps', 'model', 'What is late? Show it on the 3D model', 'Apa saja yang terlambat? Tunjukkan di model 3D', 'expo8 late4 delay3 high3 thing2 area1 worst.5'],
  ['critical', 'ps', 'schedule', 'How many activities are critical?', 'Berapa aktivitas yang kritis?', 'crit6 sched1 act1'],
  ['ahead', 'ps', 'schedule', 'What is due in the next 4 weeks?', 'Apa yang jatuh tempo dalam 4 minggu ke depan?', 'next5 act1 plan1 sched1'],
  ['milestones', 'ps', 'schedule', 'What are the next milestones?', 'Apa milestone berikutnya?', 'ms6 next2 when1 delay1 stat1'],
  ['dcma', 'ps', 'schedule', 'How healthy is the schedule?', 'Bagaimana kesehatan jadwalnya?', 'dcma6 sched4 stat1'],
  ['discipline', 'ps', 'progress', 'What is the status by discipline?', 'Bagaimana status per disiplin?', 'disc6 *'],
  ['engineering', 'en', 'engineering', 'What is the status of engineering?', 'Bagaimana status engineering?', 'eng5 *'],
  ['ifc', 'en', 'engineering', 'Which IFC documents hold up fabrication?', 'Dokumen IFC mana yang menahan fabrikasi?', 'ifc6 wait3 eng2 fab2 delay1'],
  ['procurement', 'en', 'procurement', 'What is the status of procurement?', 'Bagaimana status procurement?', 'proc5 *'],
  ['longlead', 'en', 'procurement', 'Which long-lead items are late?', 'Item long-lead mana yang terlambat?', 'lli7 proc2 delay2 *'],
  ['fabrication', 'co', 'yard', 'What is the status of fabrication at the yard?', 'Bagaimana status fabrikasi di yard?', 'fab5 con1 *'],
  ['modules', 'co', 'yard', 'Which modules are furthest behind?', 'Modul mana yang paling tertinggal?', 'mod5 worst2 area.5 fab1 *'],
  ['weight', 'co', 'weight', 'What is the topsides weight against the limit?', 'Berapa berat topsides terhadap batasnya?', 'wgt7 mod1 *'],
  ['marine', 'co', 'marine', 'What is the status of the offshore installation?', 'Bagaimana status instalasi offshore?', 'mar5 con1 *'],
  ['onshore', 'co', 'onshore', 'What is the status of the onshore plant and the LNG train?', 'Bagaimana status fasilitas onshore dan LNG?', 'ons6 con1 *'],
  ['completion', 'co', 'completion', 'What is the status of completion and punch items?', 'Bagaimana status completion dan punch list?', 'comp5 *'],
  ['interfaces', 'co', 'interface', 'Which interfaces are late?', 'Interface mana yang terlambat?', 'itf7 delay1 *'],
  ['manpower', 're', 'manpower', 'Do we have enough manpower?', 'Apakah tenaga kerja kita cukup?', 'man6 *'],
  ['productivity', 're', 'productivity', 'How is our productivity?', 'Bagaimana produktivitas kita?', 'pi6 man1 *'],
  ['hse', 're', 'executive', 'What is our safety performance?', 'Bagaimana kinerja keselamatan kita?', 'hse7 *'],
  ['recovery', 're', 'recovery', 'How is the recovery plan going?', 'Bagaimana jalannya recovery plan?', 'rec6 *'],
  ['cost', 'cc', 'cost', 'What is our cost status?', 'Bagaimana status biaya kita?', 'cost5 expo2 *'],
  ['evm', 'cc', 'evm', 'What are SPI, CPI and the earned value?', 'Berapa SPI, CPI, dan earned value kita?', 'ev6 cost1 *'],
  ['cashflow', 'cc', 'cashflow', 'What is our cash flow for the next months?', 'Bagaimana cash flow beberapa bulan ke depan?', 'cash6 cost1 next1 *'],
  ['variations', 'cc', 'change', 'Which variation orders are pending?', 'Variation order mana yang masih menunggu?', 'vo6 dec1 wait2 cost1 *'],
  ['impact', 'cc', 'impact', 'What is the impact on time and cost?', 'Apa dampaknya terhadap waktu dan biaya?', 'imp6 expo2 cost1.5 delay1.5 when.5 *'],
  ['risk', 'cc', 'risk', 'What are our largest risks?', 'Apa risiko terbesar kita?', 'risk6 expo1 worst1 cost1 *'],
];
/** what can be said to the 3D model: id, English, Indonesian. Each of them does the same as a button there */
export const DO = [
  ['review', 'Start the weekly review', 'Mulai rapat mingguan'],
  ['report', 'Make the weekly report', 'Buat laporan mingguan'],
  ['book', 'Print the detailed delay report', 'Cetak laporan delay detail'],
  ['cause', 'Show the procurement delays on the model', 'Tampilkan delay procurement di model'],
  ['site', 'Show what stands on site today', 'Tampilkan kondisi lapangan hari ini'],
  ['recover', 'Pull {place} forward by two weeks', 'Percepat {place} dua minggu'],
  ['week', 'Show the changes of this week on the model', 'Tampilkan perubahan minggu ini di model'],
  ['note', 'Note: the yard adds a second shift', 'Catat: yard menambah shift kedua'],
  ['agreed', 'Show the decisions of the meeting', 'Tampilkan keputusan rapat'],
  ['clear', 'Clear the recovery simulation', 'Hapus simulasi recovery'],
];
export const TOPIC = { ov: ['Overview', 'Ringkasan'], ps: ['Progress and schedule', 'Progres dan jadwal'], en: ['Engineering and procurement', 'Engineering dan procurement'], co: ['Construction and completion', 'Konstruksi dan completion'], re: ['Resources, safety and recovery', 'Sumber daya, keselamatan, dan recovery'], cc: ['Cost and contract', 'Biaya dan kontrak'] };
export const byId = Object.fromEntries(Q.map((q) => [q[0], q]));

/* words of each subject, English and Indonesian, with the usual slips of speech recognition; * = any ending or beginning, _ = with or without a space */
const WORD = {
  sum: 'summar* *rangkum* *ringkas* overview gambaran recap rekap* *simpul* resume garis_besar secara_umum secara_keseluruhan overall brief* laporan_singkat',
  high: 'highlight* *hailait* *hilait* high_light* *penting* *sorot* *perhati* attention urgent mendesak priorit* concern* red_flag* *masalah* problem* isu issue*',
  prog: '*progres* *progress* progr_es kemajuan realisasi capaian pencapaian persen* percent* perkembangan s_curve kurva_s es_kurva advance*',
  plan: '*rencana* plan planned target baseline',
  stat: 'status* kondisi keadaan posisi bagaimana gimana how situation situasi performa* performance kinerja',
  proj: 'proyek project',
  delay: '*delay* dilay* *lambat* telat mundur slip* late lateness molor behind tertinggal ketinggalan overdue lag',
  gas: 'first_gas gas_pertama rfsu start_up',
  when: 'when kapan finish* selesai* berapa_lama forecast* time waktu tanggal',
  why: 'why kenapa mengapa *sebab* *nyebab* cause* causing driv* pemicu *faktor* reason* akibat*',
  area: 'area* lokasi zona zone* bagian mana where which section* seksi',
  worst: 'worst paling behind tertinggal ketinggalan furthest terburuk terparah most largest terbesar biggest lowest terendah',
  phase: 'phase* fase* tahap* epc e_p_c',
  crit: 'critical* kritis kritikal float jalur_kritis',
  act: 'activit* aktivitas aktifitas kegiatan pekerjaan',
  dcma: 'dcma d_c_m_a health* sehat kesehatan* bei cpli',
  sched: 'schedul* jadwal* skedul*',
  expo: 'expos* ekspos*', late: 'yang_telat yang_terlambat yang_delay* yang_mundur yang_sudah_telat yang_sudah_terlambat yang_sudah_delay* yang_sudah_mundur what_is_late what_s_late what_is_delayed is_late are_late is_delayed are_delayed', thing: 'equipment* equipmen* ekuipmen* ekipmen* peralatan blok blocks building* bangunan gedung',
  next: 'next ke_depan kedepan berikutnya mendatang akan_datang upcoming coming look_ahead lookahead due jatuh_tempo minggu_depan',
  last: 'last_week minggu_lalu this_week minggu_ini seminggu_terakhir pekan_lalu',
  chg: 'chang* berubah *perubahan* beda* perbedaan difference* what_s_new terbaru update*',
  ms: 'milestone* mailstone* mile_stone* milston* tonggak*',
  disc: 'discipline* disiplin*',
  eng: 'engineering enginering engginering enjinering injinering engineer* rekayasa desain design* drawing* gambar dokumen document* mdr',
  ifc: 'ifc i_f_c issued_for_construction',
  wait: 'block* *tahan* *tunggu* wait* hold* *hambat* pending tertunda belum',
  proc: 'procurement procuremen* prokurmen* prokuremen* prokyur* *pengadaan* purchas* po pembelian vendor* supplier* pemasok *material* pengiriman deliver*',
  lli: 'long_lead* longlit* long_lid long_led long_lit long_let lli kompresor compressor* turbin* turbine*',
  con: 'construction* konstruksi* kontruksi* constraction field lapangan site',
  fab: 'fabric* fabrik* *publicat* *publikas* pabrikasi yard* galangan* erection ereksi',
  mod: 'modul* module* lift_in* lifting',
  wgt: 'weight* berat* bobot* tonase tonnage nte *timbang*',
  mar: 'offshore of_shore off_shore marine marin lepas_pantai laut install* instal* mooring* riser* vessel*',
  ons: 'onshore on_shore darat orf lng train_c receiving reactivat* reaktivasi shutdown shut_down tie_in*',
  comp: 'completion* complition* kompletion* komplesi itr* mcc mechanical_comp* commissioning komisioning komisoning serah_terima hand_over* handover* punch* pans_list panch*',
  itf: 'interface* interfes* interfis* antar_muka',
  man: 'man_power* menpower* tenaga_kerja head_count* pekerja personil personel personnel workforce staffing orang people crew',
  pi: 'productiv* produktiv* produktif* pi performance_factor man_hour* jam_kerja jam_orang',
  hse: 'hse k3 safety keselamatan trir kecelakaan incident* insiden* accident* lti',
  rec: '*recover* rekaveri *pulih* catch_up percepatan* akselerasi accelerat* mitigas* mitigat*',
  cost: 'cost* biaya* budget* anggaran afe eac kontingensi contingency uang dana overrun*',
  ev: 'evm earned_value ern_value spi s_p_i es_pi_ai cpi c_p_i si_pi_ai vac tcpi',
  cash: 'cash* kes_flow arus_kas kas pembayaran *bayar* payment* paid invoice* ipc retensi retention tagihan uang_muka',
  vo: 'variation* variasi vo v_o change_order* perubahan_kontrak perubahan_lingkup kerja_tambah tambah_kurang',
  imp: 'impact* dampak* denda* damages ld eot perpanjangan_waktu klaim* claim*',
  risk: 'risk* risiko* resiko* p80 p50 emv',
  dec: 'decision* keputusan* *putusan approv* persetujuan *setujui*',
};
const RX = Object.keys(WORD).map((k) => [k, new RegExp('(?:^| )(?:' + WORD[k].split(' ').map((w) => w.replace(/_/g, ' ?').replace(/\*/g, '[a-z0-9]*')).join('|') + ')(?= |$)')]);
const GEN = 'proj0 prog1 stat1 delay1 late1 worst.5 plan.5 when.5 high.5 next.5 last.5 wait.5'.split(' '), W = {}, TOP = {};
Q.forEach((q) => { const o = (W[q[0]] = {}); q[5].split(' ').forEach((t) => (t === '*' ? GEN : [t]).forEach((s) => { const m = /^([a-z]+)([\d.]+)$/.exec(s); if (o[m[1]] == null) o[m[1]] = +m[2]; })); Object.keys(o).forEach((k) => { TOP[k] = Math.max(TOP[k] || 0, o[k]); }); });

const NUM = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, nol: 0, zero: 0 };
export const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/dua belas/g, '12').replace(/mechanical comp[a-z]*/g, 'mcc').replace(/\b(?:es|s) (?:pi|pe|p) (?:ai|i|e)\b/g, 'spi').replace(/\b(?:si|se|ce|c) (?:pi|pe|p) (?:ai|i|e)\b/g, 'cpi').replace(/\bi (?:ef|f) (?:si|se|c)\b/g, 'ifc').replace(/\b(?:ti|te|t) (?:er|r) (?:ai|i) (?:er|r)\b/g, 'trir');
const digits = (t) => t.replace(/[a-z]+/g, (w) => (w in NUM ? NUM[w] : w));
/* names of places that are said in Indonesian */
const SAME = [[/lambung/g, 'hull'], [/sumur/g, 'wells'], [/jalur pipa|pipa gas|pipa ekspor/g, 'pipeline'], [/rak pipa/g, 'pipe rack'], [/pengeboran|bor /g, 'wells '], [/kamar mesin|ruang mesin/g, 'engine room'], [/akomodasi|hunian|living quarter\b/g, 'living quarters'], [/tangki (kargo|muat)/g, 'cargo tanks'], [/pembangkit( listrik)?/g, 'power generation'], [/utilitas/g, 'utilities'], [/kompresi/g, 'compression'], [/dehidrasi/g, 'dehydration'], [/kondensat/g, 'condensate'], [/separasi|pemisahan/g, 'separation'], [/regenerasi/g, 'regeneration'], [/flowlines?/g, 'flowlines'], [/umbilikal/g, 'umbilicals'], [/subsea|bawah laut/g, 'subsea trees'], [/tambatan/g, 'mooring']];
const DUTCH = [[/perpipaan|pemipaan/g, 'piping'], [/struktur\b/g, 'structural'], [/listrik|elektrikal/g, 'electrical'], [/instrumen(tasi)?\b/g, 'instrumentation'], [/mekanikal/g, 'mechanical'], [/sipil/g, 'civil'], [/proses/g, 'process']];
const STOP = /^(the|and|dan|of|to|area|unit|system|section|project|wide|new|existing|steel|gas|main|train|offshore|onshore|buildings?)$/, words = (t) => norm(t).split(' ').filter((w) => w.length > 2 && !STOP.test(w));

/** contracts, areas and names of a set of dimension tables */
let dict = null;
function names(d) {
  if (dict && dict.d === d) return dict; const L = [], n = {}, own = new Set(words(d.project || '')); const add = (k, t) => { const w = [...new Set(words(String(t || '').replace(/\(.*$/, '')))].filter((x) => !own.has(x)); if (w.length) { L.push({ k, w }); w.forEach((x) => { n[x] = (n[x] || 0) + 1; }); } };
  Object.values(d.area || {}).forEach((a) => { if (!/-A00$/.test(a.area_code)) add(a.area_code, a.area_name); }); (d.facL || []).forEach((f) => { if (f.facility_code !== 'F00') add(f.facility_code, f.facility_name); });
  return (dict = { d, L, n });
}
/* Tag numbers, typed ("K-2101A") or spoken ("K 2101 A", "ka dua satu nol satu a"). '=' whole tag or its end, '~' without the letter of the train, '#' the number alone */
const LETTER = { KA: 'K', KAY: 'K', PE: 'P', PEE: 'P', VE: 'V', FE: 'V', VEE: 'V', TE: 'T', TEE: 'T', BE: 'B', BEE: 'B', CE: 'C', SE: 'C', SI: 'C', DE: 'D' }, HYPHEN = /^(STRIP|DASH|MINUS|GARIS)$/;
let tags = null;
function tagMap(d) {
  if (tags && tags.L === d.tagL) return tags.M; const M = new Map(), put = (k, r) => { const a = M.get(k); if (!a) M.set(k, [r]); else if (!a.includes(r)) a.push(r); };
  d.tagL.forEach((r) => { const s = String(r.tag_no).toUpperCase().split(/[^A-Z0-9]+/), e = s.slice(-2).join(''), n = s[s.length - 1]; for (let i = 0; i < s.length - 1; i++) put('=' + s.slice(i).join(''), r); put('=' + e.replace(/^([A-Z]+)0+/, '$1'), r); put('~' + e.replace(/(\d)[A-Z]$/, '$1'), r); if (/^\d{4,}[A-Z]?$/.test(n)) { put('#' + n, r); put('#' + n.replace(/[A-Z]$/, ''), r); } });
  tags = { L: d.tagL, M }; return M;
}
const said = (raw) => digits(norm(raw)).toUpperCase().split(' ').filter((x) => !HYPHEN.test(x)).map((x, i, a) => (LETTER[x] && (/^\d/.test(a[i + 1] || '') || /\d$/.test(a[i - 1] || '')) ? LETTER[x] : x));
/** the item whose tag number is named: { k, tag } or { many: [tag numbers], item } */
function item(raw, d) {
  if (!d.tagL || !d.tagL.length) return null; const M = tagMap(d), w = said(raw), named = w.some((x) => /^(TAG|NOMOR|NO|NUMBER|ITEM|EQUIPMENT)$/.test(x));
  for (let n = Math.min(w.length, 12); n; n--) for (const s of '=~#') for (let i = 0; i + n <= w.length; i++) {
    const x = w.slice(i, i + n).join(''); if (!/\d/.test(x) || (s === '=' ? x.length < 3 : s === '~' ? x.length < 4 : x.length < 4 || !(named || /[A-Z]$/.test(x)))) continue;
    const h = (M.get(s + x) || []).filter((r) => d.area[r.area_code]); if (h.length) return h.length === 1 ? { k: h[0].area_code, tag: h[0].tag_no } : { many: h.slice(0, 6).map((r) => r.tag_no), item: 1 };
  }
  return null;
}
/** may this sentence hold a tag number? The list of tags is read only then */
export const tagged = (raw) => { const n = digits(norm(raw)); return /\btag\b/.test(n) || /(?:\d ?){3}/.test(n.replace(/\b[a-z]\d\d [a-z]{1,2}\d\d\b/g, '')) || /\b[a-z]{2,3}[- ]?\d\d\b/i.test(raw); };
/** the place that is named: { k } or { many: [codes] } */
function place(raw, t, d) {
  const it = item(raw, d); if (it) return it; const up = String(raw).toUpperCase(), m = up.match(/\b[A-Z]\d{2}-[A-Z]{1,2}\d{2,3}\b/), n = digits(t);
  if (m && d.area[m[0]]) return { k: m[0] }; const f = up.match(/\bF\d0\b/); if (f && d.fac[f[0]] && f[0] !== 'F00') return { k: f[0] };
  const z = (re, mk) => { const q = re.exec(n), c = q && mk(('0' + q[1]).slice(-2)); return c && d.area[c] ? { k: c } : null; }, a = z(/\b(?:modul|modules?|m) ?0?(\d{1,2})\b/, (v) => 'F20-M' + v) || z(/\b(?:zone|zona|z) ?0?(\d)\b/, (v) => 'F10-Z' + v); if (a) return a; const kp = /\bkp ?(\d{1,3})\b/.exec(n), at = kp && Object.keys(d.area).find((c) => c.endsWith('-KP' + kp[1].padStart(3, '0'))); if (at) return { k: at };
  let s = ' ' + t + ' '; SAME.forEach(([r, w]) => { s = s.replace(r, w); }); const D = names(d), have = new Set(s.split(' ')), hit = (w) => have.has(w) || (w.length > 4 && (have.has(w.replace(/s$/, '')) || have.has(w + 's')));
  const R = D.L.map((x) => { const h = x.w.filter(hit), v = (L) => L.reduce((o, w) => o + 1 / D.n[w], 0); return { k: x.k, h: h.length, c: h.length / x.w.length, v: v(h) }; }).filter((x) => x.h && (x.c >= 0.5 || x.v >= 1)).sort((p, q) => q.h - p.h || q.c - p.c || q.v - p.v); if (!R.length) return null;
  const same = R.filter((x) => x.h === R[0].h && x.c === R[0].c), last = / ([abc]) /.exec(s.slice(1)); if (same.length > 1 && last) { const x = same.filter((y) => new RegExp(' ' + last[1] + '$', 'i').test((d.area[y.k] || {}).area_name || '')); if (x.length === 1) return { k: x[0].k }; }
  const whole = same.find((x) => x.k.length === 3); if (whole && same.every((x) => x.k.startsWith(whole.k))) return { k: whole.k };
  return same.length > 1 ? { many: same.slice(0, 5).map((x) => x.k) } : { k: R[0].k };
}
const contract = (t, d) => { const m = /\b(?:k|ka|kei|kay|key|kontrak|contract|paket) ?([0-5])\b/.exec(digits(t)); return m && d.con['K' + m[1]] ? 'K' + m[1] : ''; };
function discipline(t, d) { let s = ' ' + t + ' '; DUTCH.forEach(([r, w]) => { s = s.replace(r, w); }); const x = (d.discL || []).find((q) => words(q.disc_name).some((w) => s.includes(' ' + w + ' ')) && !/^(PMT|SUB|PLN|DRL|COM|MAR|HUL)$/.test(q.disc_code)); return x ? x.disc_code : ''; }

/* ---------------- what to do on the model ---------------- */
const ASK = /^(?:apa|apakah|mana|yang mana|berapa|bagaimana|gimana|kenapa|mengapa|kapan|siapa|what|which|how|why|when|who|is|are|do|does)\b/, SHOW = /\b(?:tunjuk|tampil|perlihat|lihat|buka|show|display|open)[a-z]*\b/;
const FAST = /\b(?:(?:di|mem)?percepat(?:kan|in)?|(?:di|me)?majukan|(?:di)?majuin|(?:di)?tarik maju|(?:di|mem)?persingkat|pull(?:ed|ing)?\b.*\b(?:forward|ahead|earlier)|bring(?:ing)?\b.*\b(?:forward|earlier)|speed(?:ing)? up|accelerat(?:e|ed|ing)|shorten(?:ed)?)\b/, SOON = /\b(?:lebih (?:cepat|awal|dulu)|maju|earlier|sooner|faster)\b/, IF = /\b(?:kalau|kalo|jika|andai(?:kan)?|seandainya|misal(?:kan|nya)?|what if|if|simulasi(?:kan)?|simulat(?:e|ion))\b/;
/** days in a sentence: "dua minggu", "21 hari", "a month"; null without one */
const count = (t) => digits(t.replace(/\bse(?=(?:hari|minggu|pekan|bulan)\b)/g, '1 ').replace(/\b(?:a|an)(?= (?:day|week|month)\b)/g, '1')).replace(/\btwenty\b/g, '20').replace(/\bthirty\b/g, '30').replace(/\bfifteen\b/g, '15').replace(/(\d) puluh(?: (\d)\b)?/g, (m, a, b) => a * 10 + +(b || 0)).replace(/(\d) belas/g, (m, a) => 10 + +a).replace(/\b([23]0) (\d)\b/g, (m, a, b) => +a + +b);
const span = (t) => { const m = /(\d+) (hari|days?|minggu|pekan|weeks?|bulan|months?)\b/.exec(count(t)); return m ? m[1] * (/^(hari|day)/.test(m[2]) ? 1 : /^(bulan|month)/.test(m[2]) ? 30 : 7) : null; };
const MONTH = ['jan(?:uari|uary)?', 'feb(?:ruari|ruary)?', 'mar(?:et|ch)?', 'apr(?:il)?', 'mei|may', 'jun[ie]?', 'jul[iy]?', 'agu(?:stus)?|aug(?:ust)?', 'sep(?:tember)?', 'o[kc]t(?:ober)?', 'nov(?:ember)?', 'de[sc](?:ember)?'], MON = '(' + MONTH.join('|') + ')';
const WHEN = new RegExp('[\\s,.;:-]+(?:(?:paling lambat|paling telat|tenggat(?:nya)?|deadline(?:nya)?|batas(?:nya)?|sebelum|sampai|hingga|target(?:nya)?|selesai|pada|tanggal|tgl|due|by|before|until|on|the|no later than)\\s+)*(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MON + '(?:\\s+(\\d{4}))?|' + MON + '\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?|(besok|tomorrow)|(minggu depan|pekan depan|next week)|(akhir bulan(?: ini)?|end of (?:the |this )?month)|(?:dalam|in)\\s+((?:[a-z]+|\\d+)(?:\\s+[a-z]+)?\\s*(?:hari|minggu|bulan|days?|weeks?|months?)|se(?:minggu|bulan)))[\\s.!]*$', 'i');
const NAME = /[\s,.;:-]+(?:p\.?\s?i\.?\s?c\.?(?:[\s-]?nya)?|penanggung ?jawab(?:[\s-]?nya)?|owner|responsible)[\s:,]+(?:adalah |is )?([^,.;:]{2,60})$/i;
/** a dictated decision: its text, the owner after "PIC", and the date at the end */
export function terms(s, now = new Date()) {
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), in1 = (n) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n)); let t = String(s || '').trim(), due = '', who = '';
  const owner = () => { const m = NAME.exec(t); if (m) { who = m[1].trim().replace(/(^|\s)[a-z]/g, (x) => x.toUpperCase()); t = t.slice(0, m.index); } }, date = () => {
    const m = WHEN.exec(t); if (!m) return; const mo = m[2] || m[4], day = +(m[1] || m[5]);
    if (mo) { const i = MONTH.findIndex((r) => new RegExp('^(?:' + r + ')$', 'i').test(mo)), y = +(m[3] || m[6]) || now.getFullYear(); let d = new Date(y, i, day); if (d.getMonth() !== i) return; if (!m[3] && !m[6] && d.getTime() < now.getTime() - 60 * 864e5) d = new Date(y + 1, i, day); due = iso(d); }
    else if (m[7]) due = in1(1); else if (m[8]) due = in1(7); else if (m[9]) due = iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)); else { const n = span(norm(m[10])); if (n == null) return; due = in1(n); } t = t.slice(0, m.index);
  };
  date(); owner(); if (!due) date(); t = t.replace(/[\s,;:-]+$/, ''); return { t: t && t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.'), who, due };
}
/* the phase of the work that is named, words for being late, and the ways to ask for the site as it is */
const PHASE = { e: /\b(?:engineering|eng?gin[a-z]*|[ei]njinering|desain|design|rekayasa)\b/, p: /\b(?:procure?men[a-z]*|prok[uy]r[a-z]*|pengadaan)\b/, c: /\b(?:constr?[au]ction|konstruksi|kontruksi)\b/, i: /\b(?:installation|instalasi|pemasangan)\b/, k: /\b(?:commissioning|komis+ion[a-z]*)\b/ }, LATE = /\b(?:[a-z]*delay[a-z]*|dilay[a-z]*|[a-z]*lambat[a-z]*|telat|mundur|late|behind|(?:ter|ke|di)tahan|held)\b/;
const REAL = /\b(?:kondisi (?:(?:aktual|nyata|terkini|terakhir|real) )?(?:di )?(?:lapangan|site)|kondisi (?:aktual|nyata|real)|(?:model|situasi) (?:di )?(?:lapangan|site|aktual)|(?:actual )?site (?:model|condition|as it is|today|now)|(?:condition|status) on site|as built|yang (?:sudah |telah )?(?:terpasang|terbangun|berdiri)|what (?:stands|is (?:standing|built|installed|on site)))\b/;
const STANDS = /^(?:(?:apa|mana)(?: saja| aja)?|(?:area|modul|blok) (?:apa|mana)(?: saja| aja)?) yang (?:sudah|telah) (?:terpasang|terbangun|berdiri)\b|^what (?:stands|is (?:standing|built|installed)) (?:on (?:the )?site|in the field|today|now)\b/;
function order(raw, t, d) {
  const N = /^\W*(?:(?:tolong|please|coba|oke?|okay|hai|hey)\W+)*(?:catat(?:kan|in)?|tulis(?:kan|in)?|note(?:\s+down)?|write\s+down|record)\b\W*(?:(?:keputusan(?:nya)?|the|decisions?|that|bahwa|ini|this|a|baru|new)\b\W*)*([\s\S]*)$/i.exec(raw), has = (r) => r.test(t), ask = ASK.test(t);
  if (N) { const p = N[1] && place(N[1], norm(N[1]), d); return Object.assign({ do: 'note', p: p && !p.many ? p : null }, terms(N[1])); }
  if (has(/^(?:lanjut(?:kan)?|teruskan|langkah berikutnya|berikutnya|next(?: step)?|go on|continue)$/)) return { do: 'next' }; if (has(/^(?:kembali|sebelumnya|langkah sebelumnya|back|go back|previous(?: step)?)$/)) return { do: 'back' };
  if (has(/\b(?:hapus|reset|batal(?:kan)?|kembalikan|bersihkan|clear|undo|remove|delete)\b.*\b(?:simulasi(?:nya)?|simulation|recovery)\b/)) return { do: 'clear' };
  const ph = Object.keys(PHASE).find((k) => PHASE[k].test(t)) || '', at = (o) => { const p = place(raw, t, d); return Object.assign(o, { p, many: p && p.many }); };
  if (!ask && has(/\b(?:buat|bikin|cetak|siapkan|unduh|download|print|make|create|generate|prepare|export|ekspor|simpan|save|give me|kasih)[a-z]*\b.*\b(?:laporan(?:nya)?|report|pdf|lembar(?:an)?|sheets?)\b/) && !has(/\b(?:singkat|bulanan|monthly|short|excel)\b/)) {
    if (has(/\b(?:mingguan|weekly|rapat|meeting|satu halaman|one page)\b/)) return { do: 'report' }; const o = at({ do: 'book', ph }); return o.p || ph || has(LATE) || has(/\b(?:detail[a-z]*|rinci[a-z]*|lengkap|full|complete|per (?:area|block|blok|modul|module|fase|phase)|each|every|setiap|tiap|lembar(?:an)?|sheets?)\b/) ? o : { do: 'report' };
  }
  if (has(/\b(?:model desain|desain model|design model)\b/) && (has(SHOW) || has(/\b(?:kembali|balik|back|switch|ganti)[a-z]*\b/))) return { do: 'site', off: true }; if ((!ask && has(SHOW) && has(REAL)) || has(STANDS)) return at({ do: 'site' });
  if (!ask && has(SHOW) && ((ph && has(LATE)) || (has(/\b(?:penyebab(?:nya)?|sebab(?:nya)?|causes?)\b/) && has(/\b(?:model|3d|3 d)\b/))) || ph && has(LATE) && has(/^(?:area|blok|block|modul|module|bagian|which|yang)\b.*\b(?:mana|which|areas?|modules?|blocks?)\b.*\b(?:karena|gara gara|akibat|because of|due to|held by|(?:ter|ke|di)tahan)\b/)) return at({ do: 'cause', ph });
  const n = span(t), fast = has(FAST); if (fast || (SOON.test(t) && IF.test(t))) { const p = place(raw, t.replace(/\b(?:forward|ahead)\b/g, ' '), d) || place(raw, t, d); if (fast || p || n) return { do: 'recover', p, days: n, many: p && p.many }; }
  const dec = /\b(?:keputusan(?:nya)?|decisions?)\b/, meet = /\b(?:rapat(?:nya)?|meeting|review)\b/; if (has(dec) && !has(/\b(?:pending|menunggu|tertunda|waiting|vo|claims?|klaim)\b/) && (has(meet) || (!ask && has(SHOW)))) return { do: 'agreed' };
  if (has(/\b(?:weekly review|weekly meeting|rapat mingguan|review mingguan|rapat progres)\b/) && !ask || has(/\b(?:mulai|jalankan|buka|pimpin|start|begin|run|open|lead)[a-z]*\b.*\b(?:rapat(?:nya)?|meeting|review)\b/)) return { do: 'review' };
  if (!ask && has(SHOW) && has(/\b(?:berubah|perubahan(?:nya)?|changes?|changed)\b/) && !has(/\b(?:orders?|kontrak|lingkup|variation)\b/)) return { do: 'week', n: n == null ? (has(/\b(?:month|sebulan|bulan (?:lalu|ini|terakhir))\b/) ? 4 : has(/\b(?:quarter|kuartal|triwulan)\b/) ? 12 : 1) : n <= 10 ? 1 : n <= 45 ? 4 : 12 };
  return null;
}

/** all readings of a sentence; pages = [[route, name]]. Result: { do, p, days … } something to do on the model, { id, k, p, disc } a question, { go } a page, { many } places to choose from, { near } the closest questions */
export function find(texts, d, pages) {
  let best = null; for (const raw of [].concat(texts)) { const r = one(raw, d, pages); if (r && (!best || r.v > best.v)) best = r; } return best || { near: ['summary', 'highlight', 'progress'], v: 0 };
}
function one(raw, d, pages) {
  const t = norm(raw); if (!t) return null; const c = order(raw, t, d); if (c) return Object.assign(c, { v: 30 }); let k = contract(t, d); const all = RX.filter((r) => r[1].test(t)).map((r) => r[0]), on = all.includes('vo') ? all.filter((c) => c !== 'chg') : all, has = (c) => on.includes(c), go = /^(?:tolong |please |coba )?(?:buka(?:kan)?|open|go to|pindah ke|pergi ke|masuk ke)\b/.test(t);
  const V = Q.map((q) => { const o = W[q[0]]; let v = 0; on.forEach((c) => { v += o[c] != null ? o[c] : -0.4 * TOP[c]; }); return { id: q[0], v }; }), up = (id, n) => { V.find((x) => x.id === id).v += n; };
  if (['eng', 'proc', 'fab', 'con', 'mar', 'comp'].filter(has).length > 1 && !has('ifc') && !has('wait')) up('phases', 7); if (['prog', 'delay', 'stat', 'high'].filter(has).length > 2) up('summary', 3); if (/\b(?:show|tunjuk|tampil|zoom)/.test(t) && has('delay')) up('exposure', 2);
  V.sort((a, b) => b.v - a.v); const a = V[0], b = V[1];
  if (go) { const L = pages.map(([r, n]) => ({ r, h: words(n).filter((w) => (' ' + t + ' ').includes(' ' + w + ' ')).length })).sort((x, y) => y.h - x.h)[0]; if (/\b(3d|3 d|tiga d|model)\b/.test(t)) return { go: 'model', v: 20 }; if (L && L.h) return { go: L.r, v: 20 }; if (a.v >= 4) return { go: byId[a.id][2], v: 20 }; }
  const p = place(raw, t, d), it = p && (p.tag || p.item), sure = p && (it || /^F\d\d-/.test(p.k || '')), dc = !p && discipline(t, d), strong = ['eng', 'proc', 'fab', 'wgt', 'comp', 'man', 'pi', 'cost', 'ev', 'cash', 'vo', 'imp', 'risk', 'hse', 'rec', 'itf', 'lli', 'ifc', 'dec', 'chg', 'mar', 'ons', 'mod'].filter(has).length;
  if (it) k = ''; if (p && (sure || p.many ? !has('lli') || it : !strong || (/^F(10|20|30|40|50|60|70)$/.test(p.k) && !has('mod') && a.v < 6))) return { id: 'place', p, many: p.many, k, v: it ? 10 : 9 };
  if (dc && (a.v < 6 || a.id === 'discipline')) return { id: 'discipline', disc: dc, k, v: 8 };
  if (k && a.v < 3 || on.length && on.every((c) => c === 'stat' || c === 'proj')) return { id: 'summary', k, v: 5 };
  if (a.v >= 3 && a.v - b.v >= 0.5) return { id: a.id, k, v: a.v }; return a.v > 0 ? { near: V.slice(0, 3).map((x) => x.id), k, v: a.v / 3 } : null;
}
/** questions for the list while somebody types */
export const filter = (t, lang) => { const w = norm(t).split(' ').filter(Boolean); if (!w.length) return []; return DO.map((q) => ['do:' + q[0], '', '', q[1], q[2]]).concat(Q).map((q) => { const s = ' ' + norm(q[3] + ' ' + q[4]), h = w.filter((x) => s.includes(' ' + x)).length; return { q, h, l: norm(q[lang === 'id' ? 4 : 3]).startsWith(w[0]) }; }).filter((x) => x.h && x.h >= w.length / 2).sort((a, b) => b.h - a.h || b.l - a.l).slice(0, 7).map((x) => x.q[0]); };
