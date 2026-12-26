# Daftar pertanyaan terkunci: tombol mic

Tombol mic ada di bar atas semua halaman. Pertanyaan boleh diucapkan, diketik, atau dipilih dari daftar. Hub hanya menjawab pertanyaan di daftar ini. Ucapan yang tidak cocok tidak ditebak: hub menampilkan tiga pertanyaan terdekat untuk dipilih. Dari tempat yang sama Anda bisa menyuruh model 3D bekerja, lihat *Perintah untuk model 3D*.

Semua angka dihitung oleh mesin yang sama dengan halamannya, dari tabel di Google Sheets. Tidak ada jawaban yang dikarang.

## Parameter yang dikunci

| Parameter | Aturan |
|---|---|
| Kontrak | Mengikuti filter kontrak di bar atas. Kalau kontrak disebut di pertanyaan ("status kontrak dua"), yang disebut itu yang dipakai. |
| Tanggal | Data date untuk progres dan jadwal, cut-off biaya untuk biaya. Keduanya tertulis di bawah jawaban. |
| Rentang | Tetap: seminggu terakhir untuk perubahan, 4 minggu untuk look-ahead, 8 minggu untuk pengiriman, 3 bulan untuk cash flow, 12 bulan untuk TRIR. |
| Fabrikasi, modul, berat | Selalu untuk K1, karena tabelnya hanya memuat FPSO. |
| Hak akses | Mengikuti peran login. Peran tanpa data biaya tidak mendapat angka biaya, juga di jawaban lain. |

## Ringkasan

| Pertanyaan | Angka dalam jawaban | Tabel sumber |
|---|---|---|
| Rangkum progres kita saat ini, delay, status, dan apa yang perlu di-highlight<br>*Summarise our progress, the delay, the status and what to highlight* | Progres dan rencana, SPI dan minggu lalu, first gas, seksi yang melewati Time for Completion, progres per fase, aktivitas kritis, EAC, lalu highlight teratas | `fact_kpi_snapshot`, `fact_schedule_snapshot`, `fact_progress_weekly`, `fact_pv_weekly`, `dim_section`, `dim_milestone`, `fact_evm_monthly`, `fact_eac_monthly` |
| Apa yang perlu saya highlight?<br>*What should I highlight?* | Sampai 9 hal menurut aturan tetap di bawah, yang kritis lebih dulu | Tabel dari semua halaman di bawah |
| Apa yang berubah sejak minggu lalu?<br>*What changed since last week?* | Progres seminggu terhadap rencananya, SPI, tenaga kerja, milestone yang paling bergeser, perubahan EAC sebulan | `fact_kpi_snapshot`, `fact_schedule_snapshot`, `fact_eac_monthly` |
| Keputusan apa yang masih menunggu?<br>*Which decisions are pending?* | Jumlah, yang lewat tenggat, nilai, dan daftar dari yang paling lama | `fact_vo`, `fact_claim_eot`, `fact_letter`, `fact_recovery_action`, `fact_trend` |

## Progres dan jadwal

| Pertanyaan | Angka dalam jawaban | Tabel sumber |
|---|---|---|
| Berapa progres kita terhadap rencana?<br>*What is our progress against plan?* | Progres, rencana, SPI, selisih dalam poin dan dalam minggu, S-curve, per kontrak atau fasilitas | `fact_progress_weekly`, `fact_pv_weekly`, `dim_wp`, `fact_kpi_snapshot` |
| Berapa progres engineering, procurement, dan konstruksi?<br>*What is the progress of engineering, procurement and construction?* | Progres, rencana, dan SPI per fase | `fact_progress_weekly`, `fact_pv_weekly` |
| Seberapa besar delay kita?<br>*How large is our delay?* | First gas, Ready for Start-Up, seksi yang melewati Time for Completion, eksposur denda, posisi pada S-curve dalam minggu | `fact_schedule_snapshot`, `dim_section`, `dim_milestone`, `fact_progress_weekly`, `fact_pv_weekly` |
| Apa penyebab utama delay kita?<br>*What is causing the delay?* | Penyebab terbuka dengan hari dan biaya, area yang paling menahan progres | `fact_event`, `fact_impact`, `fact_progress_weekly`, `fact_pv_weekly` |
| Area mana yang paling tertinggal?<br>*Which areas are furthest behind?* | Area tertinggal, porsinya dari seluruh selisih, progres dan rencana | `fact_progress_weekly`, `fact_pv_weekly` |
| Apa saja yang terlambat? Tunjukkan di model 3D<br>*What is late? Show it on the 3D model* | Jumlah section, area, modul, blok, dan equipment yang mundur dari baseline, yang terlama lebih dulu, dampaknya ke first gas, dan eksposur denda. Daftar dan harinya sama dengan tombol Exposure di model 3D | `fact_schedule_snapshot`, `fact_lift`, `fact_block_status`, `fact_procurement`, `fact_installation` |
| Berapa aktivitas yang kritis?<br>*How many activities are critical?* | Aktivitas kritis dan mendekati kritis, per fasilitas, float terendah | `fact_schedule_snapshot` |
| Apa yang jatuh tempo dalam 4 minggu ke depan?<br>*What is due in the next 4 weeks?* | Yang mulai, yang selesai, yang kritis, milestone, kesiapan mulai di yard | `fact_schedule_snapshot`, `dim_milestone`, `dim_activity_rel`, `fact_eng_deliverable`, `fact_procurement` |
| Apa milestone berikutnya?<br>*What are the next milestones?* | Yang tercapai, enam berikutnya, yang mundur lebih dari 14 hari | `dim_milestone`, `fact_schedule_snapshot` |
| Bagaimana kesehatan jadwalnya?<br>*How healthy is the schedule?* | Skor DCMA, pemeriksaan yang tidak lolos dan batasnya, float negatif, BEI, CPLI | `fact_schedule_snapshot`, `dim_snapshot`, `dim_activity` |
| Bagaimana status per disiplin?<br>*What is the status by discipline?* | Progres dan rencana per disiplin; satu disiplin kalau disebut ("bagaimana progres piping") | `fact_progress_weekly`, `fact_pv_weekly` |

## Engineering dan procurement

| Pertanyaan | Angka dalam jawaban | Tabel sumber |
|---|---|---|
| Bagaimana status engineering?<br>*What is the status of engineering?* | Progres, IFC terbit dan terlambat, dokumen di review Company, fabrikasi yang menunggu gambar, per disiplin | `fact_eng_deliverable`, `dim_doc`, `dim_activity_rel` |
| Dokumen IFC mana yang menahan fabrikasi?<br>*Which IFC documents hold up fabrication?* | Daftar dokumen dan aktivitas yang ditahan | `fact_eng_deliverable`, `dim_doc`, `dim_activity_rel` |
| Bagaimana status procurement?<br>*What is the status of procurement?* | Progres, purchase order per tahap, yang sudah tiba, pengiriman 8 minggu, long-lead terlambat, paket kerja yang menunggu material | `dim_po`, `fact_procurement`, `dim_activity_rel` |
| Item long-lead mana yang terlambat?<br>*Which long-lead items are late?* | Yang melewati tanggal kebutuhan, float di bawah 4 minggu, yang paling mendesak | `dim_po`, `fact_procurement` |

## Konstruksi dan completion

| Pertanyaan | Angka dalam jawaban | Tabel sumber |
|---|---|---|
| Bagaimana status fabrikasi di yard?<br>*What is the status of fabrication at the yard?* | Erection lambung dalam ton, progres fisik modul, lift-in yang mundur, pekerjaan yang siap mulai | `fact_block_status`, `dim_block`, `fact_module_status`, `fact_lift`, `dim_activity_rel` |
| Modul mana yang paling tertinggal?<br>*Which modules are furthest behind?* | Progres fisik dan rencana per modul, tanggal lift-in dan selisihnya | `fact_module_status`, `fact_lift` |
| Berapa berat topsides terhadap batasnya?<br>*What is the topsides weight against the limit?* | Perkiraan berat, margin, pertumbuhan, modul di atas 95%, titik berat | `fact_weight_report`, `dim_module`, `fact_lift` |
| Bagaimana status instalasi offshore?<br>*What is the status of the offshore installation?* | Progres dan SPI instalasi, yang sudah terpasang per lingkup, yang berikutnya | `fact_installation`, `fact_marine_ops` |
| Bagaimana status fasilitas onshore dan LNG?<br>*What is the status of the onshore plant and the LNG train?* | Progres ORF dan LNG train, work order reaktivasi, tie-in, jendela shutdown berikutnya | `fact_progress_weekly`, `fact_pv_weekly`, `fact_schedule_snapshot`, `dim_calendar_day` |
| Bagaimana status completion dan punch list?<br>*What is the status of completion and punch items?* | ITR A dan B terhadap rencana, punch A dan B terbuka, sertifikat mechanical completion, sistem yang perlu diperhatikan | `fact_completion`, `fact_punch`, `fact_system_cert` |
| Interface mana yang terlambat?<br>*Which interfaces are late?* | Yang melewati tanggal kebutuhan, yang diperkirakan terlambat, eksposur standby | `dim_interface`, `fact_interface` |

## Sumber daya, keselamatan, dan recovery

| Pertanyaan | Angka dalam jawaban | Tabel sumber |
|---|---|---|
| Apakah tenaga kerja kita cukup?<br>*Do we have enough manpower?* | Rata-rata minggu ini dan rencana, puncak, per kontrak, lokasi di bawah 85% | `fact_manpower` |
| Bagaimana produktivitas kita?<br>*How is our productivity?* | Indeks produktivitas 4 minggu dan sejak awal, jam yang diperoleh dan dipakai, paket kerja di bawah 0,85 | `fact_manhour`, `fact_progress_weekly` |
| Bagaimana kinerja keselamatan kita?<br>*What is our safety performance?* | TRIR 12 bulan, kasus per jenis, jam kerja, TRIR per kontrak | `fact_hse`, `fact_kpi_snapshot` |
| Bagaimana jalannya recovery plan?<br>*How is the recovery plan going?* | Work front yang perlu recovery, hari yang pulih dari rencana, aksi yang menunggu keputusan | `fact_recovery_action`, `recovery_plan`, `recovery_action`, `recovery_tracking`, `fact_productivity`, `fact_schedule_snapshot` |

## Biaya, kontrak, dan risiko

| Pertanyaan | Angka dalam jawaban | Tabel sumber |
|---|---|---|
| Bagaimana status biaya kita?<br>*What is our cost status?* | EAC terhadap AFE, perubahan sebulan, komitmen, biaya yang terjadi, contingency terhadap risiko P80 | `fact_eac_monthly`, `fact_evm_monthly`, `fact_commitment`, `fact_contingency`, `fact_qra` |
| Berapa SPI, CPI, dan earned value kita?<br>*What are SPI, CPI and the earned value?* | EV, PV, AC, SPI, CPI, VAC, TCPI, tren 12 bulan | `fact_evm_monthly`, `fact_eac_monthly` |
| Bagaimana cash flow beberapa bulan ke depan?<br>*What is our cash flow for the next months?* | Disertifikasi, dibayar, menunggu pembayaran, kebutuhan 3 bulan, retensi, uang muka | `fact_ipc_payment`, `fact_cashflow`, `fact_forex` |
| Variation order mana yang masih menunggu?<br>*Which variation orders are pending?* | Jumlah dan nilai, yang lebih dari 90 hari, median waktu persetujuan | `fact_vo` |
| Apa dampaknya terhadap waktu dan biaya?<br>*What is the impact on time and cost?* | Pergeseran milestone kontrak, biaya yang ditanggung Company, denda keterlambatan, pemicu terbesar | `fact_event`, `fact_impact`, `fact_schedule_snapshot`, `dim_section` |
| Apa risiko terbesar kita?<br>*What are our largest risks?* | Risiko terbuka, nilai harapan, P50 dan P80, headroom | `dim_risk`, `fact_risk`, `fact_qra`, `fact_contingency` |

## Satu tempat atau satu item

Sebutkan nama atau nomornya: "status modul lima", "gas dehydration", "engine room", "status sumur", "K-2101A". Nomor tag boleh dieja: "ka dua satu nol satu a". Kalau ada beberapa yang cocok, hub menampilkan pilihannya. Jawabannya berisi progres dan rencana, tanggal dan delay, float, disiplin yang tertinggal, lalu jumlah terpasang, punch, ITR, purchase order, berat, dan lift-in sesuai data tempat itu. Tabel sumbernya sama dengan halaman 3D model.

"Buka halaman cost" atau "open the schedule page" membuka halamannya.

## Perintah untuk model 3D

Perintah berlaku dari halaman mana pun. Hub membuka model 3D lebih dulu kalau perlu, melakukan hal yang sama dengan tombolnya, lalu membacakan hasilnya. Tidak ada perintah yang mengubah progres, jadwal, atau biaya.

| Perintah | Yang terjadi |
|---|---|
| Mulai rapat mingguan<br>*Start the weekly review* | Rapat dipandu langkah demi langkah di model. Selama rapat: "lanjut" dan "kembali" (*next*, *back*). |
| Buat laporan mingguan<br>*Make the weekly report* | PDF satu halaman tersimpan di perangkat. |
| Cetak laporan delay detail<br>*Print the detailed delay report* | Jendela cetak terbuka dengan laporan banyak halaman. Sebut tempatnya untuk satu lembar ("cetak lembar M04") atau fasenya untuk area yang tertahan di situ ("cetak laporan delay procurement"). |
| Tampilkan delay procurement di model<br>*Show the procurement delays on the model* | Hanya pekerjaan terlambat dari fase itu yang berwarna: engineering, procurement, konstruksi, instalasi, atau commissioning. Tanpa nama fase ("tampilkan penyebab delay di model"): warna menurut fase yang menahan setiap area. |
| Tampilkan kondisi lapangan hari ini<br>*Show what stands on site today* | Model berganti ke kondisi yang sudah terpasang, lalu status dan temuannya dibacakan. Bisa untuk satu tempat: "tampilkan kondisi lapangan M04". "Kembali ke model desain" mengembalikannya. |
| Percepat M03 dua minggu<br>*Pull M03 forward by two weeks* | Simulasi recovery untuk modul, area, atau nomor tag yang disebut; untuk tag yang ditarik maju pengirimannya. Lamanya bebas: "10 hari", "tiga minggu", "sebulan". Tanpa nama tempat: yang sedang dipilih. |
| Tampilkan perubahan minggu ini di model<br>*Show the changes of this week on the model* | Tampilan Changes. Bisa juga "empat minggu terakhir" atau "tiga bulan terakhir". |
| Catat: yard menambah shift kedua<br>*Note: the yard adds a second shift* | Keputusan dicatat di tempat yang disebut atau yang sedang dipilih. "PIC Budi" menjadi penanggung jawab; "tenggat 10 Januari" atau "minggu depan" menjadi tenggat. Teksnya terbuka untuk diperiksa, karena hasil dengar bisa meleset. |
| Tampilkan keputusan rapat<br>*Show the decisions of the meeting* | Daftar keputusan yang terbuka, yang lewat tenggat lebih dulu. |
| Hapus simulasi recovery<br>*Clear the recovery simulation* | Semua tanggal kembali ke forecast. |

## Aturan highlight

Urutannya tetap: yang kritis dulu, lalu menurut nomor. Status memakai batas yang sama dengan halamannya, juga pada kotak angka di jawaban. Angka yang di halamannya tidak diberi status tetap netral.

| No | Muncul kalau |
|---|---|
| 1 | Milestone akhir diperkirakan mundur lebih dari 14 hari |
| 2 | Ada seksi kontrak yang melewati Time for Completion |
| 3 | Satu area menahan progres kontrak atau proyek lebih dari 0,2 poin |
| 4 | EAC di atas AFE |
| 5 | Ada fabrikasi yang menunggu dokumen IFC |
| 6 | Ada item long-lead yang melewati tanggal kebutuhan |
| 7 | Ada paket kerja yang menunggu material |
| 8 | Ada lift-in modul yang mundur lebih dari 10 hari |
| 9 | Headroom biaya tidak menutup risiko P80 |
| 10 | Ada interface yang terlambat atau diperkirakan terlambat |
| 11 | Ada sertifikat mechanical completion jatuh tempo yang belum ditandatangani |
| 12 | TRIR di atas 0,50 |
| 13 | Perkiraan berat topsides di atas 95% dari batas |
| 14 | Lebih dari 20% aktivitas yang belum selesai berstatus kritis |
| 15 | Ada paket kerja dengan indeks produktivitas 4 minggu di bawah 0,85 |
| 16 | Ada keputusan yang melewati tenggat |

## Dua angka yang mirip tetapi berbeda dasar

Beberapa halaman menimbang progres dengan caranya sendiri. Jawaban menyebut dasarnya, supaya angkanya tidak terdengar bertentangan.

| Angka | Dasar di halamannya | Dasar pada S-curve |
|---|---|---|
| Progres engineering | Jam kerja dokumen | Anggaran aktivitas |
| Progres procurement | Nilai purchase order | Anggaran aktivitas |
| Progres instalasi offshore | Rata-rata semua item instalasi | Anggaran aktivitas |
| Progres modul | Progres fisik di yard | Anggaran aktivitas, termasuk engineering dan procurement modul |

Progres total juga punya dua sumber. Executive Summary membaca snapshot KPI mingguan. Halaman Progress & S-curve membagi earned value dengan jumlah anggaran paket kerja. Keduanya sama selama jumlah anggaran paket kerja sama dengan anggaran kontrak. Rangkuman memakai angka Executive Summary, sedangkan "Berapa progres kita terhadap rencana?" memakai angka halaman Progress. Kalau berbeda, baris sumber menyebut angka Executive Summary. Itu tanda untuk memeriksa `budget_usd` di `dim_wp`.

Kalau sebuah daftar tidak memuat semua kontrak, jawaban untuk "All contracts" menyebutkannya, misalnya "Daftar purchase order hanya memuat K1".

## Mengubah atau menambah pertanyaan

Pertanyaan, perintah, kata yang dikenali, dan bobotnya ada di `src/talk/match.js`. Isi jawabannya ada di `src/talk/answers.js`, dan isi perintahnya di `src/m3/command.js`, dengan nama yang sama. Contoh kalimat untuk uji ada di `tools/d3_questions.txt`. Build berhenti kalau ada pertanyaan yang tidak punya jawaban, perintah yang tidak punya fungsi, atau salah satunya tidak tercantum di dokumen ini.
