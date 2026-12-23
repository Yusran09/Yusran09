# Catatan rilis 1.8 – Model 3D, warna, dan halaman satu layar

Dasar: hub P8 yang sudah di-screening. Angka, rumus, dan koneksi ke Web App tidak berubah.

## Baru di 1.8

### 1. Model 3D (menu Overview › 3D model)

| Bagian | Sekarang |
|---|---|
| Gambar kapal | Seperti gambar general arrangement: garis tegas, hull grafit dengan garis air, crane dan pipa kuning. Cahaya berkilau dan warna gradasi dihapus |
| Arti isi model | Padat = sudah terpasang · arsir merah = seharusnya sudah terpasang menurut plan · putih bergaris = belum waktunya |
| Nama area | Ada angka dan batang progress, dan ikut mode warna: di Delay tampil hari, di SPI tampil SPI |
| Keterangan warna di bawah model | Ada angkanya. Klik satu warna → hanya kelompok itu yang tampil, klik lagi → semua |
| Panel kanan | Actual dan selisih plan per area. Klik judul kolom → urut dari yang terburuk |
| Kubus arah di kanan atas | Klik Bow, Stern, Port, Stbd, atau Top untuk memutar kapal |
| Strip jadwal di bawah | Geser pegangan kuning untuk melihat kapal di tanggal lain; ▷ memutar jadwal; Forecast atau Baseline |

Yang tetap: klik objek → progress-nya muncul; klik data → zoom ke bangunannya; Save picture dan cetak.

### 2. Warna

Warnanya diambil dari cat kapal, dan setiap warna punya satu tugas:

| Warna | Dipakai untuk |
|---|---|
| Abu primer dan putih | Halaman dan kartu |
| Grafit | Teks, menu, tombol utama, dan "Actual" di semua grafik |
| Kuning crane | Hanya "posisi Anda" dan "terpilih" |
| Merah, amber, hijau | Hanya status, selalu dengan simbol dan teks |
| 8 warna grafik, urutan tetap | Fase, disiplin, kontrak |

Tanpa biru. Kontras diukur otomatis di mode terang dan gelap setiap kali build. Untuk mengganti warna cukup ubah `src/palette.css`, lalu build ulang.

### 3. Halaman

- Section pertama setiap halaman = angka utama + grafik utama, pas satu layar di 1920×917 dan di laptop 1536×730.
- 21 halaman, 93 section (sebelumnya 104, karena grafik utama sekarang menyatu dengan angkanya).
- Semua kotak angka punya susunan yang sama: nama, angka, status, keterangan. Angkanya sejajar dalam satu baris.
- Nama tabel database (`fact_…`, `dim_…`) dan nomor aturan (`R-…`, `K-…`) tidak lagi muncul di judul dan tombol. Penjelasannya tetap ada saat angka disorot.
- Di laptop dan HP, filter dilipat di tombol **Filters**.
- Baris baru di Weekly input tidak langsung merah sebelum diisi.
- Halaman login lebih tenang: satu warna judul, latar polos, tanpa slogan.

### 4. Cetak dan PDF

- Semua halaman tercetak di A4 landscape dengan semua kolom tabel terlihat.
- Tabel panjang tercetak 60 baris pertama dengan catatan jumlah barisnya; isi lengkap ada di export Excel. Schedule Health turun dari 68 halaman menjadi 11.

## Isi rilis 1.7

- Model dibangun dari data setiap kali halaman dibuka, jadi tidak ada file 3D terpisah: hull per zona dan block, turret dan mooring, living quarters, modul topsides, pipe rack, flare, crane; juga subsea, sumur, pipa ekspor, ORF, dan LNG train. Bentuknya skematik untuk analisis progress, bukan model desain.
- 7 mode warna: Construction, Progress, SPI, Delay, Float, Weight, Discipline.
- Ikon kubus di baris tabel dan "View in 3D" di drawer langsung zoom ke objeknya.
- Link bisa langsung ke section, misalnya `#/progress?s=variance-table`. Tombol Back, filter, dan ganti kontrak tidak mengubah section yang dibuka. Cetak dan PDF tetap memuat semua section.
- Sejak 1.7.1 model digambar oleh prosesor, tanpa kartu grafis (WebGL). Saat digerakkan gambarnya sedikit lebih kasar supaya lancar, lalu tajam begitu berhenti.

## Hasil uji

Diuji di file final, dengan data sintetis:

| Yang diuji | Hasil |
|---|---|
| Gerbang mutu saat build | 40 dari 40 lolos |
| Perilaku model 3D: mouse, sentuh, keyboard, cetak, warna, jadwal, browser tanpa kartu grafis, browser yang bermasalah | 13 bagian uji, semua lolos |
| Perilaku section: tombol, link, filter, cetak, HP | 4 bagian uji, semua lolos |
| Semua section di layar 1920×917 dan 1536×730 | Pas satu layar, tanpa scrollbar |
| Angka di 22 halaman, dibandingkan dengan 1.7.1 | Sama semua; hanya kata yang berubah |
| Kecepatan model 3D di mesin uji tanpa kartu grafis | 27 gambar per detik saat jadwal diputar, 35 saat kapal diputar, dan tidak menggambar lagi saat diam |
| Koneksi ke Web App | Baris alamat identik dengan hub P8 |

## Yang perlu dicek dengan data asli

Pengujian memakai data sintetis dengan kode proyek. Setelah dipasang, cek empat hal ini:

1. Semua modul dan equipment muncul di posisi yang masuk akal. Kalau nama modul di data asli sangat berbeda, bentuk equipment-nya bisa memakai bentuk umum.
2. Tag equipment dibaca dari daftar tag; tag dengan huruf di luar pola umum tidak digambar.
3. Draft surat di Recovery plan memakai nomor surat dari Web App; pastikan nomornya tampil.
4. Total progress di Model 3D sama dengan Executive Summary dan tabel variance. Kartu di halaman Progress memakai budget work package, bukan jumlah budget activity. Kalau angkanya berbeda sedikit, berarti kedua budget itu belum sama di data.
