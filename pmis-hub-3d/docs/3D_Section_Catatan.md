# Catatan rilis 1.7.1 – Model 3D dan tombol section

Dasar: hub P8 yang sudah di-screening. Angka, rumus, dan koneksi ke Web App tidak berubah.

## Baru di 1.7.1: model selalu tampil

- **Gejala:** halaman 3D model terbuka, tetapi area modelnya putih dengan ikon gambar rusak.
- **Penyebab:** rilis 1.7 menggambar model lewat kartu grafis (WebGL). Gejala yang sama muncul di pengujian saat proses grafis browser berhenti: Chrome memulihkannya satu kali, lalu memblokir 3D untuk situs itu. Data dan hitungannya tidak bermasalah.
- **Perbaikan:** model sekarang digambar oleh prosesor, tanpa WebGL sama sekali. Tampilan dan semua fungsinya tetap sama.
- **Saat digerakkan** gambar sedikit lebih kasar supaya lancar, lalu menjadi tajam begitu berhenti.
- **Beda kecil:** pelat dasar pohon bawah laut yang progresnya 0 % sekarang transparan, sesuai aturan "padat = terpasang". Di 1.7 pelat itu tergambar padat.

## 1. Model 3D (menu Overview › 3D model)

| Yang diminta | Hasil |
|---|---|
| Bentuk FPSO, layout mengikuti contoh GA | Hull per zona dan block, turret dan mooring, living quarters, modul topsides, pipe rack, flare, crane; juga subsea, sumur, pipa ekspor, ORF, dan LNG train |
| Piping dan equipment sesuai data | Equipment dibuat dari daftar tag (huruf tag menentukan bentuknya), modul dari daftar modul, block dari daftar block |
| Klik objek → muncul progress | Panel: progress dan plan, SPI, delay, float, disiplin, fase, equipment dan PO, jadwal, berat dan lift-in |
| Klik data → zoom ke bangunannya | Ikon kubus di baris tabel, "View in 3D" di drawer, tombol "3D model" di halaman terkait |
| Untuk analisis | 7 mode warna: Construction, Progress, SPI, Delay, Float, Weight, Discipline. Slider waktu baseline dan forecast, potongan, lift-in, layer, isolate |
| Untuk laporan | Views › Save picture (PNG), dan cetak/PDF |

Modelnya dibangun dari data setiap kali halaman dibuka, jadi tidak ada file 3D terpisah. Bentuknya skematik untuk analisis progress, bukan model desain.

## 2. Tombol section

- 21 halaman, 104 section. Klik tombol, tidak perlu scroll panjang.
- Di laptop (1440×900 dan 1536×730) setiap section pas satu layar.
- Di HP, tabel atau formulir panjang masih perlu scroll pendek. Contoh Executive Summary: dari sekitar 7.000 px menjadi 900–1.300 px per section.
- Link bisa langsung ke section, misalnya `#/progress?s=variance-table`. Tombol Back, filter, dan ganti kontrak tidak mengubah section yang dibuka.
- Cetak dan PDF tetap memuat semua section.

## 3. Perbaikan kecil lain

- Label sumbu "USD 80.0 M" di halaman Interfaces tidak terpotong lagi.
- Nama panjang di bawah grafik batang turun ke baris berikutnya, tidak saling menimpa.
- Matriks Provider × receiver tampil penuh tanpa geser.
- Garis pemuatan di atas halaman tidak lagi mendorong isi halaman, jadi tidak ada scrollbar sesaat waktu data dimuat (1.7.1).

## 4. Hasil uji

- Isi 27 halaman dibandingkan kata demi kata dengan hub P8: sama semua. Satu beda di Schedule Health versi laptop: grafik Float erosion sekarang mengisi penuh kartunya, jadi kotak kecil "Latest / Change vs previous" di bawahnya tidak muncul. Nilainya tetap ada di grafik dan Data table.
- Mouse, sentuhan, keyboard, slider waktu, filter, cetak, dan HP: lolos, tanpa error console. Uji ini berjalan tanpa kartu grafis dan dengan WebGL dimatikan.
- Proses grafis browser dihentikan paksa lima kali: model tetap tampil dan tetap bisa dipakai.
- Hub di dalam iframe bertingkat dengan batasan seperti Apps Script: lolos, juga ketika browser melarang proses pembantu (web worker).
- Library `evm_calc` dan `recovery_calc` identik byte demi byte; 66 unit test Recovery lolos.
- Ukuran file 973 KB (batas 1000 KB).

## 5. Yang perlu dicek dengan data asli

Pengujian memakai data sintetis dengan kode proyek. Setelah dipasang, cek tiga hal ini:

1. Semua modul dan equipment muncul di posisi yang masuk akal. Kalau nama modul di data asli sangat berbeda, bentuk equipment-nya bisa memakai bentuk umum.
2. Tag equipment dibaca dari daftar tag; tag dengan huruf di luar pola umum tidak digambar.
3. Draft surat di Recovery plan memakai nomor surat dari Web App; pastikan nomornya tampil.
