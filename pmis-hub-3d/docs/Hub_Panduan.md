# Panduan Hub.gs: keputusan bersama dan suara studio

Hub 1.12 sudah jalan tanpa langkah di bawah ini. `Hub.gs` menambah dua hal yang memang butuh Web App proyek:

| Layanan | Tanpa Hub.gs | Dengan Hub.gs |
|---|---|---|
| Keputusan rapat | Tersimpan di perangkat yang mencatat, ikut tercetak di laporan PDF | Tersimpan di Google Sheets, terlihat oleh semua yang sign in |
| Suara | Suara dari perangkat atau browser masing-masing | Satu suara yang sama di laptop dan HP. Opsional, butuh kunci API |

## Pemasangan, sekali saja

1. Buka project Apps Script Web App hub. **Files › + › Script**, beri nama `Hub`, tempel isi `Hub.gs`. File ini harus berada **paling bawah** di daftar file.
2. Hanya untuk suara studio: **Project Settings › Script Properties › Add script property**, isi `VOICE_KEY` dengan kunci API Anda. Kunci tetap di sana, hub tidak pernah melihatnya.
3. Pilih fungsi `setupHub`, klik **Run**, lalu izinkan akses yang diminta Google. Log menulis apa saja yang sudah siap.
4. **Deploy › Manage deployments › Edit › Version: New version › Deploy**. Alamat Web App tidak berubah, jadi HTML hub tidak perlu diganti.

Kalau `appsscript.json` project Anda memuat daftar `oauthScopes`, tambahkan `https://www.googleapis.com/auth/script.external_request`. Tanpa daftar itu, Google mengaturnya sendiri.

Fungsi `hubStatus` bisa dijalankan kapan saja: jumlah keputusan, suara aktif atau tidak, dan sisa kuota hari ini.

## Pilihan kunci untuk suara studio

| | Google Cloud Text-to-Speech | Gemini API (Google AI Studio) |
|---|---|---|
| Suara | Chirp 3 HD | Model suara Gemini terbaru yang tersedia untuk kunci itu |
| Billing | Harus aktif | Tidak wajib |
| Kecepatan | Stabil dan cepat | Lebih lambat, kuota harian kecil |
| Data proyek | Disarankan | Jangan dipakai untuk data rahasia dengan kunci gratis: Google boleh memakai teksnya untuk memperbaiki produknya |

`setupHub` mengenali sendiri jenis kuncinya. Untuk Google Cloud: aktifkan **Cloud Text-to-Speech API** di project Google Cloud, buat API key, lalu batasi kunci itu hanya untuk API tersebut.

Harga dan kuota berubah sewaktu-waktu, periksa halaman resminya sebelum mengaktifkan billing: `cloud.google.com/text-to-speech/pricing`.

## Yang dikirim dan yang disimpan

- **Suara studio**: teks yang dibacakan (angka status proyek) dikirim lewat Web App ke layanan suara Google. Pengaturan suara di hub menuliskan ini. Pengguna tetap bisa memilih suara perangkat, dan saat itu tidak ada teks yang dikirim.
- **Rekaman suara** yang sudah jadi disimpan di folder Drive `PMIS Voice`, supaya kalimat yang sama tidak dibuat dua kali. Folder ini boleh dikosongkan kapan saja.
- **Keputusan** disimpan di tab `review_decision` pada workbook kontrak. Setiap perubahan mencatat siapa dan kapan, dan masuk ke audit log project kalau ada.

## Siapa boleh apa

| Peran | Keputusan |
|---|---|
| CO_PMT, ENGINEER, CONTRACT_MGR, ENG_REP, PKG_MGR, CAM, DISC_LEAD, ADMIN | Membaca dan mencatat, untuk kontrak yang boleh diakses |
| Peran lain, misalnya EXECUTIVE dan CONTRACTOR | Hanya membaca, untuk kontrak yang boleh diakses |

## Pengaturan di Script Properties

| Nama | Isi | Bawaan |
|---|---|---|
| `VOICE_KEY` | Kunci API untuk suara studio | kosong, suara studio mati |
| `VOICE_DAILY_CHARS` | Batas karakter baru per hari | 30000 |
| `REVIEW_ROLES` | Peran yang boleh mencatat keputusan, dipisah koma | daftar di atas |

`VOICE_ENGINE`, `VOICE_MODEL`, `VOICE_NAMES`, `VOICE_FOLDER`, dan `VOICE_USED` ditulis oleh script. Untuk mematikan suara studio, hapus `VOICE_KEY`.

## Kalau ada yang tidak jalan

| Gejala | Penyebab dan tindakan |
|---|---|
| Log: "Hub.gs is not the last file of the project" | Pindahkan file `Hub` ke urutan paling bawah, simpan, jalankan `setupHub` lagi |
| Log: "The key was not accepted for speech" | Baca bagian `tried` di log. Biasanya API belum diaktifkan, billing belum aktif, atau kunci dibatasi untuk API lain |
| Hub masih menulis "Kept on this device only" | Langkah 4 terlewat: deployment harus memakai versi baru. Setelah itu muat ulang hub |
| Suara studio tidak muncul di pilihan suara | Muat ulang hub. Kalau tetap tidak ada, jalankan `hubStatus`: `voice.on` harus `true` |
| "Suara studio sudah mencapai batas hari ini" | Naikkan `VOICE_DAILY_CHARS`, atau tunggu hari berikutnya. Sementara itu hub memakai suara perangkat |
| "Your role can read the decisions, but not change them" | Tambahkan perannya di `REVIEW_ROLES` |

## Tanpa pemasangan: suara paling natural yang sudah tersedia

Buka hub di Microsoft Edge, klik mic, lalu **Bahasa dan suara**, dan pilih **Gadis** atau **Ardi**. Dua suara Indonesia ini memakai layanan online browser. Hub menuliskannya, dan baru mengirim teks setelah Anda memilihnya.
