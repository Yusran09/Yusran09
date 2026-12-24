/* The dictated decision: what was agreed, who does it, until when. The sentence is what the browser wrote down.
   usage: node tools/d3_terms.mjs */
import { terms } from '../src/talk/match.js';
const now = new Date(2026, 11, 24), T = [
  ['yard menambah shift kedua di modul 4 PIC Budi tenggat 10 januari', 'Yard menambah shift kedua di modul 4.', 'Budi', '2027-01-10'],
  ['yard menambah shift kedua di modul 4 tenggat 10 januari 2027 pic nya budi santoso', 'Yard menambah shift kedua di modul 4.', 'Budi Santoso', '2027-01-10'],
  ['the yard adds a second shift, owner John Smith, by 15 January 2027', 'The yard adds a second shift.', 'John Smith', '2027-01-15'],
  ['the riser vendor sends the inspection report by next week', 'The riser vendor sends the inspection report.', '', '2026-12-31'],
  ['the riser vendor sends the inspection report by January 5th', 'The riser vendor sends the inspection report.', '', '2027-01-05'],
  ['vendor kirim spares lewat udara paling lambat minggu depan', 'Vendor kirim spares lewat udara.', '', '2026-12-31'],
  ['revisi jadwal commissioning dikirim dalam dua minggu', 'Revisi jadwal commissioning dikirim.', '', '2027-01-07'],
  ['tutup semua ITR area M07 akhir bulan ini', 'Tutup semua ITR area M07.', '', '2026-12-31'],
  ['tambah crane kedua, penanggung jawab: pak andi', 'Tambah crane kedua.', 'Pak Andi', ''],
  ['naikkan crew piping jadi 120 orang', 'Naikkan crew piping jadi 120 orang.', '', ''],
  ['kirim laporan besok', 'Kirim laporan.', '', '2026-12-25'],
  ['target progres 95 persen', 'Target progres 95 persen.', '', ''],
  ['tenggat 31 februari untuk tes', 'Tenggat 31 februari untuk tes.', '', ''],
  ['order dikirim 20 desember', 'Order dikirim.', '', '2026-12-20'],
  ['order dikirim 5 maret', 'Order dikirim.', '', '2027-03-05'],
  ['', '', '', ''],
];
let bad = 0;
for (const [s, t, who, due] of T) { const r = terms(s, now); if (r.t !== t || r.who !== who || r.due !== due) { bad++; console.log('FAIL', s, r); } }
console.log(bad ? 'FAILED ' + bad + ' of ' + T.length : 'passed: ' + T.length + ' sentences'); process.exit(bad ? 1 : 0);
