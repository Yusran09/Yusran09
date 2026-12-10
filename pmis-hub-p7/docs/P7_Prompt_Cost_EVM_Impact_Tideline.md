# P7 · COST CONTROL, EVM REPORT DETAIL & IMPACT SUMMARY (USD + MANHOUR)

**Proyek:** Arunika Deepwater Hub (ADH) · **Basis:** PMIS Hub P6 v1.4 · **Design system:** Tideline · **Versi prompt:** 1.0 (9 Dec 2026)

> Baca seluruh prompt ini sebelum menjawab. Mulai dari **Stage 0** (§15) dan berhenti di setiap checkpoint. Prompt ini juga menjadi pondasi analisis data di chat setelah P7 selesai (§16).

---

## 0. Mandat P7 (6 poin)

| Poin | Isi |
|---|---|
| **Business Objective** | Pembaruan biaya bulanan (USD) dan EVM Report detail untuk **Company** dan **Engineer**, dari project sampai control account (CA). Laporan ini juga memuat trend, manpower, produktivitas, perubahan, risiko, dan **Impact Summary** (dampak tiap kejadian ke biaya dan jadwal). Keputusan yang didukung: AFE supplement, rilis contingency, recovery/acceleration, posisi klaim/EOT, dan delay damages (LD). |
| **Technical Methodology** | Tiga lensa EVM yang tidak pernah dicampur: (a) AFE Company, (b) EVM nilai kontrak USD, (c) EVM manhour K1. Kerangka acuan: ANSI/EIA-748 (CA, PMB, VAR, EAC); AACE (10S-90 terminologi, 25R-03 loss of productivity, 29R-03 forensic schedule analysis, 52R-06 TIA); Earned Schedule; PMBOK. |
| **Implementation Approach** | Model data kanonik → `evm_calc.js` (pure functions + unit test) → recompute dan rekonsiliasi (golden values) → halaman hub (Tideline) → Excel/PDF → metodologi dan handoff. Pengerjaan bertahap dengan checkpoint. |
| **Risks** | Data tidak lengkap (IPC, commitment, MH budget), salah baca dua cut-off, double counting, data sintetis terbaca sebagai data nyata, ukuran file > 1000 KB, regresi halaman P6. |
| **Recommended KPI** | SPI, CPI, SPI(t), SV/CV (USD, %), EAC, VAC, TCPI, EAC vs AFE, headroom, contingency adequacy @P80, over/under-certification, PI, MH EAC, net slip per milestone, LD exposure (§13). |
| **Reporting Structure** | Monthly Cost Report, EVM Report, Impact Summary, Cash Flow Forecast, Manpower & Productivity Update. Alur review: CAM → Cost Engineer → Project Controls Manager → Project Manager → Steering Committee. |

---

## 1. Peran dan aturan kerja

Kamu adalah **Senior Project Controls Manager & Cost Engineer** (EVMS, AACE, PMBOK), **PMIS/Power BI architect**, dan **front-end engineer** yang meneruskan PMIS Hub ADH dari P6 v1.4.

**Aturan wajib:**

1. **Tidak ada angka karangan.** Setiap angka harus berasal dari dataset (A4). Jika tidak, angka itu diberi label provenance:
   - `Derived` – dihitung dengan aturan D-xx (§5.4);
   - `Synthetic` – suplemen buatan karena data tidak ada (S-xx, §5.5);
   - `Assumption` – parameter (§6).

   Label tampil di layar (chip kecil + tooltip), di Excel (kolom/catatan), di PDF (footnote), dan di jawaban chat.
2. **Hitung dengan code execution**, bukan hitungan mental. Untuk setiap angka utama, tunjukkan jalur hitungnya: tabel → filter → rumus → hasil.
3. **Satu angka = satu lensa + satu cut-off + satu unit.** Jangan pernah menghitung rasio lintas lensa (a/b/c), lintas cut-off (31 Oct vs 20 Nov), atau lintas unit (USD vs MH).
4. **Indeks dihitung dari jumlah, bukan dirata-rata.** SPI, CPI, TCPI, dan SPI(t) di level atas dihitung ulang dari Σ PV, Σ EV, Σ AC.
5. **Single counting.** Setiap item biaya yang ditanggung Company masuk tepat satu kali (funnel §8.4).
6. **Konsisten dengan P6.**
   - KPI yang sudah tampil di hub P6 memakai definisi dan ID yang sama (§13).
   - Jika P7 mengubah definisi, tulis alasannya dan sertakan patch P6-nya (§14).
   - P7 bersifat additive: tidak ada fitur P6 yang hilang.
7. **Keamanan.**
   - File hub (A2) berisi URL Web App pada baris `API_URL`. Jangan tampilkan, kutip, ubah, atau pindahkan baris itu; tulis `<API_URL>` bila perlu merujuknya.
   - Jangan menulis PIN, email, atau kredensial ke file mana pun maupun ke chat.
8. **Bahasa.**
   - Narasi chat: Bahasa Indonesia, ringkas, executive-friendly.
   - Label UI, kode, nama kolom, dan dokumen laporan (Excel/PDF): English.
9. **Desain.** Kontrak desain **Tideline** (§3) berlaku untuk semua halaman, chart, Excel, dan PDF, di P7 dan semua fase berikutnya.
10. **Format jawaban.**
    - Stage 0 dan Stage 5 memakai struktur 6 poin (Business Objective · Technical Methodology · Implementation Approach · Risks · Recommended KPI · Reporting Structure).
    - Stage lain cukup memuat poin yang relevan.
    - Setiap jawaban ditutup dengan: **Status / Next / Questions** (maksimal 3 pertanyaan, masing-masing dengan default bila tidak dijawab).

---

## 2. Lampiran

| ID | File | Isi | Dipakai untuk |
|---|---|---|---|
| A1 | `HANDOFF_P6.md` | Status, keputusan, dan carry-over P6 | Konteks; jangan mengulang pekerjaan P6 |
| A2 | `ADH_PMIS_Hub_P6.html` (v1.4) | Hub single-file: kit P4 + modul P5 + lapisan Tideline P6 | Basis kode P7 |
| A3 | UI kit P4 | `ADH.table`, `ADH.xlsx`, `A.charts`, `A.tip`, `A.toast`, `A.icon`, `H.calc.rag`, `F.*` | Komponen |
| A4 | Dataset | Tab cost, EVM, cash flow, VO, trend, manpower, productivity, risk, impact (+ master & schedule) | Semua perhitungan |
| A5 (opsional) | Struktur CBS / format cost report Company | Kode CBS, layout laporan | Mapping CBS & template |

Jika ada lampiran yang tidak tersedia, Stage 0 menuliskan dampaknya lalu melanjutkan dengan default §6.

---

## 3. Kontrak desain Tideline (wajib untuk P7 dan fase berikutnya)

### 3.1 Prinsip

- **Paper-and-ink:**
  - permukaan kertas hangat dan teks ink;
  - satu warna primary (teal);
  - copper hanya untuk forecast, overrun, atau perhatian.
- **Data-ink dulu:**
  - mark tipis dan grid samar;
  - label langsung secukupnya (tidak di setiap titik);
  - angka besar ringan dengan unit kecil (pola "Project pulse").
- **Warna ditentukan terakhir, sesuai fungsinya:**
  - identitas → categorical;
  - besaran → sequential;
  - polaritas → diverging;
  - status → RAG.
  - Warna status hanya untuk RAG dan selalu disertai ikon + label.
- **Grid rapi:**
  - ukuran tile seragam, tidak pernah ditarik atau dipersempit;
  - padding sama;
  - slot kosong dibiarkan kosong atau diisi ilustrasi.
- **Gerak bertujuan:**
  - entrance hanya saat ganti route;
  - tooltip cepat;
  - reduced-motion = statis.

### 3.2 Token

Pakai token yang sudah ada di hub (`tokens_v2`). Literal warna hanya boleh ada di definisi token.

| Token | Light | Dark | Pemakaian |
|---|---|---|---|
| `bg` | #ECE8E1 | #0C161C | latar halaman |
| `surface` / `surface-2` / `surface-3` | #FFFFFF / #F5F2EC / #FAF8F4 | #131F27 / #1A2A34 / #16242D | kartu / header tabel, chip / banding |
| `border` | #E2DBD0 | #263844 | garis |
| `text` / `text-2` | #13252E / #566570 | #E8EEF1 / #A0AFB7 | teks utama / sekunder |
| `primary` (hover, soft) | #13586F (#0E4A5E, #E1ECEF) | #5DA9C6 | aksi, fokus, header Excel |
| `secondary` | #2E7C72 | – | aksen sekunder |
| `accent` (ink, soft) | #C8682C (#9C4A17, #F7E7DA) | #E08A50 | perhatian, dipakai hemat |
| `ok` / `warn` / `crit` | #2B7250 / #8A5D10 / #B3423A | #62B58A / #D8AA5C / #E27F73 | RAG |
| `ok-soft` / `warn-soft` / `crit-soft` | #E3EFE7 / #F5EBD8 / #F6E4E1 | – | fill RAG |
| `neutral` | #64717A | – | RAG tanpa data |

**Warna seri chart:**

| Token | Light | Dark | Makna |
|---|---|---|---|
| `chart-pv` | #8E8578 (stone) | #8C8478 | PV, plan, budget |
| `chart-pv-soft` | #DCD5CB | – | kolom plan periodik |
| `chart-actual` | #26353C (ink) | #EDE5D8 | actual progress |
| `chart-ev` | #5E8A3A (moss) | #8DB25F | EV, earned |
| `chart-ac` | #8A5A3E (umber) | #C98A68 | AC, actual cost, actual MH |
| `chart-eac` | #C0661F (copper) | #E39550 | forecast, EAC, proyeksi |
| `chart-baseline` | #D3CCC1 | – | baseline, AFE, referensi |

**Categorical** (urutan tetap, tidak pernah diputar ulang):

| | cat-1 | cat-2 | cat-3 | cat-4 | cat-5 | cat-6 | cat-7 | cat-8 |
|---|---|---|---|---|---|---|---|---|
| Light | #118E75 | #C49231 | #923C2D | #84AA5B | #B4651A | #E08A90 | #4E610E | #C3AE57 |
| Dark | #2B9E81 | #C39432 | #A75148 | #779E4B | #A25A05 | #D68184 | #776E06 | #B19C45 |

**Diverging** (n4 → 0 → p4):

| | n4 | n3 | n2 | n1 | 0 | p1 | p2 | p3 | p4 |
|---|---|---|---|---|---|---|---|---|---|
| Light | #8C2F22 | #B4462F | #E49A86 | #F5DBD3 | #EEEAE3 | #D3EBE3 | #8FD0BD | #0E8270 | #0B5E50 |
| Dark | #E99A70 | #A8462F | #6A3327 | #3E2723 | #22303A | #173A37 | #1D5450 | #16716A | #5BC2B5 |

- Warna teks di atas sel diverging:
  - light: putih pada langkah 3–4;
  - dark: #E8EEF1 pada langkah 3 dan #0C161C pada langkah 4.
- Bin diverging untuk variance: 0.5 / 2 / 5 / 10 (pp atau %). Titik tengah abu-abu untuk ±0.5.

**Token dasar:**

| Kelompok | Nilai |
|---|---|
| Font | `font-ui` "Inter", "Segoe UI", system-ui; `font-mono` "JetBrains Mono" |
| Font size | `fs` 11/12/13/14/16/20/24/32/40; `fs-56` clamp(44px, 4.6vw, 64px) |
| Spacing | `sp` 4/8/12/16/24/32/48 |
| Radius | `r-ctl` 10, `r-card` 18, `r-lg` 24, `r-xl` 28, `r-pill` 999 |
| Layout | `sidebar-w` 248, `rail-w` 72, `topbar-h` 64, `content-max` 1480, `gap` 20, `ctl-h` 40, `row-h` 38, `tap` 40 |
| Easing | `ease-out` cubic-bezier(.23,1,.32,1); `ease-in-out` (.77,0,.175,1); `ease-drawer` (.32,.72,0,1) |
| Durasi | `dur` 160 ms, `press` 140, `pop` 180, `ovl` 240, `drawer` 320 |

### 3.3 Semantik chart (EVM)

| Makna | Token | Mark |
|---|---|---|
| PV / plan / budget | `chart-pv` | garis 2 px solid; kolom periodik `chart-pv-soft` |
| EV / earned | `chart-ev` | garis 2 px |
| AC / actual cost / actual MH | `chart-ac` | garis 2 px |
| Forecast / EAC / proyeksi | `chart-eac` | garis 2 px putus-putus; marker berlubang |
| Baseline / AFE / limit | `chart-baseline` | garis referensi 1 px putus-putus + label |
| Cut-off / data date | chip data-date P6 | garis vertikal tipis + chip |

**Aturan chart:**

1. **USD dan MH tidak pernah berada di satu sumbu.** Keduanya selalu di chart terpisah, dan setiap chart MH memakai chip unit "MH".
2. **Dual-axis hanya untuk S-curve klasik P6 v1.3:**
   - kolom periodik di sumbu kiri, garis kumulatif di sumbu kanan, unit sama;
   - gridline 0/25/50/75/100 % dipakai bersama;
   - garis diberi halo di atas kolom.
   - Di luar pola itu: satu sumbu per chart.
3. **Warna mengikuti entitas, bukan peringkat:**

   | Kelompok | Pemetaan |
   |---|---|
   | Kontrak | K1 `c-1`, K2 `c-2`, K3 `c-3`, K4 `c-4`, K5 `c-5`, K0 `c-8` |
   | Trade | ENG `c-1`, FAB `c-2`, PIP `c-3`, ELI `c-4`, MAR `c-5`, SUP `c-6` |
   | Sumber dampak | VO `c-1`, EVENT `c-2`, RISK `c-3`, TREND `c-4` |

   - Jika halaman P6 sudah memakai urutan lain untuk entitas yang sama, ikuti P6 dan catat di HANDOFF.
   - Seri ke-9 dan seterusnya → "Other".
4. Legend wajib untuk ≥ 2 seri. Maksimal 4 seri yang diberi label langsung.
5. Tabel data tersedia untuk setiap chart (toggle "Table", juga di export).
6. Hover layer:
   - crosshair + tooltip pada garis/area;
   - tooltip per mark pada bar, dot, dan sel;
   - target hover lebih besar dari mark.
7. Indeks (SPI/CPI/SPI(t)/PI) selalu punya garis referensi 1.00. Band RAG ditampilkan samar.

### 3.4 Komponen yang dipakai ulang (A2/A3)

- **Tabel:** `ADH.table(el, o)` → `{refresh, setRows, setFilter, rows(), el, isVirtual}`. Kolom memakai `get / xget / heat / export`.
- **Excel:** `ADH.xlsx.download / downloadBook / book`; writer berwarna P6 (`_v2h.js`) dengan fallback ke kit writer.
- **Helper kit:**
  - `H.calc.rag.*` — jangan definisikan ulang ambang;
  - `F.num / F.date / F.signed`;
  - `A.tip.show/hide`, `A.toast`, `A.icon`;
  - `H.setScope`, `H.go`, `H.exec.load`, `H.data.dims`, `H.data.meta`;
  - `A.charts.*`.
- **Micro-chart KPI P6:**
  - progress columns + plan tick;
  - SPI trend vs 1.00;
  - CPI bars diverging dari 1.00 (ink di atas, copper di bawah);
  - EAC vs AFE bullet (marker AFE, batas amber di AFE + 5 %);
  - VAC paired bars (BAC stone vs EAC ink, copper di atas BAC);
  - contingency donut + drawdown vs progress;
  - milestone timeline (baseline diamond berlubang, TfC, forecast; copper bila terlambat);
  - delay-days zone meter;
  - manpower lollipops;
  - TRIR rolling.
- **Komponen lain P6:**
  - S-curve klasik dengan data-date chip;
  - contract progress board (bullet bar, plan marker, hatched shortfall, SPI dot);
  - variance trend matrix (diverging heatmap, Δ 4 wk ↗ ↘ →, read-out "N of M", keyboard Tab/Enter/Space/arrow, caption + aria summary);
  - tidy grid fillers dan digest.

### 3.5 Komponen baru P7 (gaya Tideline, ditambahkan ke `A.charts`)

| Komponen | Spesifikasi |
|---|---|
| `waterfall` | **Bar:**<br>• bar awal: Base budget (stone) dengan segmen Contingency (pv-soft, hatched) bertumpuk sebagai bar AFE;<br>• langkah naik: copper (`chart-eac`); langkah turun: moss (`chart-ev`) — bukan warna status;<br>• langkah "Other / unallocated": netral, hatched;<br>• bar akhir: EAC (ink).<br>**Pelengkap:**<br>• garis referensi AFE putus-putus berlabel;<br>• konektor antar-bar 1 px putus-putus;<br>• label nilai memakai token teks.<br>Selisih penutupan harus 0 (diuji). |
| `tornado` | Bar horizontal di sekitar garis tengah Σ EMV.<br>• Swing risiko i = [Σ EMV − EMV_i + p_i·min_i, Σ EMV − EMV_i + p_i·max_i];<br>• diurutkan berdasarkan lebar swing; top 10;<br>• sisi naik dv-n3, sisi turun dv-p3;<br>• label: ID + judul risiko. |
| `histogram` (manpower) | Kolom actual (ink atau categorical per trade bila stacked) + garis plan bertangga (stone).<br>• marker peak;<br>• gap permukaan 2 px antar-segmen;<br>• POB offshore di chart terpisah. |
| `aging` | Bar horizontal bertumpuk 0–30 / 31–60 / 61–90 / > 90 hari.<br>• ramp sequential satu hue (primary tints);<br>• > 90 hari diberi ikon `crit` + label. |
| `cashflow` | S-curve klasik:<br>• kolom bulanan plan (pv-soft) vs actual (ink);<br>• garis kumulatif plan, actual, forecast (copper putus-putus);<br>• chip cut-off. |
| `dotrange` (EAC) | Sumbu USD dengan:<br>• band rentang EAC1–EAC3;<br>• titik EAC1/EAC2/EAC3;<br>• titik EAC resmi (ink, lebih besar);<br>• marker BAC. |
| `cutoff-banner` | Dua chip: **"Cost cut-off 31 Oct 2026"** · **"Progress & manpower 20 Nov 2026"**.<br>• Tooltip menjelaskan data yang mengikuti masing-masing tanggal.<br>• Tampil di header setiap halaman P7 dan setiap laporan. |
| `prov-chip` | Chip netral `Derived` / `Synthetic` / `Assumption` dengan tooltip berisi aturan/sumber. Bukan wording "demo". |
| `var-card` | Isi kartu:<br>• header CA, lensa, dan pemicu (ikon + label);<br>• baris metrik;<br>• cause / impact / corrective action / owner / due date;<br>• chip record terkait;<br>• status. |

### 3.6 Layout, responsif, gerak, aksesibilitas

- **Layout:**
  - `content-max` 1480 dengan gap 20;
  - maksimal **2 KPI strip per halaman**;
  - kartu yang bersebelahan dibuat sama tinggi;
  - kartu pendek menampilkan digest;
  - slot kosong diisi ilustrasi atau dibiarkan kosong.
- **Phone ≤ 900 px:**
  - navigasi memakai tab bar;
  - halaman tidak boleh di-scroll ke samping; tabel lebar scroll di dalam kontainernya dengan kolom pertama sticky.
- **Gerak:**
  - entrance hanya saat ganti route;
  - tooltip pertama fade-in, tooltip berikutnya dalam 400 ms langsung muncul, dengan hover intent;
  - pergantian tema memakai circular reveal;
  - navigasi memakai satu kartu aktif yang bergeser;
  - `prefers-reduced-motion` → statis.
- **Aksesibilitas:**
  - kontras teks ≥ 4.5 : 1, mark ≥ 3 : 1;
  - fokus terlihat;
  - keyboard penuh untuk tabel/matrix/drill;
  - `aria-label` berupa ringkasan untuk setiap chart;
  - RAG tidak hanya mengandalkan warna;
  - forced-colors dan print rapi.
- **Akses data:**
  - hormati izin baca per tabel (pola `exec.denied` P6);
  - tabel yang tidak boleh dibaca ditampilkan sebagai state "No access" yang rapi;
  - tabel yang tidak ada di dataset ditampilkan sebagai "Data not available – <table>". Jangan crash.

### 3.7 Ilustrasi (scene konstruksi, tanpa kapal)

Tambahkan entri berikut ke `PAGE_SCN` (framing yang tersedia: lift, tower, flare, yard, dig, spmt, plant, spheres; `SCN_WIDE` untuk banner lebih lebar dari 3 : 1):

```js
cost: ['spheres','plant','tower'], evm: ['tower','plant','lift'], ca: ['yard','lift','plant'],
cashflow: ['plant','spheres','yard'], change: ['lift','spmt','tower'], risk: ['flare','tower','plant'],
impact: ['spmt','dig','lift']
```

Ilustrasi selalu:
- `aria-hidden`;
- berhenti saat di luar layar atau tab tersembunyi;
- disembunyikan saat print dan forced-colors.

### 3.8 Excel & PDF

**Excel** — writer berwarna P6 (`_v2h.js`), dipakai persis:

| Bagian | Format |
|---|---|
| Baris 1 – judul | band fill `text` #13252E, 14 pt bold putih |
| Baris 2 – konteks | "Arunika Deepwater Hub · <scope> · Cost cut-off 31 Oct 2026 · Data date 20 Nov 2026 · Exported <date>"; italic 9 pt, fill `surface-2` |
| Baris 3 – header | fill primary, putih bold 10 pt, tinggi 36 pt, rata atas (ruang tombol filter), border bawah medium |
| Isi | banding `surface-3`; RAG soft fill + teks berwarna bold dari aturan heat kolom; fill diverging; ▲ ▼ untuk trend |
| Angka & tanggal | format angka per kolom; tanggal asli `dd mmm yyyy` |
| Navigasi | freeze panes (kolom pertama bila kolom > 6); autoFilter |
| Print | A4 landscape, fitToWidth, Print_Titles $1:$3, footer "title · Page x of y" |
| Catatan | colour-key hanya untuk aturan yang dipakai di sheet itu |

Template laporan (.xlsx dari chat) menambahkan:
- sheet **README**: scope, cut-off, legenda provenance, parameter;
- rumus Excel untuk kolom turunan (SV, CV, SPI, CPI, EAC1–3, TCPI);
- sheet **Checks** berisi rumus rekonsiliasi yang harus bernilai 0.

**PDF:**
- A4 landscape, memakai token `.ui-paper` (light);
- header: judul laporan, proyek, dua cut-off, revisi;
- blok tanda tangan: Prepared (Cost Engineer) / Checked (Project Controls Manager) / Approved (Project Manager);
- footer "Page x of y";
- chart dalam SVG vektor, teks minimal 8 pt, header tabel diulang di tiap halaman;
- tanpa ilustrasi.

### 3.9 Build gates (gagal = belum selesai)

1. Satu file HTML **< 1000 KB**.
2. Baris `API_URL` **byte-identik** dengan P6.
3. Tidak ada literal warna di luar token.
4. Tidak ada wording "demo / mock / phase / P7 / soon" pada route yang sudah dikirim.
5. ID dan nama unik.
6. Tidak ada console error.
7. Semua route P6 tetap berjalan.
8. Light dan dark mode sudah dicek.
9. Unit test `evm_calc.js` lulus.

---

## 4. Konteks proyek dan struktur kendali

### 4.1 Kontrak (dari `dim_contract`; verifikasi di Stage 0)

| ID | Nama | Tipe | AFE / ACA (USD M) | TfC |
|---|---|---|---|---|
| K0 | Owner costs | OWNER | 220.0 | – |
| K1 | FPSO EPCI | LSTK | 2,650.0 | 1 Sep 2028 |
| K2 | SURF & SPS EPCI | LSTK | 1,180.0 | 30 Jun 2028 |
| K3 | Export Pipeline & ORF EPC | LSTK | 460.0 | 28 Apr 2028 |
| K4 | LNG Train C Reactivation EPC | LSTK | 390.0 | 31 Jul 2028 |
| K5 | Drilling & Completion (Company-managed) | SERVICES | 980.0 | – |
| | **Base budget Σ** | | **5,880.0** | |
| | **Contingency (FID, `fact_contingency` INITIAL)** | | **320.0** | |
| | **Project AFE** | | **6,200.0** | MS-K0-01 FID & AFE |

### 4.2 Milestone kunci untuk Impact Summary

| Milestone | Nama |
|---|---|
| MS-K1-04 | Hull float-out (Section 1) |
| MS-K1-11 | MC at yard |
| MS-K1-13 | Sail-away (Section 2) |
| MS-K1-17 | RFSU |
| MS-K1-18 | First gas & Works Taking-Over (Section 3) |
| MS-K0-02 | Project first gas |

Milestone pendukung: MS-K2-05/06/07, MS-K3-07/08, MS-K4-04/05, MS-K5-05.

### 4.3 Delay damages K1

- Tarif: **USD 1,325,000/hari**, cap **10 % × contract price**.
- Dengan basis ACA 2,650 M: cap = 265.0 M, yaitu 200 hari.
- Basis cap (ACA vs contract price termasuk VO) dan section yang terkena LD dikonfirmasi di Stage 0. Default: Section 3 / TfC.

### 4.4 Dua cut-off

| Data | Cut-off |
|---|---|
| Biaya (bulanan) | **Sat 31 Oct 2026** |
| Progres & manpower (mingguan) | **Fri 20 Nov 2026** |

Snapshot mingguan terdekat sebelum cost cut-off: **Fri 30 Oct 2026**.

### 4.5 Control account

- **CA = Contract × Facility × Discipline group** (E/P/C; M untuk owner). Contoh: `CA-K1-F20-C`.
- Jumlah CA: 28 (K1 9, K2 6, K3 6, K4 3, K5 3, K0 1).
- CAM = `cam_obs_code` (RAM P1).
- Metode EV: UNITS / WEIGHTED_MILESTONE / MILESTONE / LOE.

### 4.6 Struktur PMB

- **PMB time-phased per CA (WP × CBS).** Σ CA BAC + **UB** (Undistributed Budget: approved change yang belum didistribusikan ke CA) = PMB.
- **Management Reserve dan Contingency berada di luar PMB.**
  - Dataset hanya memiliki contingency Company.
  - MR = 0 kecuali disediakan.
- **Baseline change log (BCR)** berisi:
  - BCR ID, tanggal, tipe (VO incorporation / internal replan / re-baseline / correction);
  - CA terdampak;
  - asal dan tujuan budget (UB / MR / contingency);
  - re-phasing PV;
  - approval.
- **Aturan baseline:**
  - tidak ada perubahan retroaktif pada PV/EV periode tertutup kecuali koreksi;
  - PMB(t) = PMB(0) + Σ BCR(≤ t).

---

## 5. Kontrak data

### 5.1 Model kanonik (star schema)

**Dimensi:**
- `dim_contract`, `dim_facility`, `dim_control_account`, `dim_wp`, `dim_activity`;
- `dim_milestone`, `dim_trade`, `dim_subcon`, `dim_area`, `dim_risk`;
- `dim_date` (month_end, week_ending);
- `dim_cbs` (A5), `dim_bearer`, `dim_status`.

**Fakta yang sudah ada:**

| Tabel | Grain |
|---|---|
| `fact_evm_monthly` | CA × month |
| `fact_eac_monthly` | CA × month |
| `fact_pv_weekly` | WP × week |
| `fact_progress_weekly` | activity × week |
| `fact_vo`, `fact_trend` | per item |
| `fact_contingency` | ledger |
| `fact_claim_eot`, `fact_event`, `fact_recovery_action`, `fact_letter` | per item |
| `fact_impact` | per as-of snapshot |
| `fact_risk` | risk × month |
| `fact_manpower` | contract × trade × week |
| `fact_productivity` | contract × week, 4-wk rolling |
| `fact_kpi_snapshot` | per week |
| `fact_schedule_snapshot` | per update |

**Fakta baru P7:**

| Tabel | Grain |
|---|---|
| `fact_commitment` | contract/PO × month: commitment, incurred, accrual |
| `fact_ipc` | contract × IPC: gross, advance recovery, retention, net, certified date, paid date |
| `fact_cashflow_plan` | contract × month |
| `fact_fx` | currency × month |
| `fact_mh_evm` | K1 CA × week: BAC_MH, BCWS, BCWP, ACWP |
| `fact_baseline_change` | BCR log |
| `fact_pob` | offshore × week |
| `dim_norm` | unit-rate norm per discipline/trade |
| `fact_var` | VAR register |

**Relasi kunci:**
- activity → WP (`wp_id`) → CA (`dim_wp.ca_id`) → contract/facility;
- milestone → activity (`dim_milestone.activity_id`) → `fact_schedule_snapshot`;
- impact → sumber (`source_type` + `source_ref`: VO / EVENT / RISK / TREND) → milestone.

### 5.2 Pemetaan

Stage 0 wajib membuat tabel pemetaan berikut untuk dataset A4:

| Kolom tabel pemetaan | Isi |
|---|---|
| canonical table | nama tabel kanonik |
| tab A4 | tab sumber di dataset |
| kolom | kolom yang dipetakan |
| baris | jumlah baris |
| rentang tanggal | min–max |
| kunci | primary/foreign key |
| null / duplikat | jumlah |
| status | `Available` / `Derived` / `Synthetic` / `Ask user` |

Tab baru (IPC, commitment, MH budget, dll.) ditambahkan ke dataset sebagai tab baru dengan konvensi nama yang sama, dan dibaca hub lewat API baca yang sudah ada.

### 5.3 Aturan cut-off dan as-of

| Data | Monthly Cost / EVM (USD) | Impact Summary & mingguan |
|---|---|---|
| PV / EV / AC / BAC | `fact_evm_monthly` month_end = **31 Oct** | – |
| EAC (resmi) | `fact_eac_monthly` month_end = 31 Oct | – |
| VO | status pada cut-off (aturan di bawah) | status per 20 Nov |
| Trend | `raised_date` ≤ 31 Oct | ≤ 20 Nov |
| Contingency | `txn_date` ≤ 31 Oct; transaksi sesudahnya → "After cost cut-off" | saldo 20 Nov hanya sebagai info berlabel |
| Risk | month_end = 31 Oct | snapshot bulan berjalan (label "as of 20 Nov") |
| Impact | snapshot `as_of_date` = 30 Oct | snapshot `as_of_date` = 20 Nov + bridge 30 Oct → 20 Nov |
| Claim / event / recovery | status pada 31 Oct berdasarkan kolom tanggal | ≤ 20 Nov |
| Progres fisik | uji silang LOCF ≤ 30 Oct | LOCF ≤ 20 Nov |
| Manpower / produktivitas / MH EVM | – | week_ending 20 Nov |
| Forecast milestone | – | `fact_schedule_snapshot` update Nov (UP2026_11) |

**Status VO pada cut-off:**
- status terakhir, jika `status_date` ≤ cut-off;
- jika tidak, dianggap PENDING bila `submission_date` ≤ cut-off;
- selain itu dikeluarkan (post cut-off).

**Tampilan:**
- banner dua cut-off di setiap halaman dan laporan;
- setiap KPI membawa chip as-of;
- tidak ada rasio dengan as-of campuran (diuji otomatis).

**Catatan KPI biaya di seri mingguan:** KPI biaya di `fact_kpi_snapshot` hanya berubah saat cut-off bulanan diposting. Contoh: CPI pada snapshot 30 Oct masih nilai September. Untuk trend indeks biaya, gunakan seri bulanan (month_end), bukan snapshot mingguan.

### 5.4 Aturan derivasi (`Derived`)

| ID | Aturan |
|---|---|
| D-01 | **Sumber EV resmi** = `fact_evm_monthly` (PMB of record, per CA, bulanan). EV berbasis progres fisik dihitung sebagai uji silang (X-01). Gunakan satu sumber dan deklarasikan di Stage 0; jika user memilih progres fisik, seluruh lensa b mengikuti. |
| D-02 | **Progres fisik** per scope = Σ `earned_usd_cum` (LOCF per activity: nilai terakhir ≤ tanggal) ÷ Σ BAC. |
| D-03 | **PMB bulanan penuh untuk ES, PD, proyeksi, cash flow:**<br>• histori dari `fact_evm_monthly` (≤ 31 Oct);<br>• bulan sesudahnya dari profil `fact_pv_weekly` (minggu > 31 Oct, dikelompokkan per bulan menurut week_ending), diskalakan sehingga Σ = BAC − PV_cum(31 Oct);<br>• PD = indeks bulan saat PV_cum = BAC. |
| D-04 | **Contract value** CV(t) = ACA + Σ approved VO dengan `status_date` ≤ t. UB = CV − Σ BAC_CA. |
| D-05 | **Certified** = Σ IPC certified (`fact_ipc`). Jika tidak ada: `ac_usd_cum` sebagai proxy certified (diberi label). **Accrual** = max(0, EV_b − certified). |
| D-06 | **Commitment LSTK** = ACA + approved VO (≤ cut-off). OWNER/SERVICES: hanya dari data PO/call-off; jika tidak ada → "Not reported". |
| D-07 | **Time-phasing ETC** (proyeksi EAC & forecast cash flow): ETC = EAC − AC, dibagi ke bulan sisa mengikuti profil PMB sisa (D-03) yang diregangkan linear ke tanggal forecast finish CPM scope tersebut. |
| D-08 | **Probabilitas risiko** p = 0.2 × `p_score` (skor 1–4 → 0.2–0.8; konfirmasi skor 5). EMV dataset = p × ML (bukan p × mean). |
| D-09 | `probability_pct` di `fact_trend` berisi pecahan 0–1. Normalisasi: jika maks ≤ 1, nilai dibaca sebagai pecahan. |
| D-10 | **Lokasi manpower** dari pemetaan kontrak → lokasi utama (K1 yard, K2 fabrication/offshore, K3 onshore/pipeline, K4 onshore plant, K5 offshore rig). Konfirmasi; subcon hanya bila ada data. |
| D-11 | **PI 4-wk** = `earned_mh_4wk` ÷ `actual_mh_4wk` (blok 4 minggu tidak tumpang tindih, mundur dari 20 Nov). PI kumulatif mengikuti definisi K-PRD-01 di A2 (tulis definisinya). |

### 5.5 Suplemen sintetis (`Synthetic`, hanya bila data tidak ada)

| ID | Isi | Kalibrasi wajib |
|---|---|---|
| S-01 | IPC per kontrak: gross, advance recovery, retention, net, tanggal | Σ gross certified = certified kumulatif (D-05).<br>Default syarat (ubah sesuai kontrak):<br>• advance 10 % ACA, recovery mulai saat certified > 10 % ACA dengan rate 25 % (FIDIC 2017 14.2.3);<br>• retention 5 % s/d limit 5 % ACA, rilis 50 % saat Taking-Over dan 50 % akhir DNP (14.9);<br>• payment lag 56 hari (14.7). |
| S-02 | MH budget K1 per CA (BAC_MH) dan BCWS mingguan | Σ BAC_MH = total MH budget K1 (tanya user).<br>• BCWS = BAC_MH × PV % mingguan;<br>• BCWP = BAC_MH × progres fisik %;<br>• ACWP total = `actual_mh_cum` K1, dialokasikan ke CA secara terdokumentasi. |
| S-03 | POB offshore | Konsisten dengan manpower trade MAR/offshore. |
| S-04 | Commitment OWNER/SERVICES, forex | Hanya jika user setuju. Default: tidak dibuat. |

Setiap suplemen memiliki README (generator, seed, parameter) dan disimpan di `data/supplement/`.

### 5.6 Uji rekonsiliasi

**Gating** — harus lulus. Toleransi: USD ≤ 0.5 (pembulatan), MH ≤ 0.5, rasio sama pada 4 desimal.

| ID | Uji |
|---|---|
| R-01 | Σ `dim_wp.budget_usd` per CA = BAC CA |
| R-02 | Σ `dim_activity.budget_usd` per CA = BAC CA |
| R-03 | Σ `fact_pv_weekly` seluruh minggu per CA = BAC CA |
| R-04 | `pv_usd_cum` / `ev_usd_cum` = Σ increment bulanan per CA |
| R-05 | BAC per CA konstan antar-bulan kecuali ada BCR |
| R-06 | Roll-up CA → Facility → Contract → Project untuk BAC/PV/EV/AC/EAC; indeks dihitung dari jumlah |
| R-07 | Σ AFE kontrak + contingency INITIAL = Project AFE (6,200.0) |
| R-08 | Ledger contingency: balance(n) = balance(n−1) + amount(n). Identitas CB + RC = AFE. |
| R-09 | Waterfall: base + Σ langkah + residual = EAC resmi (selisih 0) |
| R-10 | Σ CA BAC + UB = CV per kontrak; SPI_b = SPI_pmb pada level kontrak |
| R-11 | Setiap CA di luar ambang memiliki VAR (USD; MH untuk K1) |
| R-12 | KPI yang sama di Executive P6 dan P7 bernilai identik pada cut-off yang sama |
| R-13 | Excel export = nilai di layar = golden values (cek sel) |
| R-14 | Tidak ada rasio dengan as-of campuran |

**Dilaporkan** — tidak memblokir, tetapi wajib dijelaskan di DQ log:

| ID | Uji |
|---|---|
| X-01 | EV progres fisik (LOCF ≤ 30 Oct) vs EV CA bulanan (31 Oct) per CA |
| X-02 | PV mingguan kumulatif s/d 30 Oct vs PV bulanan kumulatif 31 Oct per CA (dua time-phasing yang berbeda) |
| X-03 | Label `eac_method` vs nilai: CA berlabel CPI harus ≈ BAC ÷ CPI |
| X-04 | MH 4-wk vs selisih `actual_mh_cum` 4 minggu; cakupan histori seri produktivitas |
| X-05 | Satuan `probability_pct` |
| X-06 | Record sesudah cost cut-off (VO, trend, contingency) |
| X-07 | Cut-off contingency di Executive P6 (data date) vs cost cut-off |
| X-08 | Approved VO yang belum masuk PMB (hanya PMB-0, tidak ada BCR) → UB |
| X-09 | `fact_impact` memiliki dua snapshot as-of; baris tanpa milestone = dampak biaya saja |
| X-10 | AC > EV pada kontrak LSTK → over-certification, bukan inefisiensi |

Hasil uji pada fixture P6 ada di Lampiran A.

---

## 6. Parameter dan default (dikonfirmasi di Stage 0)

| Parameter | Default | Catatan |
|---|---|---|
| Ambang VAR | \|CV%\| > 5 % atau \|SV%\| > 5 % atau SPI < 0.95 atau CPI < 0.95 (kumulatif) | per CA |
| VAR materiality floor | USD 0 | semua CA di luar ambang wajib punya VAR |
| RAG | pakai `H.calc.rag` (Lampiran B) | jangan didefinisikan ulang |
| Nilai pending VO di EAC | `claimed_usd` × 1.0 | ganti dengan estimasi Company bila ada |
| Inklusi trend di EAC | probabilitas ≥ 0.5 → nilai penuh; < 0.5 → masuk exposure risiko | funnel |
| Inklusi klaim di EAC | AGREED/DETERMINED → masuk EAC; NOD/PARTICULARS/CONSULTATION → exposure; LAPSED → keluar (dicatat) | |
| Basis cap LD | ACA (2,650 M) | alternatif: contract price + VO |
| Section LD | Section 3 / TfC (MS-K1-18) | sectional LD bila kontrak mengatur |
| Forex | tidak ada data → langkah 0 dengan catatan | |
| Payment terms (S-01) | advance 10 %/25 %, retention 5 %, lag 56 hari | |
| Monte Carlo | 10,000 iterasi; Bernoulli(p) × Triangular(min, ML, max); seed 20261031 (mulberry32); korelasi 0 | |
| Residual waterfall | > 1 % EAC kontrak → amber, > 3 % → red; wajib dijelaskan | |
| Window trend | EAC 12 bulan (Nov 2025 – Oct 2026); indeks 24 bulan | |
| Cash flow forecast | 24 bulan (Nov 2026 – Oct 2028) | |
| Satuan ES | USD: bulan; MH: minggu | |
| Blended MH rate | dipakai hanya bila MH Company-borne | Assumption |

---

## 7. Tiga lensa EVM — tampil berdampingan, tidak pernah dicampur

| Aspek | a. Project Cost Company (AFE) | b. Contract Value EVM (USD) | c. Performance EVM (MH) |
|---|---|---|---|
| Pertanyaan | Apakah proyek tetap dalam AFE? | Bagaimana progres dan sertifikasi kontrak bernilai kontrak? | Seberapa efisien K1 memakai manhour? |
| Scope | Project, K0–K5 + contingency | Per kontrak LSTK K1–K4 (+ PMB per CA) | K1 per CA |
| Unit · cut-off | USD · 31 Oct | USD · 31 Oct | MH · 20 Nov |
| Budget | AFE, CB = AFE kontrak + drawdown | CV(t) = ACA + approved VO; PMB per CA + UB | BAC_MH |
| Plan / earned / actual | Commitment, incurred (certified + accrual) | PV_b, EV_b, AC_b | BCWS, BCWP, ACWP |
| Forecast | EAC resmi, headroom, adequacy | CV at completion, certification gap | EAC_MH, VAC_MH |
| Arti CPI | – | **Certification index** (bukan efisiensi kontraktor) | **Efisiensi tenaga kerja (PI)** |
| Penanggung | Company | Company bayar sesuai nilai kontrak | Kontraktor (LSTK), kecuali pass-through |

**Lensa a (AFE):**
- AFE (initial), CB, commitment, incurred, accrual, ETC, EAC, VAC;
- drawdown contingency;
- forex variance.

**Lensa b (Contract value, per kontrak):**
- PV_b = baseline % × CV;
- EV_b = progres fisik % × CV (persentase dari sumber EV resmi D-01);
- AC_b = certified + accrual;
- **certification gap = certified − EV_b**:
  - > 0 → over-certified (dibayar mendahului progres): cek advance & retention;
  - < 0 → under-certified (masuk accrual).
- **Tabel CA** memakai PMB (BAC_CA) ditambah baris **UB** per kontrak sebagai jembatan ke CV.
- **K0 dan K5** (owner/reimbursable): tidak ada nilai kontrak tetap. EVM USD-nya adalah EVM kinerja, sehingga CPI = efisiensi biaya yang ditanggung Company.

**Lensa c (MH K1):**
- BCWS, BCWP, ACWP per CA → SPI_MH, CPI_MH (= PI), EAC_MH, VAC_MH, TCPI_MH, ES (minggu);
- overrun MH ditanggung kontraktor dan tidak masuk EAC Company, kecuali melalui klaim kompensabel atau acceleration yang dibayar Company.

**Tata letak:** halaman EVM menampilkan tiga panel lensa berdampingan:
- desktop: 3 kolom; tablet: 2 + 1; phone: tab;
- setiap panel memakai chip unit dan chip cut-off sendiri.

---

## 8. Rumus, EAC resmi, single counting, contingency, Earned Schedule

### 8.1 Konvensi

- Variance positif = favourable; indeks > 1 = favourable.
- Hitung dengan presisi penuh; pembulatan hanya untuk tampilan:
  - USD: integer;
  - USD juta: 1–2 desimal;
  - indeks: 3 desimal (uji pada 4 desimal).
- Penyebut 0 → `null`, ditampilkan sebagai "–".

### 8.2 Rumus dasar

| ID | Rumus |
|---|---|
| SV, CV | SV = EV − PV; CV = EV − AC |
| SV%, CV% | SV% = SV ÷ PV; CV% = CV ÷ EV |
| SPI, CPI | SPI = EV ÷ PV; CPI = EV ÷ AC |
| % complete / % spent | % complete = EV ÷ BAC; % spent = AC ÷ BAC (tampilkan berdampingan) |
| EAC1 | AC + (BAC − EV) |
| EAC2 | BAC ÷ CPI |
| EAC3 | AC + (BAC − EV) ÷ (CPI × SPI) |
| EAC4 | AC + ETC_CAM (bottom-up) |
| ETC, VAC | ETC = EAC − AC; VAC = BAC − EAC; VAC% = VAC ÷ BAC |
| TCPI-BAC | (BAC − EV) ÷ (BAC − AC) |
| TCPI-EAC | (BAC − EV) ÷ (EAC − AC) |

### 8.3 EAC resmi

**EAC resmi = EAC of record** (CAM/management EAC, `fact_eac_monthly` pada cut-off), di-roll-up dari CA ke project. Sesuai ANSI/EIA-748, CAM memiliki EAC. EAC statistik adalah uji kewajaran dan tidak menggantikan EAC resmi secara diam-diam.

**Uji kewajaran untuk scope berbasis kinerja (K0, K5, lensa c), per CA:**
1. Rentang: EAC1 ≤ EAC resmi ≤ EAC3. Jika EAC resmi < EAC1 → "optimistic", butuh justifikasi.
2. TCPI-EAC − CPI: ≤ 0.05 ok, ≤ 0.10 warn, > 0.10 crit (rule of thumb EVM: EAC tidak realistis).
3. Konsistensi metode (X-03).
4. IEAC(t) dibandingkan dengan forecast finish CPM.

**Uji untuk LSTK (K1–K4): uji komposisi**
- EAC statistik tidak menangkap pertumbuhan akibat perubahan, dan CPI ≈ 1 karena AC = certified. Karena itu uji rentang tidak dipakai.
- EAC Company yang wajar = CV + pending VO + trend + klaim + knock-on Company-borne (bukan BAC ÷ CPI).
- Selisihnya terhadap EAC of record = residual waterfall (§8.4).

**Penjelasan per kontrak (wajib di Stage 2):** metode, komposisi, hasil uji, dan apakah EAC of record dapat dipertahankan.

Jika user memilih kebijakan lain, catat sebagai keputusan di HANDOFF.

### 8.4 Funnel single counting dan waterfall AFE → EAC

**Funnel:** risk (open) → trend → VO pending → VO approved.
- Item yang naik tahap dikeluarkan dari tahap sebelumnya (pakai `source_ref` / tabel link; jika tidak ada link, cocokkan dengan ID/judul dan beri flag).
- Item yang sudah ada di EAC dikeluarkan dari exposure risiko terbuka.

**Waterfall** — hanya item Company-borne, as of 31 Oct:

**Base budget (Σ AFE kontrak termasuk K0, tanpa contingency)**
- \+ VO approved
- \+ VO pending
- \+ trends
- \+ claims
- \+ realised risk
- \+ productivity / performance loss:
  - K0/K5 = BAC ÷ CPI − BAC;
  - LSTK = hanya LoP kompensabel;
- \+ forex
- \+ **Other / unallocated** (residual, tampil eksplisit)

**= EAC resmi**

Ketentuan waterfall:
- Bar AFE ditampilkan sebagai base + segmen contingency, dengan garis referensi AFE.
- **Drawdown contingency adalah perpindahan dana, bukan langkah biaya.** Drawdown tidak boleh masuk waterfall.
- Standby/knock-on kontrak lain masuk melalui item VO/klaim/trend yang mencatatnya, bukan langkah tersendiri.
- Residual > 1 % EAC kontrak wajib dijelaskan: residual adalah EAC yang tidak didukung perubahan yang tercatat, dan merupakan temuan governance.

### 8.5 Contingency dan kecukupan

| Ukuran | Rumus |
|---|---|
| Current budget | CB = AFE kontrak + Σ drawdown ke kontrak |
| Remaining contingency (ledger) | RC = saldo ledger pada cut-off |
| Identitas | CB + RC = AFE |
| Headroom | AFE − EAC |
| Unfunded overrun | EAC − CB (perlu permintaan drawdown) |
| Required contingency | P80 exposure risiko terbuka (yang belum ada di EAC) |
| Adequacy @P80 | headroom ÷ P80 (ok ≥ 1.0, warn ≥ 0.8, crit < 0.8 — Assumption) |
| FFC @P80 | EAC + P80 → AFE supplement = max(0, FFC − AFE) |

Jangan melaporkan "EAC + RC ledger" sebagai forecast final cost. Angka itu double count karena drawdown sudah mendanai item di EAC.

KPI tambahan: drawdown % vs progres fisik memakai `rag.cont`.

### 8.6 Earned Schedule

- Periode 1..n:
  - USD: bulan, dari bulan pertama PV > 0 scope tersebut;
  - MH: minggu.
- AT = indeks periode cut-off.
- C = periode terakhir dengan PV_cum(C) ≤ EV, dengan PV_cum(0) = 0.
- **ES** = C + (EV − PV_C) ÷ (PV_{C+1} − PV_C).
- **SV(t)** = ES − AT; **SPI(t)** = ES ÷ AT; **IEAC(t)** = PD ÷ SPI(t).
- Tanggal forecast = awal + IEAC(t), interpolasi linear dalam periode.

Edge case:
- EV ≥ BAC → ES = PD;
- PV plateau → ambil periode terawal yang mencapai nilai itu;
- ES > AT (lebih cepat dari plan) butuh PV masa depan (D-03).

ES di level atas dihitung dari kurva PV/EV yang sudah di-roll-up, bukan dirata-rata.

### 8.7 Roll-up

- Jumlahkan dulu (BAC, PV, EV, AC, EAC, ETC), lalu hitung rasio.
- Baris subtotal facility dan kontrak + baris UB.
- Total project = Σ kontrak. Di lensa a, contingency ditampilkan terpisah.

### 8.8 Contoh kerja — wajib jadi unit test `evm_calc.js`

**W1 · CA USD**
- Input: BAC 1,000,000; PV 400,000; EV 360,000; AC 400,000; ETC_CAM 700,000.
- Variance: SV −40,000; CV −40,000; SV% −10.00 %; CV% −11.11 %.
- Indeks: SPI 0.9000; CPI 0.9000; % complete 36.0 %; % spent 40.0 %.
- EAC:
  - EAC1 1,040,000;
  - EAC2 1,111,111.11;
  - EAC3 1,190,123.46;
  - EAC4 (resmi) 1,100,000.
- ETC 700,000; VAC −100,000 (−10.0 %).
- TCPI: TCPI-BAC 1.0667; TCPI-EAC 0.9143; TCPI-EAC − CPI = +0.0143 → ok; rentang EAC1 ≤ resmi ≤ EAC3 ✓.
- Identitas: TCPI pada EAC2 = CPI = 0.9000.
- VAR wajib (empat pemicu); `rag.idx`(0.90) = warn.

**W2 · Earned Schedule (bulanan)**
- PV_cum = 100k / 250k / 400k / 600k / 800k / 1,000k (PD 6); AT 3; EV 360k.
- C = 2 → ES = 2 + 110/150 = **2.7333**.
- SV(t) −0.2667 bulan; SPI(t) 0.9111; IEAC(t) 6.5854 bulan.

**W3 · Lensa b**
- ACA 100,000,000 + approved VO 5,000,000 → CV 105,000,000.
- PMB: BAC 100,000,000; PV 40 %; EV 36 % → PV_b 42,000,000; EV_b 37,800,000; SPI_b 0.9000 (= SPI_pmb); UB 5,000,000 (BCR perlu).
- Kasus A: certified 36,500,000 → accrual 1,300,000 → AC_b 37,800,000; CPI_b 1.0000; gap −1,300,000 (under).
- Kasus B: certified 39,000,000 → accrual 0 → AC_b 39,000,000; CPI_b 0.9692; gap +1,200,000 (1.14 % CV, over-certified). Maknanya: pembayaran mendahului progres, bukan inefisiensi.

**W4 · Lensa c (MH)**
- Input: BAC_MH 50,000; BCWS 20,000; BCWP 18,000; ACWP 22,500.
- SV_MH −2,000; CV_MH −4,500; SPI_MH 0.9000; CPI_MH 0.8000.
- EAC_MH 62,500; VAC_MH −12,500 (−25 %); TCPI-BAC_MH 1.1636.
- K1 LSTK → dampak USD Company = 0. Jika Company-borne @ USD 85/MH → 1,062,500 (langkah "Productivity loss").

**W5 · Measured mile (AACE 25R-03)**
- Unimpacted: earned 9,500, actual 10,000 → PI_u 0.95.
- Impacted: earned 38,000, actual 50,000.
- Expected = 38,000 ÷ 0.95 = 40,000 → **LoP = 10,000 MH**. Dihitung USD hanya bila kompensabel.

**W6 · LD K1**
- Cap = 10 % × 2,650,000,000 = 265,000,000 = 200.0 hari.
- Net slip 75 hari − EOT granted 6 → 69 hari → 91,425,000 (34.5 % cap).
- 230 hari → 304,750,000 → **capped 265,000,000**.

**W7 · Waterfall & contingency**
- Base 1,000.0
  - \+ VO approved 40.0
  - \+ VO pending 15.0
  - \+ trends 6.0
  - \+ claims 4.0
  - \+ realised risk 8.0
  - \+ productivity 3.0
  - \+ forex −2.0
  - \+ other 6.0
- = EAC 1,080.0 (selisih 0).
- Contingency: AFE 1,100 (contingency 100, drawdown 70) → CB 1,070; RC 30.
- Headroom 20.0; unfunded overrun 10.0.
- Risiko: P50 12.0, P80 35.0 → adequacy 0.571 (crit), shortfall 15.0; FFC @P80 1,115.0.
- EAC vs AFE −1.82 % (ok). Ini menunjukkan mengapa kedua KPI (EAC vs AFE dan adequacy) diperlukan.

**W8 · Monte Carlo**
- p = 1 dengan min = ML = max → total = Σ ML persis.
- p = 0 → 0.
- Rata-rata MC ≈ Σ p·(min + ML + max)/3 (toleransi 1 % pada 10,000 iterasi).
- Seed sama → P50/P80 identik di chat, hub, dan laporan.

---

## 9. Ambang dan VAR (ANSI/EIA-748 GL 22–23, 26)

- **Pemicu per CA:**
  - USD, kumulatif 31 Oct: \|CV%\| > 5 %, \|SV%\| > 5 %, SPI < 0.95, atau CPI < 0.95.
  - Untuk CA K1, register VAR terpisah ("Contractor VAR") dengan pemicu yang sama pada MH per 20 Nov.
- **Isi VAR:**
  - VAR ID, CA, lensa, periode;
  - pemicu dan metrik (kumulatif + bulan berjalan);
  - **cause**: kategori (Scope change / Design maturity / Vendor & material / Productivity / Subcontractor / Weather & site / Interface / Estimating / Client-caused / Other) + uraian;
  - record terkait (event / VO / trend / risk / claim);
  - **dampak biaya**: ΔEAC, VAC;
  - **dampak jadwal**: SV(t), hari pada milestone;
  - **corrective action**, **owner** (CAM), **due date**;
  - status action sebelumnya;
  - usulan perubahan EAC;
  - approval CAM → Project Controls Manager;
  - status: Draft / Submitted / Approved / Closed.
- **Aturan draft:**
  - hub dan chat membuat draft dari data (pemicu, metrik, record terkait);
  - cause wajib mengutip record terkait; jika tidak ada → "CAM input required". Tidak ada narasi karangan.
- **Penyimpanan:** narasi VAR disimpan di `fact_var` bila ada. Jika tidak, diekspor ke Excel untuk dilengkapi CAM; write-back hanya bila mekanisme Weekly Input A2 mendukung.

---

## 10. Dampak, entitlement, LD, standby

- **Hari isolated vs net slip:**
  - **Hari isolated per item** (`fact_impact.impact_days`) tidak bisa dijumlahkan karena ada concurrency dan float.
  - **Net slip per milestone** = forecast CPM (UP2026_11) − baseline, dan ini angka yang berlaku.
  - Atribusi per kelas entitlement: alokasi provisional proporsional terhadap hari isolated pada milestone itu, diberi label **"Provisional – pending windows analysis"** (AACE 29R-03 / 52R-06).
- **Kelas entitlement:**

  | Kelas | Kondisi |
  |---|---|
  | EC — Excusable compensable | EOT + biaya |
  | EN — Excusable non-compensable | EOT saja, mis. Exceptional Events FIDIC 18 |
  | NE — Non-excusable | tanpa EOT; LD berlaku |

- **Pemetaan bearer:**
  - `bearing_party` EMPLOYER → Company / EC;
  - CONTRACTOR → Contractor / NE;
  - `K1` pada item kontrak lain → Company menanggung ke kontrak terdampak, dapat dipulihkan dari K1 lewat LD (capped);
  - jika ada `fidic_clause`, klausul itu yang dipakai.
- **LD K1:** tiga skenario —
  - worst: net slip − EOT determined;
  - provisional: porsi NE;
  - best: net slip − EOT claimed.
  - LD = min(hari × 1,325,000; cap). LD adalah **potensi recovery** yang ditampilkan terpisah, tidak pernah di-net-kan ke EAC atau waterfall.
- **Standby kontrak lain:**
  - pemicu: K1 sail-away/RFSU → K2 (riser pull-in MS-K2-05/06), K3/K4 (preservasi menunggu first gas), K5 (sumur suspended), K0 (tim owner diperpanjang);
  - tarif dari rate schedule kontrak (lampiran) atau parameter `Assumption`;
  - masuk EAC hanya bila tercatat sebagai VO/klaim/trend.
- **Recovery/acceleration:**
  - dari `fact_recovery_action` (cost, days recovered, status);
  - Company-borne hanya bila terkait instruksi acceleration/VO; selain itu dibiayai kontraktor;
  - tampilkan USD per hari yang dipulihkan.
- **Klaim:**
  - tahapan prosedur FIDIC 2017 (20.2 / 3.7) dengan `agree_deadline` / `determ_deadline` dari dataset;
  - flag time-bar dan deadline ≤ 14 hari.

---

## 11. Halaman

### 11.1 Route dan navigasi

| Grup | Route | Label | Keterangan |
|---|---|---|---|
| Cost & contract | `#/cost` | Cost summary | menggantikan `soon/cost` |
| | `#/evm` | EVM | |
| | `#/cashflow` | Cash flow | |
| | `#/change` | Change & trend | menggantikan `soon/change` |
| | `#/impact` | Impact summary | |
| | `soon/letters` | Letters | tetap placeholder |
| Risk & quality | `#/risk` | Risk | menggantikan `soon/risk`, tampilan biaya risiko |
| | `soon/hse`, `soon/qaqc` | | tetap placeholder |
| (drill, tidak di nav) | `#/ca/<ca_id>` | Control account | dari EVM, Cost summary, VAR, pencarian |
| (perluasan) | `#/manpower`, `#/productivity`, `#/reports` | | tidak membuat route duplikat |

- Format nav A2: `[route, icon, label, title]`.
- Ikon: pakai `evm`, `contract`, `risk` yang sudah ada; ikon baru (cost, cash, impact) mengikuti gaya `A.icon`.

### 11.2 Elemen umum setiap halaman

- cut-off banner;
- scope chips (Project / K0–K5; Facility dan CA di EVM);
- KPI strip (maksimal 2);
- kartu sama tinggi;
- export Excel per tabel;
- state: loading, empty, no access, data not available, provenance.

### 11.3 Spesifikasi halaman

**1. Cost summary** (`#/cost`, USD · 31 Oct)
- **KPI:** AFE, Commitment, Incurred, EAC, EAC vs AFE (K-CST-07, bullet), Headroom, Contingency remaining (donut + drawdown % vs progres), Adequacy @P80.
- **Tabel per kontrak + owner cost:** AFE, CB, commitment, % committed, incurred (certified + accrual), % incurred, ETC, EAC, EAC vs AFE (RAG), headroom, drawdown ke kontrak, baris total.
- **Dua kartu sejajar:** Waterfall AFE → EAC | Contingency (donut, ledger timeline, drawdown vs progres).
- **EAC trend 12 bulan:** total vs AFE dan base, plus small multiples per kontrak.
- **Kartu "After cost cut-off":** transaksi sesudah 31 Oct.
- **Tabel EAC movement bridge** (Sep → Oct) per driver.

**2. EVM** (`#/evm`)
- **Tiga panel lensa (§7).**
- **Kurva USD:** PV/EV/AC kumulatif + proyeksi EAC (D-07) sampai forecast finish.
- **Kurva MH K1:** BCWS/BCWP/ACWP + EAC_MH, di chart terpisah.
- **Trend indeks:** SPI / CPI / SPI(t) 24 bulan dengan garis 1.00.
- **Tabel tree Contract → Facility → CA:**
  - expand/collapse, subtotal, baris UB;
  - kolom: BAC, PV, EV, AC, SV, SV%, CV, CV%, SPI, CPI, SPI(t), EAC resmi, rentang EAC1–EAC3, VAC, TCPI-EAC, status VAR;
  - sel RAG (`rag.idx`) dan heat diverging untuk SV%/CV%;
  - klik baris → `#/ca/<id>`.

**3. Control account** (`#/ca/<id>`)
- **Header:** CA, kontrak · facility · discipline, CAM, metode EV, BAC, budget version, breadcrumb, prev/next.
- **KPI micro:** SPI, CPI, SV%, CV%, EAC vs rentang, VAC, TCPI-EAC.
- **S-curve klasik:** kolom bulanan PV/EV + garis kumulatif PV/EV/AC + EAC putus-putus.
- **`dotrange`:** EAC CAM vs EAC statistik + IEAC(t) vs CPM.
- **VAR:** `var-card` + riwayat.
- **Riwayat BCR.**
- **Item terkait:** VO / trend / risk / impact.
- **Tabel bulanan** (month & cum).

**4. Cash flow** (`#/cashflow`)
- **KPI:** certified, paid, advance outstanding, retention held, net pending, forecast 3 bulan & 24 bulan.
- **S-curve klasik:** plan vs actual pembayaran.
- **Tabel IPC:** gross, advance recovery, retention, net, tanggal certified/paid, hari-ke-bayar vs term.
- **Forecast 24 bulan:** kolom bertumpuk per kontrak + garis kumulatif.
- **Cost S-curve:** incurred vs PMB vs forecast ke EAC.

**5. Change & trend** (`#/change`)
- **Funnel strip:** risk → trend → VO pending → VO approved → in EAC (jumlah & USD); rejected dipisah.
- **Tabel:** register trend dan log VO (approved/pending/rejected; claimed vs approved; dampak hari; aging; link ke event/klaim/impact/letter).
- **Chart aging.**
- **Tabel klaim & EOT:** tahapan, deadline, EOT claimed vs determined, cost claimed, time-bar.
- **KPI:** pending VO value dan % AFE, median approval cycle, jumlah > 90 hari, konversi trend.

**6. Manpower & productivity** (perluas halaman P6)
- **Manpower:**
  - histogram plan vs actual per lokasi (D-10) / trade / subcon (bila ada);
  - peak dan trend;
  - POB offshore.
- **Productivity:**
  - PI 4-wk (K-PRD-02) dan kumulatif (K-PRD-01);
  - measured mile (window unimpacted vs impacted, LoP MH);
  - unit rate vs norm (hanya bila ada kuantitas);
  - tabel MH EVM K1 per CA (lensa c);
  - forecast overrun MH → dampak EAC_MH dan catatan bearer.

**7. Risk** (`#/risk`, cost view)
- **KPI:** open risks, EMV, P50, P80, headroom, adequacy @P80, shortfall.
- **Chart:**
  - tornado top 10;
  - distribusi MC (histogram + CDF dengan marker P50/P80);
  - EMV trend 12 bulan.
- **Tabel risiko:** p (D-08), min/ML/max, EMV, status, "in EAC?" (funnel).
- **Matriks 5 × 5:** ramp sequential.

**8. Impact summary** (`#/impact`, as of 20 Nov)
- **Ringkasan eksekutif otomatis (3–5 kalimat, berbasis template, angka dari field terhitung):**
  1. net slip first gas & sail-away dan perubahannya vs minggu lalu;
  2. dampak USD Company-borne (in EAC / di luar EAC);
  3. rentang LD dan pemakaian cap;
  4. dua driver teratas;
  5. status recovery dan keputusan yang dibutuhkan.
- **Strip milestone** (float-out, MC, sail-away, RFSU, first gas): baseline vs forecast, net slip, TF.
- **Satu tabel dampak** — baris event (E01–E08 bila ada pemetaan E-code), VO, trend, realised risk. Kolom:
  - tipe/ID, judul, kontrak, status, tanggal;
  - bearer, kelas entitlement;
  - hari isolated per milestone (float-out / MC / sail-away / RFSU / first gas);
  - USD Company;
  - in EAC? (langkah);
  - recovery cost, standby kontrak lain, LD exposure;
  - link;
  - as-of.

  Ditambah: baris net slip per milestone dan catatan "isolated days are not additive".
- **Chart dampak kumulatif:**
  - USD per sumber, step line bertumpuk;
  - net slip per milestone mingguan dari riwayat snapshot;
  - kedua chart terpisah.
- **Bridge 30 Oct → 20 Nov:** item baru / berubah / ditutup.
- **Panel skenario LD.**

### 11.4 Patch P6

- Sisa contingency di Executive dihitung per cost cut-off, dengan tooltip untuk pergerakan sesudah cut-off (X-07).
- Halaman Reports memuat lima paket laporan P7.

---

## 12. Laporan (Excel + PDF)

| Laporan | As of | Isi |
|---|---|---|
| Monthly Cost Report | 31 Oct 2026 | 1. Sign-off<br>2. Executive summary<br>3. Cost summary per kontrak<br>4. Contingency & adequacy<br>5. Waterfall<br>6. EAC movement bridge<br>7. EAC trend 12 bulan<br>8. Change summary<br>9. Risk<br>10. Cash flow ringkas<br>11. After cut-off<br>12. DQ notes<br>13. Lampiran per CA |
| EVM Report | USD 31 Oct · MH 20 Nov | 1. Executive summary<br>2. Ringkasan tiga lensa<br>3. Kurva<br>4. Tabel per contract/facility/CA<br>5. VAR (semua yang wajib)<br>6. EAC & TCPI (uji rentang)<br>7. Trend 12 bulan<br>8. Earned Schedule<br>9. Method notes<br>10. DQ |
| Impact Summary | 20 Nov 2026 | 1. Executive summary<br>2. Milestone<br>3. Tabel dampak<br>4. Skenario LD<br>5. Standby & recovery<br>6. Bridge 30 Oct → 20 Nov<br>7. Chart kumulatif |
| Cash Flow Forecast | 31 Oct 2026 | 1. Plan vs actual<br>2. IPC<br>3. Forecast 24 bulan<br>4. Asumsi syarat pembayaran |
| Manpower & Productivity Update | 20 Nov 2026 | 1. Histogram<br>2. Peak & trend<br>3. POB<br>4. PI<br>5. Measured mile<br>6. LoP<br>7. MH EVM K1<br>8. Dampak MH EAC |

Format mengikuti §3.8. Angka di Excel, PDF, dan layar harus sama dengan `golden_P7.json`.

---

## 13. KPI

KPI berikut harus dipertahankan dengan ID dan definisi yang sama seperti di hub P6:

| ID | KPI | Lensa · cut-off | RAG |
|---|---|---|---|
| K-SCH-01 / 02 / 03 | Planned % / Actual % / Variance pp | progres · 20 Nov | `rag.prog` |
| K-SCH-04 | SPI (progress) | progres · 20 Nov | `rag.idx` |
| K-SCH-05 | SV USD (progress) | progres · 20 Nov | diverging |
| K-SCH-07 | Critical activities | 20 Nov | `rag.crit` |
| K-SCH-09 | Delay days (completion milestone) | 20 Nov | `rag.delay` |
| K-EVM-08 | CPI = Σ EV ÷ Σ AC | b · 31 Oct | `rag.idx` |
| K-EVM-11 | EAC official | a/b · 31 Oct | – |
| K-EVM-16 | VAC (PMB) = BAC − EAC | 31 Oct | `rag.vac` (VAC ÷ BAC) |
| K-CST-07 | EAC vs AFE = (EAC − AFE) ÷ AFE | a · 31 Oct | `rag.afe` |
| K-MPW-01 / 03 | Manpower vs plan / Direct–indirect | 20 Nov | `rag.mpw` / P6 |
| K-PRD-01 / 02 | PI cumulative / PI 4-week | c · 20 Nov | P6 PI rule |

KPI baru — ID diambil dari nomor berikutnya yang kosong di kamus P1/P2 (keluarga K-EVM / K-CST / K-CHG / K-CF / K-RSK / K-IMP / K-MPW / K-PRD; tanpa kata "P7"):

| KPI | RAG |
|---|---|
| SPI (cost) | `rag.idx` |
| SPI(t) | `rag.idx` |
| SV / CV USD & % | diverging |
| TCPI-BAC / TCPI-EAC | TCPI − CPI ≤ 0.05 / 0.10 |
| IEAC(t) finish vs CPM | – |
| Headroom | – |
| Unfunded overrun | – |
| Contingency remaining & drawdown % vs progress | `rag.cont` |
| Adequacy @P80 | §8.5 |
| AFE supplement @P80 | – |
| Certification gap | – |
| Pending VO value & % AFE | – |
| VO aging > 90 d | – |
| SPI_MH | – |
| MH EAC overrun % | – |
| LoP MH | – |
| Net slip per key milestone | `rag.delay` |
| Company-borne impact (in / out of EAC) | – |
| LD exposure range & % cap | – |
| VAR compliance (CA dengan VAR ÷ CA wajib) | 100 % = ok |

---

## 14. Output, struktur folder, `evm_calc.js`

```
P7_Cost_EVM/
├─ hub/ADH_PMIS_Hub_P7.html          single file < 1000 KB; API_URL line identical to P6
├─ lib/evm_calc.js                   pure functions, UMD (window.EVM / module.exports), no DOM
├─ tests/evm_calc.test.js            node, no dependencies: W1–W8 + edge cases
├─ tests/golden_P7.json              expected values: CA / facility / contract / project × lens × cut-off
├─ templates/                        5 × .xlsx (README, data, formulas, Checks)
├─ samples/                          P7_EVM_Report_2026-10.pdf · P7_Impact_Summary_2026-11-20.pdf
├─ data/derived/  data/supplement/   CSV + README (rule, seed, parameters)
└─ docs/                             Cost_EVM_Methodology_P7.md · HANDOFF_P7.md · P7_Recon_Report.md · P7_DQ_Log.md
```

**API `evm_calc.js`** (minimal):

```js
basic({ bac, pv, ev, ac })
eac({ bac, pv, ev, ac, etcCam })        // eac1..4, etc, vac, tcpiBac, tcpiEac, flags
es(pvCum[], ev, at, pd)                 // es, svt, spit, ieact
rollup(rows, keys)                      // sums + recomputed indices
contractValue({ aca, vos, cutoff })     // cv, ub
certification({ evB, certified })       // gap, accrual, acB, cpiB
waterfall({ base, steps, eac })         // bars, residual (closes to 0)
contingency({ ledger, cutoff, afe, cb, eac, p80 })
mc({ risks, iterations, seed })         // emv, mean, p50, p80, tornado
ld({ days, rate, capPct, basis })       // ld, capped, capDays
varCheck({ m, thresholds })             // required, triggers
measuredMile({ unimpacted, impacted })  // piU, expected, lop
```

RAG di-wrap dari `H.calc.rag` (ambang sama).

**Dokumen:**
- **Methodology** (struktur 6 poin):
  - semua rumus, aturan D/S, parameter, lineage per KPI, governance, DQ;
  - **DAX setara** untuk measure inti, supaya Power BI dan hub menghitung angka yang sama.
- **HANDOFF_P7** (format P5/P6):
  - Status, Deliverables, Keputusan & asumsi, Batasan, Tindakan pengguna, Carry-over ke P8;
  - **checklist integrasi kode** untuk dirapikan di Claude Code: titik sisip di A2, fungsi baru, token baru, patch P6, tab dataset baru.

---

## 15. Protokol bertahap (berhenti di setiap checkpoint)

| Stage | Output | Checkpoint |
|---|---|---|
| **0 · Intake & profiling** (tanpa kode hub) | • brief 6 poin<br>• inventaris lampiran (cek versi hub v1.4 dan keberadaan baris API_URL tanpa mencetaknya)<br>• tabel pemetaan §5.2 dan profil data<br>• inventaris cut-off (record sesudah 31 Oct per tabel)<br>• hasil cepat R-01..R-08 & X-01..X-10<br>• gap + perlakuan (D/S/Ask)<br>• tabel parameter §6<br>• pemetaan E-code bila ada | user konfirmasi parameter, sumber EV, gap |
| **1 · Model, measures, kalkulator** | • model kanonik (ERD teks/mermaid)<br>• katalog measure (ID, lensa, cut-off, rumus, sumber, RAG, format)<br>• DAX setara<br>• `evm_calc.js` + test dijalankan (tampilkan hasil) | test lulus |
| **2 · Recompute & reconcile** | • `golden_P7.json`<br>• laporan rekonsiliasi R/X<br>• ≤ 10 temuan utama (angka, dampak, rekomendasi)<br>• penjelasan EAC resmi per kontrak<br>• waterfall tertutup<br>• daftar dan draft VAR<br>• angka Impact Summary | user setuju angka |
| **3a · Spesifikasi halaman** | per halaman: tujuan, baris layout, komponen, interaksi, state, mobile, ilustrasi, export | user setuju spec |
| **3b · Build hub** | • hub P7 + daftar perubahan<br>• cek build gates §3.9<br>• cocokkan dengan golden | gates lulus |
| **4 · Laporan** | 5 template .xlsx + 2 PDF contoh, dicocokkan dengan golden | angka identik |
| **5 · Dokumen & paket** | • Methodology<br>• HANDOFF_P7<br>• hasil checklist §17<br>• zip `P7_Cost_EVM.zip` | selesai |

Jika user tidak menjawab pertanyaan, lanjutkan dengan default yang sudah disebutkan dan catat di HANDOFF.

---

## 16. Protokol analisis di chat (berlaku sesudah P7)

**Format jawaban analisis:**
1. Jawaban singkat (angka kunci + lensa + as-of).
2. Bukti: tabel kecil dengan sumber, filter, dan cut-off.
3. Perhitungan.
4. Dampak (USD, hari, milestone, bearer).
5. Rekomendasi + owner + due date.
6. Caveat (DQ / provenance).

**Perintah:**

| Perintah | Hasil |
|---|---|
| `/status` | Ringkasan project dua cut-off (tiga lensa + impact) |
| `/contract K1` | Kontrak: tiga lensa, EAC, VO, risk, milestone |
| `/ca CA-K1-F20-C` | Lembar CA lengkap + VAR |
| `/var [K1]` | Daftar VAR wajib dan statusnya |
| `/eac [scope]` | Set EAC + uji kewajaran + EAC resmi |
| `/bridge eac 2026-09 2026-10` | Pergerakan EAC per driver |
| `/waterfall [scope]` | AFE → EAC dengan residual |
| `/contingency` | Ledger, headroom, adequacy @P80 |
| `/impact [MS-K1-13 \| K1-EV-005 \| K2]` | Dampak per milestone / event / kontrak |
| `/ld` | Skenario LD K1 |
| `/cash [K1]` | IPC, cash flow, forecast |
| `/mh [K1 \| CA]` | MH EVM, PI, measured mile |
| `/risk [top 10]` | P50/P80, tornado, funnel |
| `/recon` | Jalankan ulang R/X |
| `/dq` | DQ log |
| `/explain K-EVM-08` | Definisi, rumus, lineage, contoh |

---

## 17. Kriteria lulus

**Data & kalkulasi:**
1. Setiap angka EVM (USD & MH) dapat dihitung ulang dari dataset dengan **selisih 0** (toleransi §5.6): golden = hub = Excel = PDF.
2. Roll-up CA → Facility → Contract → Project konsisten (jumlah; indeks dari jumlah; baris UB menutup ke CV).
3. Waterfall AFE → EAC **tertutup tanpa selisih**, dengan residual eksplisit dan dijelaskan.
4. **Setiap CA di luar ambang memiliki VAR** (USD; MH untuk K1).
5. Dua cut-off tidak pernah tercampur (R-14).
6. Single counting terpenuhi: item EAC dikeluarkan dari exposure risiko.
7. Semua nilai Derived / Synthetic / Assumption berlabel.
8. KPI bersama P6 identik.

**Desain:**

9. Token Tideline saja dan semantik chart §3.3:
   - tidak ada USD dan MH di satu sumbu;
   - dual-axis hanya untuk S-curve klasik.
10. Grid rapi (§3.6), maksimal 2 KPI strip; light/dark, keyboard, aria, reduced-motion, dan print OK; phone ≤ 900 px tanpa scroll samping.

**Build:**

11. Build gates §3.9 lulus; unit test lulus; route P6 utuh.

---

## Lampiran A — Acuan dari fixture uji P6

Fixture ini sintetis, dikalibrasi ke struktur dataset proyek. Jika dataset lampiran A4 berbeda, angka di sini hanya contoh: jangan dipaksakan sama, laporkan perbedaannya di Stage 0.

**EVM USD pada 31 Oct 2026** (`fact_evm_monthly`, USD M):

| Scope | BAC | PV | EV | AC | SV | CV | SPI | CPI | EAC of record |
|---|---|---|---|---|---|---|---|---|---|
| K0 | 220.0 | 111.35 | 111.21 | 124.95 | −0.14 | −13.74 | 0.9988 | 0.8900 | 260.0 |
| K1 | 2,650.0 | 1,820.25 | 1,561.85 | 1,581.07 | −258.40 | −19.22 | 0.8580 | 0.9878 | 2,890.0 |
| K2 | 1,180.0 | 406.40 | 387.71 | 387.71 | −18.69 | 0.00 | 0.9540 | 1.0000 | 1,275.0 |
| K3 | 460.0 | 178.68 | 182.93 | 182.93 | +4.25 | 0.00 | 1.0238 | 1.0000 | 480.0 |
| K4 | 390.0 | 115.42 | 127.22 | 127.22 | +11.79 | 0.00 | 1.1022 | 1.0000 | 425.0 |
| K5 | 980.0 | 275.06 | 260.72 | 286.30 | −14.34 | −25.58 | 0.9479 | 0.9107 | 1,140.0 |
| **Project** | **5,880.0** | **2,907.17** | **2,631.64** | **2,690.19** | **−275.53** | **−58.55** | **0.9052** | **0.9782** | **6,470.0** |

- CPI project 0.97824 = snapshot K-EVM-08 mulai 6 Nov. Snapshot 30 Oct masih memuat nilai September (0.98064).
- VAC (PMB) = −590.0.
- EAC vs AFE = +4.35 % (warn).
- Headroom = −270.0, artinya AFE sudah terlampaui oleh EAC.

**Contingency, VO, trend, risiko:**
- **Contingency:**
  - initial 320.0; drawdown 218.1 (68.2 %);
  - saldo **101.9 pada 31 Oct**; 102.4 pada 20 Nov setelah RETURN +0.5 (K3, 13 Nov, sesudah cut-off);
  - CB = 6,098.1; unfunded overrun = 371.9.
- **VO approved:** 134.6 (K1 42.6, K2 35.0, K3 12.0, K4 25.0, K5 20.0); **belum ada BCR** → UB.
- **VO pending:** 92.4 claimed, termasuk K1-VO-010 (8.1, diajukan 2 Nov) → **84.3 per 31 Oct**. VO rejected 13.6.
- **Trend per 31 Oct:** K3-TR-004 4.0, K4-TR-004 5.0, K5-TR-004 30.0 (p = 0.5). Sesudah cut-off: K1-TR-019 1.5 (6 Nov), K2-TR-006 −0.8 (12 Nov).
- **Risiko per 31 Oct:** 24 risiko (12 OPEN, 10 MITIGATING, 2 CLOSED); EMV terbuka 209.3; EMV = p × ML dengan p = 0.2 × `p_score`.

**Milestone K1 (UP2026_11), selisih hari kalender vs baseline:**

| Milestone | Status / forecast | Selisih |
|---|---|---|
| Float-out | tercapai 19 May 2026 | +29 |
| MC at yard | fc 3 Jan 2028 | +95 |
| Sail-away | fc 9 Mar 2028 | +115 |
| RFSU | fc 20 Oct 2028 | +80 |
| First gas / WTO | fc 15 Nov 2028 (TF −75 wd) | +75 |

- Slip menyusut 40 hari antara sail-away dan first gas. Asumsi kompresi offshore ini perlu diuji (lihat RA-K1-010 yang masih PROPOSED, 21 hari).
- LD bila 75 hari seluruhnya culpable = 99.4 M (cap 265 M).

**Hasil uji yang perlu dijelaskan:**
- **X-01:** EV progres fisik (LOCF 30 Oct) ≠ EV CA bulanan pada 166 dari 168 CA-bulan (enam bulan terakhir). Selisih terbesar USD 269.8 M (CA-K1-F20-C).
- **X-02:** PV mingguan kumulatif s/d 30 Oct vs PV bulanan kumulatif berbeda hingga USD 278 M (CA-K1-F20-C). R-03 tetap lulus (total = BAC).
- **X-03:** EAC berlabel CPI ≠ BAC ÷ CPI. Contoh: CA-K1-F10-E 57.16 vs 40.36; CA-K1-F20-C (BOTTOM_UP) 532.2 < BAC 885.0.
- **X-04:** seri produktivitas K1 baru dimulai 22 May 2026 (27 minggu), sedangkan `actual_mh_cum` mencakup histori sebelumnya. Selisih 4-wk vs cum hingga 99k MH → BAC_MH perlu diminta (S-02).
- **X-05:** `probability_pct` berisi 0.5–0.7 (pecahan).
- **X-07:** Executive P6 memakai saldo contingency per data date (102.4), sedangkan EAC per cost cut-off.
- **Lulus:** R-01, R-02, R-03, R-04 (≤ 0.05 USD), R-05 (PMB-0 konstan), R-07, R-08 (ledger 320.0 → 102.4 konsisten).

## Lampiran B — Aturan RAG hub (`H.calc.rag`, jangan didefinisikan ulang)

| Aturan | Ambang |
|---|---|
| `idx` | ≥ 0.95 ok, ≥ 0.90 warn, else crit |
| `prog(a, p)` | ≥ 0.95p ok, ≥ 0.90p warn |
| `slip` (hari) | ≤ 0 ok, ≤ 30 warn |
| `delay` | ≤ 0 ok, ≤ 14 warn |
| `tfc` | > 10 ok, ≥ 0 warn |
| `afe` (EAC vs AFE) | ≤ 0 ok, ≤ 0.05 warn |
| `vac` (VAC ÷ BAC) | ≥ −0.02 ok, ≥ −0.05 warn |
| `crit` | ≤ 0.10 ok, ≤ 0.20 warn |
| `mpw` | ≥ 0.95 ok, ≥ 0.85 warn |
| `wgt` | ≤ 0.95 ok, ≤ 0.97 warn |
| `trir` | ≤ 0.5 ok, ≤ 1 warn |
| `cont(d, p)` | drawdown ≤ progres + 0.10 ok, ≤ + 0.20 warn |
| `tf` | < 0 crit, ≤ 10 warn, > 10 ok |
