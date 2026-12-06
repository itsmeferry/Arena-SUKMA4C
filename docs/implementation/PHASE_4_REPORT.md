# PHASE 4 REPORT — CHARACTER STUDIO 360°, TOKO KOIN, ACHIEVEMENT & REWARD CENTER, LEADERBOARD PODIUM 3D

> **Versi Rilis:** `v.0.10.0-Phase4`  
> **Tanggal Selesai:** 03 Desember 2026  
> **Jenjang Didukung:** `ARENA SUKMA` (Kelas 4 SD) & `ARENA SAINS` (Kelas 8 SMP)  
> **Status:** **Selesai, Terkompilasi Bersih & Terverifikasi**

---

## 1. Ringkasan Eksekutif

**Phase 4** menyempurnakan ekosistem motivasi, kustomisasi avatar 3D, transparansi ekonomi koin, pusat prestasi & hadiah, serta podium peringkat kompetisi **tanpa melakukan rewrite besar-besaran** dan dengan **mempertahankan seluruh fitur Phase 1–3** beserta integritas live classroom data (`17` siswa publik, `1` akun developer tersembunyi `stu-ferry`, `440` sesi kuis).

---

## 2. Deliverables Utama Phase 4

### A. Character Studio 360° & Toko Koin (`RobloxAvatar3D.tsx`, `CoinShopModal.tsx`, `server.ts`)
- **Kontrol Kamera Studio 360°**: Pengguna dapat memutar karakter 360°, menyalakan mode putar otomatis (*turntable*), memiringkan sudut pandang vertikal secara halus, melakukan zoom (`0.78×–1.45×`) melalui tombol `+`/`-`/`100%`, scroll mouse, maupun pinch 2 jari layar sentuh, serta mengembalikan sudut kamera lewat tombol **`Reset Tampilan`**.
- **Draft Pratinjau Multi-Slot & Simpan Atomik**: Siswa bebas memadukan warna kulit, rambut/topi, kacamata, ekspresi wajah, baju, celana, sayap/ransel, latar belakang, pet, bingkai, serta emote secara langsung sebelum menekan **`Simpan & Kembali ke Lobby`** (`POST /api/students/:id/avatar/save`).
- **Dialog Konfirmasi Pembelian Eksplisit & Idempotency**: Setiap pembelian tunggal maupun *bundle* kini melewati dialog **`Konfirmasi Beli Item`** yang menampilkan harga normal, diskon level/Event Minggu, biaya akhir, dan simulasi **`Saldo Setelah Beli`**. Setiap konfirmasi memiliki `clientTxId` unik sehingga kiriman ganda tidak pernah memotong saldo dua kali, serta pesan kekurangan koin menampilkan jumlah kekurangan eksak (`Kurang X`).
- **Riwayat Belanja Teraudit**: Transaksi dicatat secara server-authoritative di `data/shop-transactions.json` dan ditampilkan pada tab **Riwayat Belanja** (`GET /api/students/:id/shop/history`).

### B. Achievement & Reward Center Terpadu (`RewardsGiftModal.tsx`, `StudentArena.tsx`)
- Mengonsolidasikan progress XP Adil & Level, saldo Koin & diskon level, seluruh medali `AchievementBadges`, misi harian/mingguan dengan timer WIB & tombol klaim instan, serta gabungan riwayat klaim misi dan transaksi Toko Koin ke dalam **4 tab terstruktur**: **`Ringkasan`**, **`Medali`**, **`Misi & Event`**, dan **`Riwayat`**.
- Menambahkan tombol **`Lihat di Pusat Prestasi`** pada banner selebrasi pencapaian medali baru di lobi.

### C. Leaderboard & Podium 3D Tangguh (`RobloxPodium3D.tsx`, `SubjectLeaderboard.tsx`)
- **Fallback Podium 2.5D Non-WebGL**: Apabila konteks WebGL tidak tersedia atau dibatasi perangkat, `RobloxPodium3D` kini menampilkan panggung podium visual Top 3 (`#2` Perak kiri, `#1` Emas tengah dengan mahkota animasi, `#3` Perunggu kanan) lengkap dengan avatar `RobloxAvatarSnapshot`, lencana peringkat, dan poin.
- **Keandalan Sinkronisasi & Transparansi Skor**: Kegagalan muat peringkat dari server kini menampilkan banner peringatan jelas dan tombol **`Muat Ulang Peringkat`**. Di bawah filter peringkat ditampilkan strip aturan aktif (**Nilai + Bonus Streak maks +20**, XP Adil 1×/mapel, cakupan & periode aktif).
- **Privasi Terjaga**: Akun Developer (`stu-ferry`) dan `lockToken` selalu disaring dari respons publik dan tampilan peringkat.

### D. Integrasi Game Lobby & Penghematan WebGL (`GameLobbyStage.tsx`, `GameLobbyChrome.tsx`, `StudentPersonalProfile.tsx`, `StudentArena.tsx`, `public/sw.js`)
- Menambahkan pintasan langsung **Studio 360°**, **Toko Koin**, **Pusat Prestasi**, dan **Podium Juara** baik pada tampilan desktop maupun mobile tanpa mengganggu tata letak utama lobi.
- Menegakkan batas **Single-WebGL** (`showSingleWebGL`) pada Lobi dan Profil Pribadi sehingga kanvas 3D latar otomatis berganti ke snapshot ringan saat modal Studio 360°, Pusat Hadiah, atau Kartu Share Peringkat dibuka.
- Memperbarui Service Worker PWA ke `arena-sukma-shell-v11`.

---

## 3. Ringkasan Verifikasi & Batasan

- **Lulus Penuh**: `npx tsc --noEmit` (0 error), `npm run lint`, build produksi Vite, paritas 69 item katalog klien–server, seluruh rute SPA (8/8 `HTTP 200`), keamanan otorisasi (`HTTP 403`), simpan avatar atomik, `clientTxId` idempotency, pesan `shortfall`, riwayat transaksi `/shop/history`, regresi API Phase 1–3, serta pemulihan SHA-256 baseline `data/*.json` identik 100%.
- **Batasan Lingkungan**: Pengujian klik browser headless (Playwright/Chromium) tidak dijalankan karena biner browser headless tidak terpasang pada kontainer saat ini (tercatat transparan di `TEST_RESULTS.md`).
- **Kepatuhan Firestore Rules**: Skema `/students` dan `/results` tidak ditambah field asing; seluruh riwayat transaksi belanja disimpan terpisah di `data/shop-transactions.json`.

---

## 4. Kesiapan Fase Berikutnya

Implementasi **Phase 4** telah selesai sepenuhnya. Pengembangan hanya akan dilanjutkan ke **Phase 5** atau **Phase 6** setelah mendapatkan persetujuan eksplisit dari pengguna.
