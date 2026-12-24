# Catatan rilis 1.9: model 3D detail, bisa dimasuki, dan statistik di model

Dasar: hub 1.8. Angka, rumus, dan koneksi ke Web App tidak berubah.

## Baru di 1.9

### 1. Detail seperti model desain

Kapal utuh tetap ringan. Begitu satu area dibuka, area itu digambar ulang dengan detail penuh. Seluruh 22 area FPSO bila dijumlah hampir 3 juta segitiga.

| Area | Isi yang digambar |
|---|---|
| 12 modul topsides | Baja profil dengan sambungan, grating, handrail, tangga, crane beam. Equipment sesuai jenisnya (compressor train, separator, kolom, exchanger, pompa dan motor, filter, tangki) lengkap dengan nozzle, manhole, dan papan tag. Pipa dengan flange, elbow, valve per tipe, dan support. Cable ladder, junction box, lampu, detektor, deluge |
| Pipe rack dan flare | 4 tingkat pipa dan cable ladder sepanjang kapal; boom flare dengan flare drum, header, dan platform |
| Cargo tanks | Web frame, longitudinal, stringer, pompa cargo, pipa, dan akses tangki |
| Engine room | 4 lantai: generator, boiler, switchboard, control room, pompa air laut, cooler, fresh water generator, crane |
| Turret | Shaft dan chain table, bearing, manifold, swivel stack, dan menara aksesnya |
| Living quarters | 8 level dengan ruang dan perabotnya, helideck, sekoci |
| Haluan | Winch dan chain stopper di foredeck, dua deck di bawahnya |

Semua 418 item register di area FPSO (equipment, valve, instrument) punya objek sendiri yang bisa diklik.

### 2. Drill sampai ke dalam

| Langkah | Cara |
|---|---|
| Kapal → area | Klik modul, nama, atau baris di panel |
| Area → level | Tab **Contents**, pilih Level 1, 2, 3: bagian di atasnya dibuka |
| Level → grup → item | Equipment, Piping, Electrical, Structure, Safety, lalu klik item. Kartunya berisi data teknis, purchase order, instalasi, aktivitas, dan inspeksi |
| Item | **Zoom**, **Show only**, **Hide**. Bagian yang menghalangi otomatis dibuka |
| Masuk ke dalam | Tombol **Go inside**. W A S D untuk jalan, geser untuk melihat, klik dua kali untuk pindah ke titik itu, panah untuk pindah lantai. Di HP ada bantalan sentuh. Dinding dan equipment menahan langkah, tangga bisa dinaiki. Denah kecil menunjukkan posisi |
| Potongan | Tombol **Section**: potong kapal atau area dari tiga arah dengan slider |

Escape mundur satu tingkat: item, area, lalu kapal.

### 3. Statistik di model

Tab **Statistics** ada untuk proyek, fasilitas, dan area. Klik satu statistik: model diwarnai menurut angka itu, rinciannya terbuka, dan area diurutkan dari yang paling perlu perhatian.

| Statistik | Sama dengan halaman |
|---|---|
| Installed quantities | Yard fabrication |
| Manhours and productivity (PI) | Productivity |
| Inspection records (ITR A dan B) | Completion & handover |
| Punch items (A, B, lewat target) | Completion & handover |
| Welding (reject rate 4 minggu) | Tabel uji las mingguan |
| Documents (IFC) | Engineering |
| Purchase orders | Procurement & long-lead |
| Items and weight | Register tag |

Tabel yang belum ada di workbook ditulis "No data in the tables". Tidak ada angka yang dikira-kira.

### 4. Lainnya

- Mode awal sekarang **Model**: warna per disiplin seperti model desain. Construction, Progress, SPI, Delay, Float, Weight, dan Discipline tetap ada di baris yang sama.
- "Raise modules not lifted in yet" dan nama area pindah ke menu Layers.
- Gambar simpanan (Save picture) muat juga di layar HP.
- Modul halaman disimpan terkompres di dalam file, jadi hub tetap di bawah 1000 KB (sekarang 952 KB).

## Batas model ini

- Nama, nomor, dan angka berasal dari tabel proyek. Bentuk dan posisi digambar menurut susunan umum FPSO, bukan dari file desain. Karena itu tidak ada alat ukur jarak.
- Valve dan instrument tidak diberi status "Installed" hanya karena tergambar. Statusnya diambil dari data disiplin area itu.
- Untuk posisi persis seperti Navisworks diperlukan ekspor koordinat dari model desain (misalnya tabel tag dengan X, Y, Z). Kalau tabel itu tersedia, posisi equipment bisa mengikuti koordinatnya.

## Hasil uji

Diuji di file final, dengan data sintetis:

| Yang diuji | Hasil |
|---|---|
| Gerbang mutu saat build | 41 dari 41 lolos, ditambah 66 uji hitungan recovery |
| Detail area, desktop dan HP | 22 dari 22 area; 418 dari 418 item register tergambar, masing-masing satu kali |
| Contents, jalan di dalam, bantalan sentuh, section | Semua lolos |
| Statistik terhadap halaman aslinya | Sama, untuk semua kontrak dan untuk K1 sampai K5 satu per satu |
| Perilaku model: mouse, sentuh, keyboard, cetak, jadwal, browser yang bermasalah | 13 bagian uji, semua lolos |
| Tombol section di halaman lain | 5 bagian uji, semua lolos; semua section pas di 1920×917 dan 1536×730 |
| Isi 22 halaman lain dibandingkan dengan hub P8 | Angka sama, hanya kata yang berubah sejak 1.8 |
| Kecepatan di mesin uji tanpa kartu grafis | 37 gambar per detik saat kapal diputar, 33 saat modul diputar, 35 saat berjalan di dalam |
| Membuka detail satu area | 1 sampai 2,5 detik |
| Koneksi ke Web App | Baris alamat identik dengan hub P8 |

## Yang perlu dicek dengan data asli

1. Semua modul dan equipment muncul di tempat yang masuk akal. Kalau nama modul di data asli sangat berbeda, bentuk equipment-nya memakai bentuk umum.
2. Bentuk equipment, valve, dan instrument ditentukan dari huruf di nomor tag. Tag dengan huruf di luar pola umum tidak digambar.
3. Tab Statistics terisi. Yang bertuliskan "No data in the tables" berarti tabelnya belum diisi di Google Sheets.
4. Total progress di model sama dengan Executive Summary.

## Isi rilis 1.8 dan 1.7

- Gambar general arrangement: garis tegas, hull grafit, crane dan pipa kuning. Mode Construction: padat = terpasang, arsir merah = seharusnya sudah terpasang, putih bergaris = belum waktunya.
- Strip jadwal: geser pegangan kuning untuk melihat kapal di tanggal lain, Forecast atau Baseline.
- Warna dari cat kapal, satu tugas per warna: grafit untuk teks dan Actual, kuning hanya untuk posisi dan pilihan, merah, amber, hijau hanya untuk status. Tanpa biru. Nilainya ada di `src/palette.css`.
- 21 halaman dengan tombol section, 93 section. Section pertama berisi angka dan grafik utama, pas satu layar.
- Cetak dan PDF di A4 landscape dengan semua section. Tabel panjang tercetak 60 baris pertama; isi lengkap ada di export Excel.
- Ikon kubus di baris tabel dan "View in 3D" di drawer langsung zoom ke objeknya. Link bisa langsung ke section, misalnya `#/progress?s=variance-table`.
- Model juga memuat subsea, sumur, pipa ekspor, ORF, dan LNG train. Semuanya digambar oleh prosesor, tanpa kartu grafis (WebGL).
