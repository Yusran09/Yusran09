# P7 Cost & EVM layer – Catatan Screening

**File rilis:** `ADH_PMIS_Hub_P7.html` (805,9 KB, core 1.5)
**Input:** hub P7 hasil chat, dari prompt `docs/P7_Prompt_Cost_EVM_Impact_Tideline.md`
**Perbaikan:** 110 edit teks di `tools/p7_fix.py`. Setiap edit harus menemukan teksnya sebanyak yang diharapkan; kalau tidak, build berhenti.

Hal yang tetap sama:
- Baris `API_URL` dan blok settings identik byte-per-byte dengan input.
- Logika data dan KPI halaman P6 tidak disentuh.

Kode sumber yang bisa dibaca ada di `src/`:
- commit `115db52` berisi kode asli dari chat;
- commit berikutnya berisi hasil screening;
- `git diff 115db52 -- pmis-hub-p7/src` menampilkan setiap perubahan.

## Standar acuan

- **Tideline 1.4**:
  - warna hanya lewat token;
  - tabel mengikuti tabel kit;
  - grid 12 kolom;
  - label UI berbahasa Inggris, tanpa ID aturan dan tanpa kata pengembangan (demo, mock, placeholder, dan sejenisnya).
- **P7**:
  - cut-off biaya dan data date tidak dicampur dalam satu rasio;
  - indeks EVM dihitung dari jumlah (roll-up), tidak dirata-rata;
  - RAG SPI/CPI: ≥ 0,95 on track, 0,90–0,95 at risk, < 0,90 critical;
  - RAG delay: ≤ 0 hari hijau, ≤ 14 hari kuning, > 14 hari merah.

## 1. Temuan dan perbaikan

### 1.1 Pemuatan data

**Temuan.** Satu tabel atau kolom yang tidak ada di Web App (error `VALIDATION` "unknown table" atau "unknown column") menggagalkan seluruh model. Akibatnya semua halaman P7 error.

**Perbaikan.** Tabel yang tidak ada ditandai *missing*, dan kartunya menampilkan "Data not available – <tabel>". Jika sebuah kolom tidak ada, tabel dibaca ulang tanpa daftar kolom, dan kolom yang tidak ada dibiarkan kosong. Bagian lain halaman tetap tampil.

### 1.2 Engine

| Temuan | Perbaikan |
|---|---|
| Sumber commitment berisi ID aturan: "ACA + approved VO (D-06)" dan "fact_commitment (PO / service orders)". | Menjadi "ACA + approved VO" dan "Purchase and service orders". |
| Dua driver EAC teratas diambil per baris, sehingga satu VO atau klaim yang terpecah bisa muncul dua kali. | Driver dijumlahkan per referensi dulu, baru diurutkan. |
| Angka "linked … M in EAC" tidak dibulatkan. | Dibulatkan ke 1 desimal. |
| Uji label metode EAC "CPI" hanya menghitung jumlah CA. | EAC dibandingkan dengan BAC ÷ CPI. CA yang selisihnya > 5 % didaftar untuk dikonfirmasi CAM. |
| Batas retensi di-hard-code 5 % ACA. | Dibaca dari `dim_contract.retention_limit_usd`. |
| Lensa MH tanpa anggaran MH tampil sebagai angka nol. | Tampil "not available". |

### 1.3 Tabel

**Gaya tabel.** Tabel laporan dan kartu (`p7-rtbl`) berbeda dari tabel kit: header berwarna primary, font 12 dan angka mono. Sekarang tabel itu disamakan dengan kit:
- header sticky `surface-3`;
- font 13;
- angka tabular;
- garis hairline.

**Kode enum.** Kode mentah tampil sebagai teks biasa, misalnya `ON_HOLD` menjadi "On hold" dan `APPROVED` di kolom Status menjadi "Approved". Akronim (VO, EOT, LD, CPI, LSTK, dan lainnya) tetap ditulis kapital.

**Pembungkusan dan satuan:**
- Kolom teks panjang membungkus, yaitu Title, Description, Cause, Driver, Recover from dan sejenisnya.
- ID, tanggal dan angka tetap satu baris.
- Satuan di header tidak terpisah dari kata sebelumnya ("USD M", "% cap", "Planned d").
- Label lensa MH ditulis biasa: `BAC_MH` menjadi "BAC (MH)" (50 tempat).

**VAR.** Halaman EVM sebelumnya menumpuk semua draf VAR yang panjang. Sekarang halaman itu menampilkan register VAR ringkas (satu baris per draf), dan draf lengkapnya ada di panel "Show N VAR drafts". Laporan EVM juga mendapat register ringkas ini.

### 1.4 Payment terms (Cash flow)

**Temuan.** Advance 10 %, retensi 5 % dan batas retensi 5 % ACA di-hard-code, padahal label kartunya "From dim_contract".

**Perbaikan.** Tarif efektif dihitung dari register IPC sampai cut-off biaya:
- advance = Σ baris advance ÷ ACA;
- retensi = Σ retensi ÷ Σ gross certified;
- batas retensi diambil dari `dim_contract`;
- bentuk kontrak ditampilkan bila ada;
- tabel mengikuti filter kontrak.

### 1.5 Grafik

- **Sumbu:** sumbu Y empat langkah dengan angka bulat dan desimal yang seragam. Ini berlaku untuk S-curve cash flow, kolom bertumpuk, S-curve control account dan Monte Carlo.
- **Label sumbu X:** dijarangkan menurut lebar label sehingga tidak bertabrakan.
- **Chip cut-off:** lebarnya mengikuti teksnya.
- **Waterfall EAC:**
  - nilai AFE dipindah ke legenda sehingga tidak menabrak batang pertama;
  - label nilai mudah dibaca;
  - di ponsel label sumbu dimiringkan.
- **Warna tren EMV risiko:** memakai warna seri `c3`. Sebelumnya tren ini memakai peran `eac`, yang khusus untuk EAC.

### 1.6 Report packs

**Format:**
- Baris base dan total di waterfall tidak diberi tanda ±.
- Teks enum di sel laporan ditulis biasa.
- Atribusi hari EC/EN/NE memakai 1 desimal; sebelumnya memakai format indeks.

**Tanggal dan legenda:**
- Tanggal di judul bridge diformat.
- Label sumber dan milestone di legenda ditulis biasa.

**Catatan kualitas data:**
- Sebelumnya: kalimat tetap, misalnya "no CPI-labelled control account" dan "PMB-0 only, no BCR log", ditambah ID aturan X-03…X-10 dan D-09.
- Sekarang: catatan disusun dari data. Hanya kalimat yang datanya ada yang muncul, lengkap dengan versi PMB dari data dan hasil uji label CPI.

**Payment terms:** asumsi tetap 10 %/5 % diganti dengan tabel tarif efektif, ditambah catatan FIDIC 2017 (14.2, 14.7/14.8 dan 14.9).

**Bagian dan aturan:**
- "Standby & recovery" dipecah menjadi "Standby & knock-on" (dengan kolom Milestone) dan "Recovery & acceleration".
- Aturan kontinjensi yang ditulis dengan kode mentah ("INITIAL txn", "DRAWDOWN txns", "RETURN txns") menjadi "Initial transaction", "Drawdown transactions ≤ cut-off" dan "Return transactions".

### 1.7 Teks di halaman

**ID aturan dan catatan build.** ID ini dihapus dari teks yang dilihat pengguna: D-01, D-03…D-07, D-09…D-11, R-07, S-01 dan X-10. Contohnya, "EV of record = fact_evm_monthly (PMB-0, D-01)" menjadi "… on the current PMB".

**Catatan yang hanya benar untuk data uji.** Catatan ini diganti dengan teks dari data atau dihapus:
- "PMB-0 is the only budget version; no BCR log"
- "VAR history: no VAR register…"
- "one impact snapshot in the dataset"
- "Generated from computed fields (template)"

**Tooltip RAG.** Sebelumnya menyebut nama fungsi (`rag.idx`, `rag.delay`). Sekarang menulis ambangnya:
- SPI/CPI: "≥ 0.95 on track, 0.90–0.95 at risk, < 0.90 critical";
- delay: "Green ≤ 0 d · amber ≤ 14 d".

**Probabilitas.** "probability as a fraction" menjadi "probability p", dan nilainya ditampilkan dalam % di semua tempat.

### 1.8 Tata letak (polish akhir)

**Tabel kecil yang terpotong di desktop 1440 px.** Kolom Flag di Claims & EOT, kolom Total di bridge EAC dan kolom EAC di Cost by contract tersembunyi. Perbaikannya:
- **Claims & EOT** disusun ulang:
  - Claim, dengan milestone sebagai teks kecil;
  - Status, dengan tahap sebagai teks kecil;
  - EOT claimed dan EOT determined dalam hari;
  - Cost claimed dan Cost determined dalam USD M;
  - "Next deadline": Time-barred, Passed atau Due in N d, dengan RAG dan tanggal "Agree/Determine by".
- **Bridge EAC:** kolom Driver membungkus, sedangkan kolom kontrak dan Total dibuat ramping.
- **Tabel after-cut-off:** tipe ditulis sebagai teks kecil di bawah Record, dan kolom Type dihapus.

**Impact:**
- Bridge disusun bertumpuk.
- Kartu LD memakai `s-5 l-12`, sehingga di tablet tidak ada setengah baris kosong.
- Kartu Standby memakai `s-7`, dan ref ditampilkan sebagai teks kecil di bawah Item.
- Kartu milestone memakai "Δ vs prev", dengan subjudul "Δ vs prev = change since the update of <tanggal>".
- Catatan "Slip shrinks…" hanya muncul bila slip first gas lebih kecil dari slip sail-away. Sebelumnya catatan ini selalu tampil.

**Teks kecil di sel RAG** tidak lagi tebal.

## 2. Perubahan P7 pada blok P6 (diperiksa, dipertahankan)

Screening tidak menyentuh blok-blok ini.

**Core 1.4 → 1.5:**
- **Kontinjensi:** saldo dihitung pada cut-off biaya, dengan tambahan `asof` dan `after` (pergerakan setelah cut-off).
- **Navigasi "Cost & contract" dan "Risk":** sekarang berisi halaman nyata, yaitu Cost summary, EVM, Cash flow, Change & trend, Impact summary dan Risk – Cost View.
- **Judul rute:** ditambah "Control account".

**Tideline 1.4:** ditambah bingkai ilustrasi untuk halaman cost, evm, ca, cashflow, change dan risk.

**Executive:** catatan KPI kontinjensi menjadi "Ledger balance at cost cut-off <tanggal> · movement after cut-off …".

**Reports:** paket laporan boleh punya tampilan sendiri (`view`), dan paket laporan P7 memakainya.

## 3. Verifikasi

| Uji | Cakupan | Hasil |
|---|---|---|
| Build dari repo (`tools/build.sh`) | input hub asli dari chat | Byte-identik dengan file yang dikirim; `src/` tidak berubah |
| Release gates (`tools/p7_gates.py`) | 8 gate | Semua PASS. Input asli gagal di gate ID aturan (D-06, X-10, D-09, D-01, S-01). |
| `node --check` | semua blok script dan modul | 0 gagal |
| Engine di Node (`tools/run_engine.js`) | data uji P7 | Model sama dengan referensi hasil perbaikan |
| Render semua rute, sebelum polish akhir | 27 rute × 3 mode = 81 render | 0 error console |
| Render rute P7, setelah polish akhir | 15 rute × 3 mode + 6 rute × 3 mode | 0 error console; tidak ada temuan baru |
| Tabel terpotong (`tools/p7_clip.py`) | cost dan impact pada 1440 px dan 1100 px | Tidak ada tabel kecil P7 yang terpotong |
| Mock ketat + data set P5/P6 tanpa tabel P7 | cost, evm, cashflow, change, risk, impact, executive | Semua tampil dengan 0 error. Kartu yang butuh tabel yang tidak ada menampilkan "Data not available". |
| Token dan warna | CSS, layer dan modul P7 | 0 token tak terdefinisi, 0 literal warna |
| Ukuran | file rilis | 805,9 KB (< 1000 KB) |

## 4. Batasan yang diketahui

**Sengaja dibiarkan:**
- **Register kit** (Control accounts, VO log, Trend, Risk, Impact, IPC) tetap bergulir horizontal dengan kolom pertama sticky, sesuai standar tabel kit.
- **"Cost by contract and owner cost"** masih bergulir ±98 px pada 1440 px bila sidebar terbuka, karena tabel ini punya 12 kolom angka.
- **Kode lokasi manpower** (OFFSHORE, ONSHORE, YARD) tetap mentah, sama seperti di P6.

**Bergantung pada Web App:**
- **Cash flow** butuh `fact_ipc_payment`; tanpa tabel itu seluruh halaman menampilkan "Data not available – fact_ipc_payment".
- **EVM** butuh `fact_productivity` untuk bagian produktivitas.
- Web App perlu menyediakan tabel-tabel P7. Daftarnya ada di README.

**Di luar cakupan P7:**
- ID aturan masih ada di komentar kode (D-03, D-07, D-11, §9, Appendix B), tetapi tidak terlihat pengguna.
- KPI produktivitas melebar +6/+7 px pada data uji. Ini berasal dari P6, bukan P7.
- Data uji dari `tools/p7_testdata.py` hanya untuk uji tampilan, jadi angkanya tidak bermakna.
