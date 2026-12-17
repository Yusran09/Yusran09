# P8 Recovery plan – Catatan Screening

**File rilis:** `ADH_PMIS_Hub_P8.html` (949,1 KB, core 1.6)
**Input:** hub P8 hasil chat + panduan step-by-step P8 + paket `P8_Recovery.zip`
**Perbaikan:** 110 edit P7 (dipasang ulang) + 75 edit P8 di `tools/p8_fix.py`. Setiap edit harus menemukan teksnya sebanyak yang diharapkan; kalau tidak, build berhenti.

Hal yang tetap sama:
- Baris `API_URL` dan blok settings identik byte-per-byte dengan input.
- Library `recovery_calc` 1.0.0 identik byte-per-byte dengan `lib/recovery_calc.js` di paket; 66 unit test lulus pada salinan dari hub.
- Angka engine (gap analysis, lever, CPM, biaya, delay damages) tidak disentuh.

Kode sumber yang bisa dibaca ada di `src/`:
- commit `4f4f4f2` berisi kode asli dari chat;
- commit berikutnya berisi hasil screening;
- `git diff 4f4f4f2 -- pmis-hub-p8/src` menampilkan setiap perubahan.

## 1. Temuan utama: P8 dibangun di atas P7 versi chat

Semua blok P7 di hub P8 sama dengan P7 **asli dari chat**, bukan P7 hasil screening kita. Jadi 110 perbaikan P7 hilang.
Perbaikan: `p8_p7fix.py` menyisihkan tiga blok P8, menjalankan `p7_fix.py`, lalu mengembalikan blok P8 tanpa perubahan. Hasilnya: semua blok P7 sama dengan P7 yang sudah dirilis.

## 2. Perbaikan gaya dan isi (halaman Recovery plan)

| Area | Sebelum | Sesudah |
|---|---|---|
| Token CSS | `--radius-md`, `--radius-lg`, `--fs-sm`, `--shadow-3` (tidak ada di kit), radius 8px, font 12px | Token kit: `--r-ctl`, `--fs-13`, `--fs-12`; input norm memakai tampilan kontrol kit (tinggi, hover, focus ring) |
| Dialog surat | Dialog buatan sendiri | Modal kit (`ADH.modal`): judul, tombol tutup, scrim blur, focus trap, Escape |
| Label fase | "Indicative norm (P1)", "Reset to P1", "norms indicative (P1)" | "Indicative norm(s)", "Reset norms", "norms indicative" |
| ID aturan di UI | CR-03…CR-13, CF-05…CF-12, A-RCV-07, MOD-17 di label, subjudul, legenda, kolom | Kata biasa (mis. "PI used", "Crews required", kolom "Achievement"). Kode R-REC-02/03/06/07 tetap, karena itu kode aturan aplikasi |
| Kata demo | Banner "DUMMY DATA – FOR DEMONSTRATION ONLY" di laporan, sheet Excel, komentar | Dihapus (header komentar library tetap sama dengan paket) |
| Kode mentah | CONTRACTOR, INDICATIVE, TRUE/FALSE, YES/NO, "Norm EDITED", "status DRAFT", LT-NTC/LT-ROP | "Contractor (8.7)", "Indicative", "Yes/No", "Norm edited", "Notice to Correct" / "Rate of Progress" |
| Chip kelayakan | Chip mono bergaris "Congestion (CR-08)" | Chip RAG kit "Congestion" (sama dengan chip "Feasible") |
| Tabel gap di laporan | Desimal campur (20 / 8.00, 3.00), tanggal ISO | Desimal per kolom, tanggal format hub (01 Jun 27) |
| Ponsel | Kartu Norm calculator melebar 60 px | Grid `minmax(0,1fr)`, tanpa overflow |
| Data tidak ada | Pack laporan di Reports error "Cannot read properties of undefined" | Panel "Data not available – <tabel>" |
| Loader | Error VALIDATION (kolom/tabel tak dikenal) menggagalkan seluruh model | Sama dengan fix P7: tabel ditandai tidak ada, atau dibaca ulang tanpa `select` |

## 3. Label yang berubah dari panduan step-by-step

- Tombol "Reset to P1" → **Reset norms**
- Chip / tag "Indicative norm (P1)" → **Indicative norm** / **Indicative norms**
- Kolom tracking "CR-13" → **Achievement**
- Chip "Congestion (CR-08)" → **Congestion**; "POB (CR-12)" → **POB limit**
- Dialog surat: judul "Letter draft – Notice to Correct (Sub-Clause 15.1)"; tombol Close / Copy / Create draft in Correspondence

## 4. Verifikasi

- Sintaks: semua blok script lolos `node --check`.
- Gate P7 (8) dan gate P8 (12): semua PASS.
- Render dengan data uji sintetis (mock Web App): `#/recovery`, `#/recovery/E03E06`, front terpilih, `#/recovery/report/ALL`, Reports › Recovery Plan Report; mode terang, gelap, ponsel 390 px: tanpa error konsol, tanpa overflow, tanpa kata terlarang.
- Uji aksi: Save plan (Write API) dan Create letter draft (modal, kirim, tutup) berjalan.
- Backend tanpa tabel P8 (mock ketat): halaman dan laporan menampilkan panel "Data not available".
- Regresi halaman P6/P7: hasil sama dengan P7 yang sudah dirilis.

Catatan: angka golden paket berasal dari data proyek asli, jadi tidak bisa direproduksi dengan data uji sintetis. Karena kode engine tidak diubah, angka di data asli tetap sama.
