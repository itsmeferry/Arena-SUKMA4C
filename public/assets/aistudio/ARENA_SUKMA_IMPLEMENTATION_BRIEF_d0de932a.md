# ARENA SUKMA — Product Concept & Implementation Brief

> **Nama produk publik:** ARENA SUKMA  
> **Tagline:** Belajar Lebih Seru, Raih Prestasi Lebih Tinggi!  
> **English tagline:** LEARN. PLAY. EXPLORE. ACHIEVE.  
> **Konsep:** The Learning Adventure — dunia belajar 3D yang digamifikasi untuk berbagai jenjang pendidikan.

Dokumen ini menjadi acuan implementasi redesign pada website/aplikasi ARENA SUKMA yang sudah ada. Fokus utamanya adalah **mempertahankan konsep visual dashboard 3D cartoon adventure pada mockup utama**, bukan mengganti arahnya dengan desain lain. Perubahan nama publik dari nama lama menjadi **ARENA SUKMA** adalah perubahan branding; fitur dan sistem lama tetap dijaga.

---

## 1. Arahan utama — jangan salah menangkap desain

Mockup utama yang harus dijadikan referensi visual nomor satu adalah:

- `assets/00-primary-arena-sukma-dashboard-mockup.png`

Inilah gaya yang paling disukai pemilik produk: **3D cartoon adventure, cerah, kaya warna, playful, polished, dan terasa seperti game edukasi premium**. Pertahankan komposisi dan atmosfer tersebut sebagai arah utama:

- Langit biru cerah, awan, pulau-pulau melayang, kastil fantasi, pepohonan, portal bercahaya.
- Karakter siswa 3D yang ekspresif, ditemani pet/companion yang lucu.
- Panel UI rounded, glossy, berlapis, dengan warna biru sebagai warna dasar dan aksen emas/oranye untuk aksi utama serta reward.
- Dashboard terasa hidup seperti game lobby, tetapi informasi belajar tetap jelas dan mudah dibaca.
- Layout desktop dan mobile harus sama-sama dirancang dengan serius.

**Screenshot referensi lainnya** di folder `assets/` dipakai sebagai referensi cakupan fitur, struktur halaman, dan gambaran dunia/area. Screenshot tersebut bukan alasan untuk mengubah gaya visual utama menjadi gelap/minimalis. Gaya final tetap mengikuti mockup utama.

---

## 2. Identitas dan aturan branding

### Identitas publik
- Nama: **ARENA SUKMA**
- Nama dunia: **SUKMA WORLD**
- Tagline Indonesia: **Belajar Lebih Seru, Raih Prestasi Lebih Tinggi!**
- Tagline Inggris: **LEARN. PLAY. EXPLORE. ACHIEVE.**

### Aturan nama
- Semua judul, logo, navigasi, halaman login, dashboard, metadata publik, dan teks UI harus menggunakan **ARENA SUKMA**.
- Jangan tampilkan `ARENA SUKMA4`, `ARENA-SUKMA4`, atau `ARENA SUKMA 4` pada antarmuka publik.
- Nama internal lama, collection Firebase, field database, route, API, atau identifier teknis boleh dipertahankan sementara jika dibutuhkan untuk kompatibilitas data. Jangan melakukan rename database massal tanpa audit migrasi.

### Arah visual
- Gaya: full 3D cartoon adventure.
- Mood: fun, magical, optimistic, adventurous, welcoming.
- Warna utama: sky blue / royal blue.
- Aksen: gold, warm orange, turquoise, violet, fresh green.
- UI: rounded cards, soft shadows, glossy highlights, playful iconography, clear hierarchy.
- Tipografi: ramah anak dan mudah dibaca; hindari font dekoratif untuk teks panjang.
- Jangan membuat seluruh halaman penuh ornamen sampai informasi penting sulit dibaca.

---

## 3. Produk dan sasaran pengguna

ARENA SUKMA adalah platform pembelajaran bergaya petualangan untuk berbagai jenjang. Produk harus mendukung:
- SD
- SMP
- SMA
- Penambahan jenjang/kelas baru pada masa depan

Sistem tidak boleh dikunci hanya untuk kelas 4. Materi, latihan, dan ujian harus dapat ditambahkan dan dikelola secara dinamis dari database/CMS.

### Prinsip arsitektur pembelajaran
Pisahkan **jenjang/kelas akademik** dari **level game**.

Struktur konten yang disarankan:

`Jenjang Pendidikan → Tahun Ajaran → Kelas → Kurikulum → Mata Pelajaran → Semester → Bab → Topik → Materi → Latihan → Ujian`

Level game, XP, koin, badge, dan progres petualangan merupakan lapisan gamifikasi yang terpisah. Siswa yang naik level game tidak otomatis berpindah kelas akademik.

---

## 4. Dunia utama: SUKMA WORLD

SUKMA WORLD adalah pusat navigasi permainan. Gunakan dunia fantasi 3D dengan pulau-pulau tematik, jalur penghubung, landmark, animasi lingkungan, dan portal masuk ke area belajar.

Enam wilayah utama:

| Wilayah | Fokus visual/kategori | Cakupan contoh |
|---|---|---|
| **Math Kingdom** | Kerajaan matematika | Matematika, numerasi, logika, pemecahan masalah |
| **Literacy Forest** | Hutan literasi | Bahasa, membaca, menulis, literasi |
| **Science Galaxy** | Dunia sains/galaksi | IPAS, sains, teknologi, eksperimen |
| **Culture Kingdom** | Kerajaan budaya | Pancasila, sejarah, budaya, agama, sosial |
| **Skill Arena** | Arena keterampilan | Bahasa asing, seni, olahraga, keterampilan |
| **Exam Citadel** | Benteng ujian | Latihan ujian, simulasi sekolah, evaluasi akhir |

Enam wilayah ini adalah **kategori visual**, bukan daftar mata pelajaran yang dikunci di kode. Admin harus dapat menambah, mengubah, mengurutkan, atau menonaktifkan kategori dan mata pelajaran melalui CMS tanpa mengubah kode aplikasi.

### Interaksi peta
- Peta 3D dapat digeser/dijelajahi.
- Setiap pulau memiliki landmark/gedung yang mudah dikenali.
- Status area: terkunci, terbuka, sedang dipelajari, atau selesai.
- Tampilkan penanda misi yang tersedia.
- Transisi kamera/portal saat siswa masuk ke wilayah.
- Sediakan fallback yang ringan untuk perangkat yang tidak mendukung 3D dengan baik.

---

## 5. Struktur halaman dan kebutuhan UI

### 5.1 Beranda / Game Lobby

Ini adalah halaman paling penting dan pusat pengalaman siswa.

**Komponen utama:**
- Latar dunia 3D fantasi sebagai hero/background.
- Avatar siswa dan pet companion yang terlihat jelas.
- Kartu profil: nama, kelas akademik, level game, XP, progress menuju level berikutnya.
- Koin dan mata uang/reward lain.
- Navigasi: Beranda, Jelajahi, Belajar, Ujian, Koleksi/Prestasi, Profil.
- Tombol aksi utama: **Lanjutkan Belajar**.
- Panel misi harian dengan progress.
- Panel ujian mendatang.
- Panel progres belajar.
- Event/tantangan spesial.
- Achievement/badge terbaru.
- Aktivitas terbaru atau rekomendasi belajar.

**Arahan visual:** ikuti komposisi mockup utama. Jangan membuat dashboard menjadi tabel admin. Kartu informasi harus terasa bagian dari game world dan tetap mudah dipindai.

### 5.2 Jelajahi / World Map

- Peta SUKMA WORLD yang interaktif.
- Enam wilayah tematik.
- Pulau/area dengan animasi lingkungan.
- Status wilayah terkunci/terbuka/selesai.
- Penanda misi yang tersedia.
- Ringkasan area saat dipilih.
- Tombol masuk/lanjutkan petualangan.

### 5.3 Learning Center / SUKMA Academy

- Pilih jenjang dan kelas akademik.
- Daftar mata pelajaran dari database.
- Materi dikelompokkan per semester, bab, dan topik.
- Konten mendukung teks, gambar, video, audio, dan ilustrasi 3D.
- Progress per materi dan per bab.
- Rekomendasi materi berikutnya.
- Tombol latihan setelah materi selesai.
- Filter dan pencarian materi.

### 5.4 Quiz & Exam Arena

Mode yang disarankan:
- Latihan santai.
- Tantangan/Challenge.
- Simulasi ujian.
- Boss Challenge (opsional sebagai mode gamifikasi).

**Saat mengerjakan:**
- Soal satu per satu.
- Progress dan timer (timer dapat diatur sesuai jenis ujian).
- Pilihan jawaban/interaksi yang jelas.
- Feedback visual yang sesuai untuk mode latihan.
- Pembahasan setelah menjawab atau setelah sesi berakhir sesuai konfigurasi.
- Indikator streak/combo jika sesuai.
- Simpan jawaban dan hasil dengan aman.

**Hasil akhir:**
- Skor dan ringkasan jawaban.
- Materi yang sudah dikuasai.
- Materi yang perlu ditingkatkan.
- Rekomendasi belajar berikutnya.

Bedakan dengan jelas **latihan santai** dan **ujian resmi/simulasi ujian**. Jangan memberikan petunjuk jawaban atau animasi yang mengganggu ketika mode ujian formal berlangsung.

### 5.5 Character Studio

- Avatar 3D yang dapat diputar 360°.
- Pilihan karakter/penampilan sesuai aturan produk.
- Pakaian, rambut, aksesori, dan item kosmetik.
- Pet companion.
- Emote dan animasi.
- Toko koin.
- Preview item sebelum pembelian.
- Status item: dimiliki, belum dimiliki, sedang dipakai.
- Validasi pembelian dan saldo harus dilakukan di server.

### 5.6 Achievement & Reward

- Album badge.
- Medali pencapaian.
- Koleksi item.
- Riwayat reward.
- Level dan XP.
- Tantangan mingguan/event.
- Hadiah berbasis ketekunan, konsistensi, peningkatan pemahaman, dan pencapaian — bukan hanya kecepatan.

### 5.7 Parent & Teacher Portal

Gunakan UI profesional, lebih tenang dan informatif. Tidak perlu dibuat seperti game.

Fitur:
- Daftar anak/siswa.
- Grafik perkembangan.
- Nilai per mata pelajaran.
- Materi yang belum dikuasai.
- Aktivitas dan riwayat belajar.
- Jadwal ujian.
- Laporan yang dapat dicetak/diunduh sebagai PDF.
- Pengaturan target pembelajaran.
- Untuk guru: pengelolaan kelas dan pemantauan siswa sesuai hak akses.

### 5.8 Admin Content Studio / CMS

Admin dapat mengelola konten tanpa mengedit kode.

Fitur:
- Manajemen jenjang dan kelas.
- Manajemen kurikulum.
- Manajemen mata pelajaran.
- Manajemen semester, bab, topik, dan materi.
- Bank soal.
- Paket latihan dan ujian.
- Jadwal ujian.
- Pengaturan XP, koin, badge, dan reward.
- Pengelolaan event/misi.
- Import/export data (misalnya CSV/JSON) dengan validasi.
- Preview konten sebelum dipublikasikan.
- Status draft/published/archived.
- Log perubahan dan audit aktivitas admin.

---

## 6. Sistem gamifikasi

Pertahankan sistem yang sudah ada dan audit implementasinya sebelum mengubah apa pun.

Elemen gamifikasi:
- XP dan level game.
- Koin dan inventori.
- Badge/achievement.
- Daily quests dan weekly challenges.
- Event terbatas.
- Pet/companion dan item kosmetik.
- Leaderboard opsional dan positif.

Prinsip:
- XP dan koin diberikan berdasarkan aktivitas belajar yang valid.
- Cegah farming, pengulangan tidak sah, manipulasi skor, dan duplikasi reward.
- Semua perhitungan penting divalidasi server-side.
- Jangan mengorbankan kualitas pemahaman demi mengejar kecepatan atau jumlah klik.

---

## 7. Sistem lama yang wajib dipertahankan

Sebelum implementasi, audit repository dan petakan komponen lama. Jangan menghapus atau menulis ulang sistem yang masih berfungsi hanya demi tampilan baru.

| Sistem/komponen lama | Arahan |
|---|---|
| `RobloxAvatar3D` | Pertahankan; integrasikan ke dunia baru dan sesuaikan tema |
| `RobloxPodium3D` | Pertahankan; redesign visual seperlunya |
| `CoinShopModal` | Pertahankan fungsi; redesign UI |
| `QuizSession` | Pertahankan mesin kuis/logika; redesign tampilan |
| `StudentArena` | Evolusikan menjadi Game Lobby baru tanpa menghilangkan fungsinya |
| `ParentHub` | Pertahankan dan redesign profesional |
| `ParentStudentReportModal` | Pertahankan |
| `AchievementBadges` | Pertahankan dan perluas |
| Firebase | Pertahankan konfigurasi, autentikasi, dan data |
| Server API | Pertahankan kontrak API; perluas secara kompatibel |
| PWA | Pertahankan dan uji kembali |
| XP/coin/inventory/anti-farming | Pertahankan aturan dan data; jangan reset |

Nama di tabel adalah identifier teknis yang mungkin sudah ada. Lakukan verifikasi terhadap kode aktual; jangan menganggap nama atau struktur file persis sama sebelum audit.

---

## 8. Teknologi, performa, dan kompatibilitas

Utamakan mempertahankan stack yang telah digunakan proyek. Dari konteks proyek sebelumnya, stack yang perlu diaudit dan dipertahankan bila memang ada:
- React
- TypeScript
- Vite
- Firebase
- Three.js
- Server/API yang sudah berjalan
- PWA

**Jangan mengganti stack atau backend hanya karena preferensi pribadi.** Periksa `package.json`, struktur source, konfigurasi Firebase, API, dan dokumentasi repository terlebih dahulu.

### Performa 3D
- Lazy-load scene dan aset 3D.
- Optimalkan ukuran tekstur/model.
- Dispose geometry, material, texture, dan renderer/resource saat tidak digunakan.
- Kurangi kualitas/resolusi render pada perangkat mobile kelas rendah.
- Pause animasi saat tab/scene tidak aktif.
- Hindari rerender React yang tidak perlu.
- Sediakan loading state dan fallback non-3D.
- Uji pada Android dengan jaringan/perangkat terbatas.

### Responsif
- Desktop: manfaatkan ruang untuk dashboard dan panel informasi.
- Tablet: susun ulang panel agar tidak sesak.
- Mobile: prioritas satu kolom, tombol besar, navigasi mudah dijangkau, teks tetap terbaca.
- Pastikan elemen penting tidak tertutup safe area atau terpotong.

---

## 9. Keamanan dan privasi

- Terapkan role-based access: student, parent, teacher, admin.
- Validasi XP, koin, skor, pembelian, dan reward di server.
- Jangan mempercayai nilai saldo/skor dari client.
- Batasi akses data siswa berdasarkan relasi dan role.
- Pengaturan pembelajaran anak dapat dikendalikan oleh orang tua sesuai desain produk.
- Hindari interaksi sosial terbuka yang tidak termoderasi.
- Jika leaderboard digunakan, buat aman, positif, dan dapat dikontrol.
- Jangan mengekspos data pribadi siswa di URL, log publik, atau leaderboard.

---

## 10. Roadmap implementasi

Implementasikan bertahap. Setelah setiap fase, jalankan build, test, dan regression test.

### Phase 0 — Audit & safety baseline
1. Audit repository dan branch aktif.
2. Catat semua halaman, route, komponen, API, Firebase collections, dan model data.
3. Catat alur login dan role.
4. Catat cara kerja XP, koin, inventory, anti-farming, quiz, dan laporan.
5. Buat backup dan branch fitur sebelum perubahan.
6. Buat daftar risiko kompatibilitas dan rencana rollback.

**Output:** audit report, peta sistem lama, daftar komponen yang akan dipertahankan.

### Phase 1 — Branding & Game Lobby
1. Ubah branding publik menjadi ARENA SUKMA.
2. Terapkan design system 3D cartoon adventure dari mockup utama.
3. Redesign navigasi global.
4. Bangun Game Lobby desktop dan mobile.
5. Integrasikan profil, avatar/pet, XP, koin, misi, progres, event, dan ujian dengan data yang sudah ada.

### Phase 2 — SUKMA WORLD & Learning Center
1. Bangun peta dunia dan enam wilayah.
2. Hubungkan wilayah dengan kategori konten dinamis.
3. Bangun pemilihan jenjang/kelas/mata pelajaran.
4. Bangun materi, bab, topik, dan progress belajar.

### Phase 3 — Quiz & Exam Arena
1. Integrasikan mesin kuis yang ada.
2. Bangun mode latihan dan ujian.
3. Bangun timer, progress, feedback, pembahasan, hasil, dan rekomendasi.
4. Pastikan penyimpanan dan penilaian kompatibel dengan sistem lama.

### Phase 4 — Character Studio & Rewards
1. Integrasikan avatar 3D.
2. Bangun kustomisasi karakter dan pet.
3. Redesign toko koin.
4. Integrasikan badge, reward, event, dan inventori.

### Phase 5 — Parent, Teacher & Admin CMS
1. Redesign portal orang tua.
2. Bangun/rapikan fitur guru dan kelas.
3. Bangun CMS konten multi-jenjang.
4. Tambahkan import/export, preview, dan audit log.

### Phase 6 — Multi-grade, security & optimization
1. Uji beberapa jenjang dan kelas.
2. Uji tambah mata pelajaran baru tanpa perubahan kode.
3. Uji hak akses.
4. Uji performa mobile dan fallback 3D.
5. Regression test seluruh fitur lama.
6. Pastikan PWA dan deployment tetap berfungsi.

---

## 11. Kriteria penerimaan (acceptance criteria)

Implementasi dianggap berhasil jika:

- [ ] Branding publik konsisten menggunakan **ARENA SUKMA**.
- [ ] Tampilan utama mengikuti mockup 3D cartoon adventure yang dilampirkan.
- [ ] Desktop dan mobile sama-sama rapi dan usable.
- [ ] SUKMA WORLD memiliki enam wilayah visual yang dapat dikelola.
- [ ] Mata pelajaran dan materi tidak dikunci di kode.
- [ ] Admin dapat menambah jenjang/kelas/mata pelajaran/materi melalui CMS.
- [ ] Level game terpisah dari kelas akademik.
- [ ] Sistem login, role, dan data lama tetap berfungsi.
- [ ] XP, koin, inventory, anti-farming, dan achievement tidak ter-reset.
- [ ] Kuis dan ujian menyimpan hasil dengan benar.
- [ ] Parent/Teacher Portal dapat melihat data sesuai hak akses.
- [ ] Pembelian dan reward tervalidasi di server.
- [ ] 3D tidak membuat pengalaman mobile menjadi terlalu berat.
- [ ] PWA, build, dan deployment berjalan.
- [ ] Tidak ada route/API/collection lama yang rusak tanpa rencana migrasi.

---

## 12. Master prompt untuk Google AI Studio

Salin prompt berikut ke Google AI Studio setelah menghubungkan repository/proyek yang benar.

```text
Anda bertindak sebagai Senior Product Designer, Senior Frontend Engineer, 3D Web Experience Designer, dan Software Architect.

Saya ingin mengembangkan aplikasi edukasi yang SUDAH ADA menjadi:

ARENA SUKMA
Tagline: Belajar Lebih Seru, Raih Prestasi Lebih Tinggi!
English tagline: LEARN. PLAY. EXPLORE. ACHIEVE.
Konsep: THE LEARNING ADVENTURE.

PENTING: Saya sangat menyukai arah visual mockup utama yang disertakan dalam project brief ini. Pertahankan arah desain itu. Jangan mengganti konsepnya dengan dashboard minimalis, dark UI, atau gaya lain.

ARAH VISUAL UTAMA:
- Full 3D cartoon adventure.
- Dunia fantasi cerah: langit biru, awan, pulau melayang, kastil, pepohonan, portal bercahaya.
- Avatar siswa 3D yang ekspresif dan pet companion.
- UI panel rounded, glossy, playful, polished.
- Warna utama biru dengan aksen emas/oranye, turquoise, violet, dan hijau.
- Terasa seperti game edukasi premium, tetapi konten belajar tetap jelas.
- Buat desktop dan mobile secara responsif.
- Jadikan assets/00-primary-arena-sukma-dashboard-mockup.png sebagai acuan visual nomor satu.
- Screenshot lain adalah referensi cakupan halaman/fitur, bukan pengganti gaya visual utama.

ATURAN BRANDING:
- Semua branding publik harus tepat bertuliskan ARENA SUKMA.
- Jangan tampilkan ARENA SUKMA4, ARENA-SUKMA4, atau ARENA SUKMA 4 pada UI publik.
- Identifier internal lama boleh dipertahankan demi backward compatibility.

ATURAN PALING PENTING: JANGAN MERUSAK SISTEM LAMA.
Sebelum coding:
1. Audit repository, package.json, source tree, routes, components, Firebase, API, database model, auth, PWA.
2. Petakan fitur dan data yang ada.
3. Identifikasi RobloxAvatar3D, RobloxPodium3D, CoinShopModal, QuizSession, StudentArena, ParentHub, ParentStudentReportModal, AchievementBadges, XP, coin economy, inventory, anti-farming, dan fitur lain yang ditemukan.
4. Jangan menganggap nama komponen di brief pasti sama dengan kode aktual; verifikasi.
5. Buat rencana implementasi dan daftar file yang akan disentuh.
6. Jangan hapus data, reset collection, mengganti kontrak API, atau mengganti stack tanpa alasan kuat dan persetujuan.

SASARAN:
Aplikasi harus mendukung SD, SMP, SMA, dan jenjang tambahan di masa depan. Pisahkan level game dari kelas akademik.

STRUKTUR KONTEN:
Jenjang Pendidikan → Tahun Ajaran → Kelas → Kurikulum → Mata Pelajaran → Semester → Bab → Topik → Materi → Latihan → Ujian.
Semua harus dinamis dari database/CMS.

SUKMA WORLD:
1. Math Kingdom — matematika, numerasi, logika.
2. Literacy Forest — bahasa, membaca, menulis, literasi.
3. Science Galaxy — IPAS, sains, teknologi, eksperimen.
4. Culture Kingdom — Pancasila, sejarah, budaya, agama, sosial.
5. Skill Arena — bahasa asing, seni, olahraga, keterampilan.
6. Exam Citadel — latihan ujian, simulasi sekolah, evaluasi.
Enam wilayah ini hanya kategori visual. Admin dapat mengelola kategori dan mata pelajaran tanpa mengubah kode.

HALAMAN YANG DIBUTUHKAN:
1. Beranda / Game Lobby: dunia 3D, avatar, pet, profil, level, XP, koin, misi harian, lanjutkan belajar, progres, ujian mendatang, event, achievement.
2. Jelajahi / World Map: peta interaktif, enam wilayah, status area, misi, transisi.
3. Learning Center / SUKMA Academy: jenjang, kelas, mata pelajaran, semester, bab, topik, materi teks/gambar/video/audio/3D, progress.
4. Quiz & Exam Arena: latihan, challenge, simulasi ujian, boss challenge opsional; soal satu per satu, timer, progress, feedback, pembahasan, hasil dan rekomendasi.
5. Character Studio: avatar 3D 360°, pakaian, aksesori, pet, emote, toko, preview.
6. Achievement & Reward: badge, medali, inventori, riwayat reward, level, XP, tantangan.
7. Parent & Teacher Portal: dashboard profesional, daftar siswa, grafik, nilai, materi yang belum dikuasai, jadwal, laporan PDF, target belajar.
8. Admin Content Studio: CRUD jenjang/kelas/kurikulum/mapel/materi/bank soal/paket ujian/jadwal/reward, import/export CSV/JSON, preview, draft/published, audit log.

IMPLEMENTASI BERTAHAP:
Phase 0: audit dan safety baseline.
Phase 1: branding, design system, navigasi, Game Lobby.
Phase 2: SUKMA WORLD dan Learning Center.
Phase 3: Quiz & Exam Arena.
Phase 4: Character Studio dan Rewards.
Phase 5: Parent, Teacher, Admin CMS.
Phase 6: multi-grade, security, performance, regression test.

TEKNOLOGI:
Pertahankan stack yang sudah digunakan. Audit dahulu apakah proyek menggunakan React, TypeScript, Vite, Firebase, Three.js, server API, dan PWA. Jangan migrasi stack hanya demi preferensi.

PERFORMA:
Lazy-load 3D, optimalkan model/tekstur, dispose resource, pause animasi yang tidak terlihat, turunkan render quality di perangkat lemah, hindari rerender yang tidak perlu, dan sediakan fallback non-3D.

KEAMANAN:
Role student/parent/teacher/admin. Validasi XP, koin, skor, pembelian, dan reward di server. Lindungi data siswa. Jangan mempercayai state client.

CARA KERJA:
- Mulai dengan audit dan laporkan temuan.
- Setelah audit, kerjakan Phase 1 terlebih dahulu.
- Jangan hanya membuat screenshot atau mockup statis; implementasikan UI yang benar-benar terhubung ke data dan navigasi aplikasi.
- Gunakan data yang sudah ada.
- Jika data belum tersedia, gunakan empty state atau seed/demo data yang jelas terpisah, bukan menimpa data produksi.
- Kerjakan per fase, jalankan build/test, dan laporkan file yang berubah.
- Pertahankan semua fitur lama yang masih berfungsi.
- Jangan lanjut ke perubahan database destruktif atau migrasi besar tanpa rencana dan persetujuan.

Mulai sekarang dengan AUDIT REPOSITORY. Jangan langsung melakukan rewrite besar-besaran.
```

---

## 13. Referensi aset dalam paket ini

| File | Kegunaan |
|---|---|
| `assets/00-primary-arena-sukma-dashboard-mockup.png` | **Mockup utama — acuan visual paling penting** |
| `assets/01-world-map-and-learning-regions.jpg` | Referensi SUKMA WORLD dan enam wilayah |
| `assets/02-ui-direction-and-game-lobby-reference.png` | Referensi arah desain halaman lobby dan world |
| `assets/03-world-map-learning-center-quiz-reference.jpg` | Referensi World Map, Learning Center, Quiz |
| `assets/04-quiz-arena-character-studio-rewards-reference.jpg` | Referensi Quiz Arena, Character Studio, Rewards |
| `assets/05-parent-teacher-and-admin-portal-reference.jpg` | Referensi Parent/Teacher Portal dan Admin CMS |
| `assets/06-legacy-system-preservation-reference.jpg` | Catatan sistem lama yang perlu dipertahankan |

### Catatan penting
Mockup adalah referensi arah visual, bukan spesifikasi pixel-perfect atau bukti bahwa fitur telah tersedia. Implementasi harus disesuaikan dengan struktur kode dan data aktual setelah audit repository.
