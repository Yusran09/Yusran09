# Catatan rilis 1.14: model desain yang lebih nyata, quantity, clash detection, dan alat kerja di model

Dasar: hub 1.13. Angka, rumus, dan koneksi ke Web App tidak berubah. `Hub.gs` juga sama, jadi Apps Script tidak perlu di-deploy ulang.

## Baru di 1.14

### 1. Model yang tampil seperti model desain

- Seluruh kapal digambar rapat sekaligus: baja dan bracing, grating, handrail, tangga, spool dengan flange dan support, valve menurut jenisnya, cable ladder, dan equipment. Sebelumnya detail ini baru muncul di area yang dibuka.
- Setiap piksel dihitung menurut materialnya: cat, baja galvanis, insulasi, grating, beton. Sudut yang sempit gelap, tepi bayangan lembut, logam memantulkan cahaya.
- Latarnya abu-abu polos seperti di Navisworks. Model tidak berdiri di air, dan tidak ada langit atau pemandangan.
- Di model Site hanya ada yang punya data: scaffolding di modul yang masih dirakit, orang menurut jam kerja empat minggu terakhir, trailer di bawah modul yang diangkat berikutnya, dan crane barge saat lift-in diputar.
- Menu View punya tiga gaya gambar: Full render, Shaded with edges, dan Hidden line.

### 2. Alat di sisi kanan model

| Alat | Kegunaan |
|---|---|
| Measure | Jarak, rantai titik, luas, dan clearance antara dua benda. Titik menempel ke sudut terdekat. Jarak juga dibagi menjadi arah memanjang, melintang, dan tinggi |
| Walk | Orang dengan helm dan rompi berjalan di deck dan naik tangga. Klik dua kali di lantai, orangnya berjalan ke sana. Orangnya bisa dimatikan untuk melihat dari matanya sendiri |
| Section, Open hull | Potongan model dan lambung terbuka |
| Quantity | Lihat bagian 3 |
| Clashes | Lihat bagian 4 |
| Animate | Construction sequence dari tanggal di jadwal, perakitan satu area, putaran mengelilingi model, dan lift-in setiap modul |

Animasi lift-in memindahkan modul dari quay ke tempatnya di kapal dengan crane barge. Tanggal, berat, dan persentase kapasitas crane berasal dari tabel. Kecepatan gerakannya bukan durasi kerja.

### 3. Quantity saat bagian diklik

Klik pipa, balok, cable ladder, valve, atau equipment. Kartunya menampilkan ukuran, panjang, berat, permukaan, dan las dari bagian itu.

- Bagian yang sama bisa dimasukkan ke daftar sendiri. Daftarnya dijumlah dan bisa diekspor ke Excel.
- Panel Quantity menampilkan jumlah per area: piping, baja, deck, handrail, cable ladder, valve, support, equipment. Di bawahnya ada scope dan yang sudah terpasang dari tabel proyek.
- Untuk area yang dibuka ada Excel berisi semua bagian satu per satu, dalam empat lembar.
- Pipa dihitung dengan dinding standar ASME B36.10M. Las: dua di setiap elbow dan sambungan flange, satu setiap 12 m.

### 4. Clash detection yang terhubung ke jadwal

Setiap area diuji: pipa terhadap baja, pipa, cable ladder, equipment, dan ruang kepala di atas tangga. Item 1 merah, Item 2 hijau, sisanya pucat.

Yang membedakan dari daftar clash biasa: setiap clash dikelompokkan menurut kapan bagian yang harus mengalah dipasang di lapangan.

| Kelas | Artinya |
|---|---|
| Installed | Bagian itu sudah terpasang. Perbaikannya berarti bongkar dan las ulang |
| Within 60 d | Dipasang dalam 60 hari. Keputusan dibutuhkan sekarang |
| Later | Masih ada waktu untuk memperbaiki di gambar |
| No date | Tidak ada tanggal di jadwal |

- Kartunya memuat ukuran dan nomor bagian, overlap, tempatnya di kapal, pekerjaan yang terkena beserta tanggal mulai dan float, serta las dan manhour untuk memindahkan pipanya.
- Dari satu clash bisa dibuat keputusan dengan penanggung jawab dan tenggat. Seluruh daftar bisa diekspor ke Excel.
- **Read a report** membaca laporan Clash Detective dari Navisworks (XML). Isinya dipakai menggantikan uji di halaman ini, dikelompokkan dengan cara yang sama. Filenya dibaca di perangkat Anda dan tidak dikirim ke mana pun.

### 5. Informasi tambahan untuk project control

| Tambahan | Isi |
|---|---|
| Next 4 weeks | Look-ahead dari forecast jadwal: poin progres, aktivitas yang mulai, selesai, dan critical, lift-in, blok lambung. Di model berwarna ungu. Untuk area yang dibuka: panjang pipa, tonase baja, dan cable ladder yang harus terpasang dalam empat minggu |
| Systems and certificates | MCC, RFC, dan RFSU per sistem terhadap baseline, dan area mana yang termasuk di dalamnya |
| Ready for the lift-in | Di tab Weight setiap modul: pekerjaan yard yang selesai saat lift-in, manhour yang ikut naik sebagai carry-over, item yang belum datang, dan punch A |

### 6. Lainnya

- Kalau satu kontrak dipilih, pekerjaan kontrak lain sekarang abu-abu juga di mode Construction dan Next 4 weeks, dengan label Other contracts. Sebelumnya hijau.
- Pergantian Design ke Site, atau satu warna ke warna lain, berlangsung sama lamanya di perangkat cepat dan lambat.
- Di HP alat-alat ini ada di balik satu tombol. Panel turun sendiri saat alat butuh layar penuh.
- Gambar di laporan PDF memakai model yang sama detailnya.

## Batas model ini

Model digambar dari tabel proyek, bukan dari file desain. Nama, nomor, tanggal, berat, dan progres adalah catatan proyek. Bentuk, posisi, ukuran pipa, dan jarak adalah gambar. Karena itu hasil Measure, Quantity, dan Clashes berlaku untuk gambar ini dan panelnya mengatakannya. Untuk clash yang sebenarnya, pakai laporan XML dari model desain Anda. Untuk quantity kontrak, pakai scope dari tabel yang tampil di bawahnya.

## Hasil uji 1.14

Diuji dengan data uji dan suara simulasi. Tes alat 3D, detail area, laporan PDF, dan perangkat terbatas dijalankan di file final. Tes yang lain dijalankan di file tepat sebelumnya, yang hanya berbeda dalam satu hal: cara halaman bekerja kalau browser tidak memberi proses latar belakang.

| Yang diuji | Hasil |
|---|---|
| Next 4 weeks: poin, aktivitas, critical, lift-in, blok lambung | Sama dengan hitungan terpisah langsung dari tabel, untuk semua kontrak dan setiap kontrak |
| Systems and certificates: sertifikat yang ditandatangani, sistem yang terlambat, hari terburuk | Sama dengan hitungan terpisah |
| Quantity: berat pipa dan baja, las, jumlah bagian | Sama dengan rumus berat baja dan hitungan dia-inch, juga di Excel |
| Klik equipment, valve, dan instrument | Semua item bertag di modul M04 membuka datanya, dengan ukuran dan berat kering dari register |
| Clash: kelas waktu, jumlah per jenis, tanda di model, Excel, laporan XML contoh | Jumlahnya cocok di panel, di label, dan di Excel. Laporan XML contoh terbaca |
| Measure, Walk, Animate, dan semuanya di layar HP | Lolos. Angka di HP sama dengan di desktop |
| Waktu membuat laporan PDF detail | 2,1 sampai 3,0 detik per halaman dengan dua laporan sekaligus; dengan empat laporan sekaligus sampai 6,2 detik |
| Browser yang menolak, merusak, atau tidak menjawab proses latar belakang | Model, detail area, dan tes clash tetap selesai, hanya lebih lambat |
| 22 halaman lain dibandingkan dengan rilis 1.13 | Tidak ada perbedaan |
| Uji 1.9 sampai 1.13 | Diulang, semua lolos |

Yang tidak bisa diuji di sini: laporan clash asli dari Navisworks, layanan suara Google yang sebenarnya, suara dan mic asli di laptop dan HP Anda, serta data asli di Google Sheets.

# Catatan rilis 1.13: kondisi lapangan di model kedua, penyebab delay per blok, dan laporan detail

Dasar: hub 1.12. Angka, rumus, dan koneksi ke Web App tidak berubah. `Hub.gs` juga sama, jadi Apps Script tidak perlu di-deploy ulang.

## Baru di 1.13

### 1. Site: model kedua dengan kondisi lapangan

Sakelar **Design / Site** ada di kiri atas model. Design adalah desain lengkap. Site hanya menampilkan yang sudah berdiri, terpasang, atau terkirim per data date.

- Tidak ada yang perlu digambar atau diunggah. Model lapangan disusun dari tabel proyek: progres aktivitas, register blok dan lift-in, order, dan catatan instalasi. Begitu tabelnya diperbarui, modelnya ikut berubah.
- Blok lambung yang sudah erected berdiri di tempatnya, yang belum menunggu di block storage. Modul berdiri di quay sampai lift-in tercatat. Equipment yang sudah datang dan belum dipasang ada di laydown area. Yang belum dikirim tidak digambar.
- **Status**: built on site terhadap rencana, blok lambung, modul, equipment, mooring, dan bagian lain (subsea, sumur, pipa ekspor, onshore). Setiap baris bisa dibuka sampai ke daftar area atau item.
- **Findings**: register temuan dengan tingkat High, Medium, Low, fungsi yang menindaklanjuti, dan tempatnya di model. Klik satu temuan, model menandai semua tempatnya.
- Garis waktu juga berlaku di sini. Play memperlihatkan FPSO tumbuh di quay.
- Excel berisi status, equipment, dan temuan.

Urutan baja, deck, equipment, piping, dan kabel di dalam modul mengikuti urutan perakitan yang lazim, bukan hasil survei. Yang dipakai untuk keputusan adalah angkanya, dan angka itu tertulis di panel.

| Temuan | Dicatat kalau | Tindak lanjut |
|---|---|---|
| Lift-in behind the baseline | Rencana lift-in lebih lambat dari baseline, atau tanggal baseline sudah lewat | Lifting and marine |
| Hull blocks not erected | Forecast erection lebih lambat dari baseline, atau tanggal baseline sudah lewat | Construction |
| Order arrives after its need date | Forecast delivery setelah tanggal dibutuhkan | Expediting |
| Delivered, installation not started | Barang sudah di site, tanggal mulai instalasi sudah lewat | Construction |
| Construction / Drilling behind plan | Yang terpasang 5 poin atau lebih di bawah rencana | Construction / Drilling |
| Marine installation behind the baseline | Forecast selesai setelah baseline | Marine installation |
| Weld rejects above the target | Reject 4 minggu terakhir di atas 2% | QA/QC |
| Punch items past their target date | Masih open, tanggal target sudah lewat | Completion |
| Weight close to the limit | Prediksi berat di atas 97% dari batasnya | Weight control |
| Work booked before the delivery | Instalasi sudah dicatat, order belum delivered. Kedua catatan perlu diperiksa | Planning |

High: lebih dari 30 hari, 10 poin, atau batas terlewati. Medium: 15–30 hari, 5–10 poin, atau mendekati batas. Low: sampai 14 hari.

### 2. Warna yang membedakan

Gradasi merah muda ke merah diganti dengan kelas yang warnanya berbeda.

| Mode | Warna |
|---|---|
| Delay dan Exposure | Hijau: on time. Kuning: 1–14 hari. Oranye: 15–30 hari. Merah: 31–60 hari. Ungu: lebih dari 60 hari |
| Cause | Teal: engineering. Kuning: procurement. Merah: construction. Ungu: installation. Cokelat: commissioning |
| Construction | Hijau: terpasang. Merah bergaris: seharusnya sudah terpasang. Abu-abu: belum waktunya |
| Progress | Pasir, kuning, hijau, hijau tua dalam lima langkah |

Kelas yang bersebelahan diuji untuk pembaca buta warna di tema terang dan gelap. Di samping setiap kelas selalu ada angka, kata, atau huruf fase (E, P, C, I, K). Laporan PDF, Changes, Recovery, dan statistik memakai kelas yang sama.

### 3. Cause: terlambat karena fase yang mana

- Mode **Cause** mewarnai setiap area menurut fase yang menahannya. Di area yang dibuka, setiap disiplin dan setiap item yang punya pekerjaan sendiri ikut diwarnai.
- Tab **Schedule** di panel area memuat **Delay by phase**: engineering, procurement, construction, installation, commissioning, masing-masing dengan item yang terlambat di belakangnya.
- Di **Exposure** ada lima tombol fase. Pilih Procurement, dan hanya pekerjaan procurement yang terlambat yang tersisa, di model dan di daftar.
- Aturannya: engineering atau procurement menahan sebuah area selama masih punya pekerjaan terlambat di sana, yaitu yang selesai paling akhir. Sesudah itu fase terlambat pertama dari construction, installation, dan commissioning.
- Penyebab ini dibaca dari tanggal forecast dan baseline. Itu bukan pernyataan tentang tanggung jawab kontraktual.

### 4. Print: laporan delay sedetail yang dibutuhkan

Tombol print di halaman 3D membuka pilihan: tampilan ini, laporan mingguan satu halaman, atau **Detailed delay report**.

| Halaman | Isi |
|---|---|
| Summary | Posisi, pernyataan utama, daftar isi |
| How late | Gambar model per kelas keterlambatan |
| Because of what | Gambar model per fase yang menahan |
| Area by phase | Matriks area terhadap fase, dalam hari |
| Engineering, Procurement, Construction, Installation and commissioning | Item yang terlambat per fase: nomor, baseline, forecast, float |
| Site condition, Findings | Gambar model lapangan, status terhadap rencana, register temuan |
| Satu lembar per blok, modul, dan area | Gambarnya dilepas dari sekitarnya, warna per penyebab, tag item yang terlambat, delay per fase dan disiplin, kondisi lapangan dan temuannya, kurva terpasang terhadap rencana |
| How the figures are made | Istilah, kelas, dan sumber |

- Area dipilih per kelompok (semua yang terlambat, tertahan engineering, procurement, atau construction, lebih dari 60 hari, semua) atau satu per satu. Setiap bagian bisa dilepas, dan fase tanpa keterlambatan tidak mendapat halaman.
- Jumlah halaman tampil sebelum mulai, dan prosesnya bisa dihentikan. Dengan data uji: 50 halaman, sekitar 4 MB, sekitar satu setengah menit.
- Daftar isi dan bookmark bisa diklik. Teksnya bisa dicari dan disalin.
- Dari area yang sedang dibuka, lembar area itu bisa dicetak sendiri, dengan semua item terlambatnya.

### 5. Perintah lewat mic

| Ucapkan | Yang terjadi |
|---|---|
| "Tampilkan kondisi lapangan hari ini" | Model Site, status dan temuannya dibacakan. Bisa untuk satu tempat: "kondisi lapangan M04" |
| "Kembali ke model desain" | Model Design |
| "Tampilkan delay procurement di model" | Hanya pekerjaan terlambat dari fase itu, area terpanjang dibacakan satu per satu |
| "Tampilkan penyebab delay di model" | Mode Cause |
| "Cetak laporan delay detail" | Jendela cetak, siap dengan semua area yang terlambat |
| "Cetak lembar M04" | Satu lembar untuk modul itu |

### 6. Lainnya

- Untuk area sumur, mode Construction dan kurvanya memakai drilling dan completion.
- Laporan untuk satu kontrak: pekerjaan kontrak lain digambar abu-abu, bukan hijau. Ini berlaku juga untuk laporan mingguan satu halaman.
- Kalau tidak ada yang terlambat, Exposure menampilkan seluruh model dalam hijau dengan label On time. Sebelumnya gambarnya kosong.
- Tabel status blok, lift-in, dan instalasi yang masih kosong tidak lagi membuat lambung hilang dari model. Lambung digambar menurut progres areanya, dan tidak ada temuan yang dibuat dari tabel kosong.
- Living quarters tumbuh sebagai satu bangunan di garis waktu: walkway luar dan helideck muncul saat bangunannya sampai di level itu.
- Label panjang di pengaturan suara sekarang turun baris.
- Label nama di model tidak pernah saling menimpa, dan garis penunjuk tidak memotong label lain. Kalau tempatnya sempit, yang tampil adalah area yang paling perlu dilihat: paling lama terlambat, temuannya paling berat, atau paling jauh dari rencana.
- HP dengan layar pendek: kolom alat tidak lagi menutupi angka di garis waktu. Open hull, Section, dan Go inside pindah ke menu View, dan semua menu bisa digulir sampai isi terakhir.

## Hasil uji 1.13

Diuji di file final, dengan data uji dan suara simulasi:

| Yang diuji | Hasil |
|---|---|
| Cause: fase yang menahan setiap area, section, disiplin, dan item, hari per fase | Sama dengan hitungan terpisah langsung dari tabel, untuk semua kontrak dan setiap kontrak |
| Site: status terhadap rencana, tempat setiap blok, modul, dan equipment, dan semua temuan | Sama dengan hitungan terpisah, untuk semua kontrak dan setiap kontrak |
| Laporan detail: angka di setiap lembar, jumlah halaman, margin, tautan, gambar, tidak ada teks bertumpuk | Semua lolos, dari satu lembar sampai laporan penuh 50 halaman |
| Waktu membuat laporan detail | Sekitar 2 sampai 3 detik per halaman; dengan empat browser yang bekerja bersamaan sampai 3,7 detik |
| Proyek yang tidak punya keterlambatan, dan tabel instalasi yang masih kosong | Semua tampilan dan kedua laporan tetap jalan dan mengatakannya |
| Label nama di enam ukuran layar, dan alat serta menu di layar HP yang pendek | Tidak ada label bertumpuk, tidak ada garis yang memotong label, semua alat dan menu terjangkau |
| Kelas warna di tema terang dan gelap, juga untuk pembaca buta warna | Kelas delay dan penyebab di atas ambang; hijau dan merah di mode Construction juga dibedakan dengan arsiran dan kata |
| 238 contoh kalimat, Indonesia dan Inggris | Semua sampai ke pertanyaan, perintah, area, atau nomor tag yang benar |
| 22 halaman lain dibandingkan dengan rilis 1.12 | Tidak ada perbedaan |
| Uji 1.9 sampai 1.12 | Diulang, semua lolos |

Yang tidak bisa diuji di sini: layanan suara Google yang sebenarnya, suara dan mic asli di laptop dan HP Anda, serta data asli di Google Sheets.

# Catatan rilis 1.12: rapat mingguan di model 3D, simulasi recovery, laporan PDF, dan suara studio

Dasar: hub 1.11. Angka, rumus, dan koneksi ke Web App tidak berubah.

## Baru di 1.12

Panel **Exposure** sekarang punya empat tampilan: Late now, Changes, Recovery, Decisions. Tiga tombol di bawahnya: **Report (PDF)**, **Excel**, **Picture**.

### 1. Recovery: tarik satu tempat maju, lihat dampaknya ke first gas

- Pilih modul, area, atau langkah di jalur kritis, lalu geser slider. Tanggal first gas dan milestone kunci lain langsung ikut berubah, juga warna modelnya.
- Hitungannya lewat logika jadwal semua kontrak, maju dan mundur, dengan mesin yang sama dengan halaman Recovery plan. Pekerjaan yang sudah selesai tidak bergerak, dan satu aktivitas dipersingkat paling banyak separuh sisa durasinya. Hasilnya jatuh tepat di hari yang diminta, atau di hari kerja terakhir sebelumnya.
- Rantai yang menentukan tanggal ditampilkan langkah demi langkah, lengkap dengan berapa hari yang bisa dimenangkan di tiap langkah. Kalau tempat yang dipilih masih punya float, hub mengatakannya: mempercepatnya tidak membantu.
- Untuk setiap percepatan, hub menulis tindakan yang dibutuhkan (tambah crew, shift kedua, jam lebih panjang) dan biayanya, dari data produktivitas proyek.
- Excel berisi daftar aktivitas yang dipersingkat, dengan Activity ID dan durasinya, siap untuk update di Primavera P6.
- Ini simulasi. Tidak ada yang ditulis ke tabel proyek.

### 2. Changes: yang berubah sejak laporan terakhir

- Pilih 1, 4, atau 12 minggu. Setiap area menampilkan poin yang didapat terhadap yang direncanakan di periode itu. Hijau berarti mengejar rencana, merah berarti makin tertinggal.
- Di bawahnya: item yang selesai (pengangkatan modul, tahap blok lambung, instalasi offshore, tahap purchase order) dan milestone yang bergeser di antara dua update jadwal.

### 3. Decisions: keputusan rapat dengan penanggung jawab dan tenggat

- Keputusan menempel pada tempatnya di model. Daftar menampilkan yang lewat tenggat lebih dulu.
- Hub mengusulkan keputusan dari angka proyek: penurunan terbesar minggu ini, order paling mendesak, langkah yang paling banyak menghemat hari, dan hasil simulasi.
- Dengan `Hub.gs` di Web App, daftarnya sama untuk semua yang sign in. Tanpa itu, daftarnya tersimpan di perangkat, dan hub menuliskannya.

### 4. Weekly review: rapat mingguan yang dipandu

Tombol **Weekly review** di tampilan Decisions, atau ucapkan "mulai rapat mingguan". Sampai sembilan langkah: posisi, seminggu terakhir, penurunan terbesar, keterlambatan terbesar, pengangkatan modul, order paling mendesak, penentu tanggal, opsi recovery, keputusan. Kamera bergerak sendiri, statusnya dibacakan, lalu hub menunggu. Keputusan bisa dicatat di setiap langkah. Langkah terakhir membuat laporan PDF.

### 5. Report (PDF): satu halaman A4

Status utama, gambar model dengan area yang telat, S-curve, perubahan seminggu, yang telat, recovery, dan keputusan. Dibuat langsung oleh hub, jadi hasilnya sama di laptop dan HP, dan teksnya bisa dicari dan disalin.

### 6. Perintah lewat mic

| Ucapkan | Yang terjadi |
|---|---|
| "Mulai rapat mingguan" | Rapat dipandu; "lanjut" dan "kembali" berlaku selama rapat |
| "Buat laporan mingguan" | PDF satu halaman |
| "Percepat M03 dua minggu" | Simulasi recovery |
| "Tampilkan perubahan minggu ini di model" | Tampilan Changes |
| "Catat: yard menambah shift kedua, PIC Budi, tenggat minggu depan" | Keputusan baru, terbuka untuk diperiksa |
| "Tampilkan keputusan rapat" | Daftar keputusan |
| "Hapus simulasi recovery" | Semua tanggal kembali ke forecast |

### 7. Suara

- **Suara studio**: satu suara natural yang sama di laptop dan HP. Diaktifkan pemilik proyek lewat `Hub.gs` dan kunci API, lihat `docs/Hub_Panduan.md`. Teksnya dikirim lewat Web App ke layanan suara Google, dan pengaturan suara menuliskannya.
- Pemutarannya lebih halus: volume rata, jeda mengikuti kalimat, bagian berikutnya sudah siap sebelum yang sebelumnya selesai, awal dan akhir tidak terpotong.
- Nada mic diganti dengan dua nada kayu yang pelan. Bisa dimatikan.
- Kalau layanan tidak menjawab atau batas harian habis, suara perangkat melanjutkan tanpa terputus.

### 8. Lainnya

- Saat panel tanya dibuka di samping model, gambar, papan nama, dan garis waktu sekarang ikut menyesuaikan lebar.
- Papan nama tidak lagi menutupi menara flare.
- "KP 40" dikenali sebagai titik di pipa ekspor.

## Hasil uji 1.12

Diuji di file final, dengan data sintetis dan suara simulasi:

| Yang diuji | Hasil |
|---|---|
| Changes: setiap area, item selesai, dan milestone, untuk 1, 4, dan 12 minggu | Sama dengan hitungan terpisah langsung dari tabel |
| Recovery: tanggal setiap simulasi, dan 74 percepatan terhadap hari yang diminta | Sama dengan hitungan maju kedua yang ditulis terpisah; semua tepat di hari itu atau hari kerja terakhir sebelumnya |
| Decisions: catat, ubah, tutup, urungkan, simpan bersama, peran yang hanya membaca, koneksi putus | Semua lolos |
| Laporan PDF: satu halaman, margin, tidak ada teks bertumpuk, angka sama dengan layar | Semua lolos |
| Rapat mingguan untuk semua kontrak, K1, dan K2 | Semua lolos |
| 204 contoh kalimat, Indonesia dan Inggris | Semua sampai ke pertanyaan, perintah, area, atau nomor tag yang benar |
| `Hub.gs` dengan tiruan Google Sheets, Drive, dan layanan suara | Semua lolos |
| 21 halaman lain dibandingkan dengan rilis 1.11 | Tidak ada perbedaan |
| Uji 1.9 sampai 1.11 | Diulang, semua lolos |

Yang tidak bisa diuji di sini: layanan suara Google yang sebenarnya, suara dan mic asli di laptop dan HP Anda, serta data asli di Google Sheets.

# Catatan rilis 1.11: tombol Exposure, dan suara yang lebih santai

Dasar: hub 1.10. Angka, rumus, dan koneksi ke Web App tidak berubah.

## Baru di 1.11

### 1. Tombol Exposure di model 3D

Satu klik pada **Exposure** (pojok kanan atas model) menampilkan semua yang telat. Hanya yang telat yang tetap berwarna, sisanya jadi bayangan. Kamera lalu terbang sendiri ke yang terparah, satu per satu, dengan bingkai merah di sekelilingnya, sambil dibacakan.

| Daftar | Yang dihitung telat | Selisih hari |
|---|---|---|
| Sections, Areas | Pekerjaan masih terbuka dan perkiraan selesainya melewati baseline | Forecast finish dikurangi baseline finish |
| Blocks | Modul yang belum diangkat, blok lambung yang belum terpasang | Rencana angkat atau erection dikurangi baseline |
| Equipment | Instalasi tag melewati baseline; kalau tidak, pengirimannya telat atau lewat tanggal butuh | Instalasi, kalau tidak ada: pengiriman. Valve dan instrumen: satu baris per purchase order |

- Klik satu baris, papan nama, atau objek di model: kamera mendekat dan catatannya terbuka (tanggal, float, penyebab utama, purchase order).
- Klik kelas di legenda (1–14, 15–30, 31–60, lebih dari 60 hari) untuk menyaring.
- Di atas daftar ada pergeseran first gas dan eksposur denda keterlambatan. Peran tanpa data biaya tidak melihat angka denda.
- **Export to Excel** menulis empat daftar itu menjadi empat sheet. **Save picture** menyimpan gambar model yang sedang tampil.
- Klik Exposure lagi atau tekan Escape: tampilan, warna, dan tanggal kembali seperti semula.
- Bisa juga lewat mic: "Apa saja yang telat?", "Tunjukkan yang terlambat di model 3D", "Equipment mana yang sudah delay?".

### 2. Suara lebih santai dan mengalir

- Kalimat yang dibacakan sekarang berbeda dari teks di layar. Layar tetap memakai angka lengkap dan istilah laporan. Suara memakai bahasa sehari-hari dengan angka yang dibulatkan, misalnya "Harusnya sudah 52, jadi masih ketinggalan 5 poin."
- Bentuk kalimat berganti-ganti antarbagian, supaya tidak terdengar seperti membaca formulir.
- Beberapa kalimat dibacakan dalam satu tarikan napas, jadi tidak putus-putus. Tempo bawaan lebih santai; pilihannya Santai, Normal, Cepat.
- Hub memilih suara paling natural yang ada di perangkat. Kalau layanan suara browser punya suara yang jelas lebih natural, hub menawarkannya sekali. Teks baru dikirim ke layanan itu setelah Anda setuju.

### 3. Lainnya

- Dua area darat yang sebelumnya tidak tergambar sekarang ada di model: Tie-in to domestic network (F80) dan Tie-ins to operating trains (F90). Pipa ekspor juga tersambung sampai ke fasilitas darat.
- Tombol Escape selalu bereaksi, juga setelah panel digambar ulang.
- Hub sekarang 997 KB, masih di bawah batas 1000 KB.

## Suara mana yang paling natural

| Browser | Suara Indonesia | Suara Inggris |
|---|---|---|
| Edge | Gadis atau Ardi, Online (Natural) | Aria, Jenny, Guy, Online (Natural) |
| Chrome | Google Bahasa Indonesia | Google US English |
| Android | Suara dari pengaturan Text-to-speech di HP | sama |

Ganti suara: ikon speaker di model 3D, atau klik mic lalu buka **Bahasa dan suara**. Tombol **Coba** memperdengarkan contohnya.

## Hasil uji 1.11

Diuji di file final, dengan data sintetis dan suara simulasi:

| Yang diuji | Hasil |
|---|---|
| Isi keempat daftar Exposure, baris demi baris, untuk semua kontrak dan K1 sampai K5 | Sama dengan hitungan terpisah langsung dari tabel, tanpa memakai kode hub |
| Putaran Exposure: bingkai, kamera, kartu, dan kalimat di setiap perhentian | Semua cocok |
| Semua cara keluar dari Exposure | Tampilan, warna, tanggal, dan panel kembali seperti semula |
| Tautan, pertanyaan lewat mic, ganti kontrak, tidak ada yang telat, HP | Semua lolos |
| 147 contoh kalimat, Indonesia dan Inggris | Semua sampai ke pertanyaan, area, atau nomor tag yang benar |
| 36 jawaban dalam dua bahasa, untuk semua kontrak, K1, dan K3 | Lengkap, tanpa error |
| Suara: beberapa kalimat sekali baca, jeda, lompat, pilihan suara, pengaturan lama dari 1.10 | Semua lolos |
| Uji 1.9 dan 1.10 (model, detail, section, cetak, mic, briefing, halaman lain) | Diulang, semua lolos |

Yang tidak bisa diuji di sini: suara dan mic asli di laptop dan HP Anda, serta data asli di Google Sheets.

# Catatan rilis 1.10: tanya proyek lewat mic, dan briefing suara di model 3D

Dasar: hub 1.9. Angka, rumus, dan koneksi ke Web App tidak berubah.

## Baru di 1.10

### 1. Tombol mic di semua halaman

Klik mic di bar atas, lalu tanya. Contoh yang dikenali: "Bisa kamu rangkumkan progres kita saat ini, delaynya seperti apa, statusnya seperti apa, dan apa yang perlu saya highlight."

| Langkah | Yang terjadi |
|---|---|
| Klik mic | Panel terbuka di samping halaman dan mendengarkan. Pada pemakaian pertama, panel meminta izin dulu |
| Bicara, ketik, atau pilih | 35 pertanyaan terkunci dalam enam topik, bahasa Indonesia atau Inggris |
| Jawaban | Angka utama, kalimat, daftar dengan bar, dan grafik kalau membantu. Kalimatnya dibacakan; tombol speaker mematikan suara |
| Buka halaman | Menuju halaman pemilik angka itu |

- Pertanyaan, parameter, tabel sumber, dan aturan highlight ada di `docs/Daftar_Pertanyaan.md`.
- Kontrak mengikuti filter. Kalau kontrak disebut ("status kontrak dua"), yang disebut itu yang dipakai.
- Modul, area, section, atau nomor tag bisa ditanya langsung: "status modul lima", "gas dehydration", "K-2101A", "ka dua satu nol satu a".
- Kalau ucapan tidak cocok, panel menampilkan tiga pertanyaan terdekat. Tidak ada jawaban yang ditebak.
- Peran tanpa akses biaya tidak mendapat angka biaya.

### 2. Briefing suara di model 3D

Tombol **Briefing** di toolbar, atau ikon speaker di panel area dan item. Status dibacakan kalimat demi kalimat di bawah model, dan warna model mengikuti kalimatnya: progres, delay, float, lalu disiplin yang tertinggal.

| Pilihan | Yang dibacakan |
|---|---|
| Status yang sedang dibuka | Proyek, section, area, grup, atau satu nomor tag |
| Area yang perlu perhatian | Kamera berkeliling ke lima area dengan selisih terbesar |
| Semua section, atau semua area satu section | Kamera berkeliling satu per satu |
| Bacakan saat saya memilih | Setiap yang diklik langsung dibacakan |
| Salin teks | Status sebagai teks, siap ditempel di laporan atau pesan |

Spasi untuk jeda, Escape untuk berhenti. Setelah selesai, warna dan tanggal kembali seperti semula.

### 3. Lainnya

- Klik ganda di model selalu terbaca, juga saat komputer sibuk.
- Hub sekarang 980 KB, masih di bawah batas 1000 KB.

## Suara dan mic: yang perlu diketahui

- Suara memakai voice yang terpasang di perangkat. Voice online dari browser ditandai dan hanya dipakai kalau dipilih. Kalau perangkat tidak punya suara Indonesia, teksnya tetap berjalan sebagai caption.
- Mic memakai pengenal suara dari browser. Chrome dan Edge punya fitur ini, dan mengirim rekaman suara ke layanan mereka untuk diubah menjadi teks. Panel memberitahukannya sebelum dipakai pertama kali.
- Browser meminta izin mic sekali untuk hub yang dibuka dari alamat web. File HTML yang dibuka langsung dari folder bisa ditanya setiap kali.
- Kalau mic diblokir kantor atau browser tidak mendukung, mengetik dan memilih dari daftar tetap berfungsi penuh.

## Hasil uji 1.10

Diuji di file final, dengan data sintetis dan suara simulasi:

| Yang diuji | Hasil |
|---|---|
| Gerbang mutu saat build | Semua lolos, ditambah 66 uji hitungan recovery |
| 128 contoh kalimat, Indonesia dan Inggris | Semua sampai ke pertanyaan, area, atau nomor tag yang benar |
| 35 jawaban dalam dua bahasa, untuk semua kontrak dan K1 sampai K5 | Lengkap, tanpa error; angka utama sama dengan Executive Summary dan halaman Progress & S-curve |
| Status (hijau, kuning, merah) di setiap kotak angka jawaban | Memakai batas yang sama dengan halamannya |
| 99 angka dalam jawaban dibandingkan dengan halaman atau tabelnya | Semua cocok |
| Setiap pertanyaan sebagai pertanyaan pertama setelah hub dibuka | Jawaban sama |
| Mic diblokir, tidak ada suara, tidak ada mic, tidak ada voice, voice macet | Panel memberi tahu dan tetap bisa dipakai |
| Peran tanpa data biaya | Tidak ada angka biaya di jawaban mana pun |
| Briefing: strip, keliling, HP | Semua lolos |
| Uji 1.9 (model, detail, section, cetak, halaman lain) | Diulang, semua lolos |

Yang tidak bisa diuji di sini: mic dan suara asli di laptop dan HP Anda, serta data asli di Google Sheets.

# Catatan rilis 1.9: model 3D detail, bisa dimasuki, dan statistik di model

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
- Model juga memuat subsea, sumur, pipa ekspor, ORF, dan LNG train. Gambar pertama selalu dari prosesor; kartu grafis mengambil alih bila hasilnya benar dan cepat (lihat 1.15).

## 1.15: 3D tajam saat bergerak, perpindahan lebih cepat

- **Kartu grafis dipakai bila layak.** Gambar pertama tetap dari prosesor. Kartu grafis disiapkan di belakang, hasilnya dibandingkan dan diukur, baru mengambil alih. Saat itu model digambar ukuran penuh juga ketika diputar, digeser, atau di-zoom. Bila kartu gagal atau lambat, prosesor langsung meneruskan. Saklarnya ada di menu View: "Draw with the graphics card".
- **Tanpa kartu grafis** gambar saat bergerak lebih besar daripada 1.14, dan cahaya halusnya melebur tanpa loncatan.
- **Pencahayaan sinematik:** matahari rendah dan hangat dari sisi pandang, langit lebih dingin, tepi tipis yang terang, latar tetap netral. Tanpa air dan pemandangan.
- **Perpindahan di halaman 3D:** gerak kamera maksimal 0,8 detik (sebelumnya 1,15 sampai 1,7 detik), pergantian warna sekitar dua kali lebih cepat, detail area dibuat di thread terpisah dan mulai disiapkan saat kursor berada di atas area.
- **Halaman lain:** animasi masuk dari 1,6 menjadi sekitar 0,4 detik. Kode semua halaman dibuka di belakang, lalu tabel yang dipakai bersama dibaca saat server masih punya sisa kuota.
- **Ikon** di tombol section, mode warna, dan tab panel 3D.
- **Kuota server:** `RATE_LIMIT_PER_MIN` di tab `_Config` bernilai 60 per menit per pengguna. Halaman pertama memakai sekitar 44. Bila sering berpindah halaman cepat, naikkan ke 300.
- Kecepatan pada kartu grafis asli belum bisa diukur di sini; yang diuji adalah kebenaran gambar dan perpindahan ke cadangan.

## 1.17: ikon tiap tab

- **Setiap tab punya ikon sendiri.** Sebelumnya 27 tab di 14 halaman memakai ikon kotak yang sama. Contoh: lampu lalu lintas untuk Traffic lights, jam pasir untuk Long-lead tracker, perisai untuk Contingency, helikopter untuk Offshore & mobilisation. Ikonnya ikut bergerak seperti ikon lain.
- **Panel area di 3D:** kelima tab (Progress sampai Weight) muat utuh di lebar panel.
- Aturan ikon ada di tabel `PIC` di `src/sections.js`, dicari dari kata pada nama tab.

## 1.16: gerak kecil pada ikon, tombol, dan angka

- **Ikon bergerak sesuai fungsinya** saat kursor masuk atau jari menekan, di semua halaman: lonceng berdering, printer menarik kertas, panah unduh turun, jarum meter berayun, hook crane turun, truk maju, orang berjalan, lapisan material terbuka. 140 ikon, masing-masing selesai dalam 0,7 detik.
- **Lonceng** berdering satu kali setelah masuk bila ada item yang perlu perhatian, dan setiap kali jumlahnya naik. Angkanya digeser sedikit supaya loncengnya terlihat utuh.
- **Tombol:** mengecil sedikit saat ditekan. Setelah file tersimpan (Excel, PDF, gambar) ikonnya menjadi tanda centang 1,4 detik.
- **Tab dan mode warna:** garis kuning meluncur dari tab lama ke tab baru.
- **Angka** di Executive Summary dan panel 3D bergulir per digit: ke atas bila naik, ke bawah bila turun. Teks di halaman selalu nilai akhir, jadi tidak pernah ada angka antara yang bisa terbaca keliru.
- **3D:** tombol Exposure memberi satu lingkaran merah saat dinyalakan. Tujuh alat di kanan tetap utuh saat status dibacakan dan di layar pendek.
- **PIN salah:** formulir masuk bergeser singkat ke kiri dan kanan.
- Tidak ada gerakan saat memakai keyboard, saat jadwal diputar, dan bila perangkat diatur "kurangi gerakan".
- Aturan ada di satu tabel di `src/move.js`. Menghapus satu baris menghentikan gerakan ikon itu.
