# PHASE 4 PLAN — CHARACTER STUDIO 360°, TOKO KOIN, ACHIEVEMENT & REWARD CENTER, LEADERBOARD PODIUM 3D (ARENA SUKMA & ARENA SAINS)

> **Fase:** Phase 4 — Character Studio 360°, Toko Koin, Achievement & Reward Center, Leaderboard Podium 3D  
> **Versi Target:** `v.0.10.0-Phase4`  
> **Tanggal Perencanaan:** 03 Desember 2026  
> **Prinsip Utama:** Evolusi terstruktur di atas hasil Phase 1 (Game Lobby), Phase 2 (SUKMA WORLD + SUKMA Academy), dan Phase 3 (Quiz & Exam Arena) tanpa rewrite besar-besaran, menjaga seluruh rute, fitur lama, baseline 17 siswa publik + 440 hasil kuis, serta kompatibilitas ketat `firestore.rules`.

---

## 1. Hasil Audit Kode Eksisting (Pra-Implementasi Phase 4)

Sebelum menulis kode Phase 4, dilakukan audit menyeluruh terhadap modul terkait:

1. **Character 3D & Studio (`src/components/RobloxAvatar3D.tsx`, `src/components/CoinShopModal.tsx`, `src/utils/robloxAvatarBuilder.ts`)**:
   - `RobloxAvatar3D.tsx` sudah mendukung WebGL renderer, rotasi horizontal yaw 360° via pointer drag, pointer look, pemilihan emote, efek rarity/pet/seragam SUKMA, dan fallback ke `RobloxAvatarSnapshot` bila WebGL gagal.
   - **Gap ditemukan**:
     - Belum ada kontrol **zoom kamera** (`+`, `-`, `Reset 100%`, wheel zoom desktop, dan *pinch-to-zoom* sentuh pada tablet/HP), belum ada kontrol *vertical tilt* lembut yang aman, serta belum ada mode putar otomatis (*Turntable 360°*).
     - `CoinShopModal.tsx` masih menaruh kustomisasi dasar gratis (`skinTone`, `hairOrHat`, `face`, `shirt`, `pants`, `background`, `emote`) di panel terlipat terpisah dan mengirim `POST /api/students/:id/shop/equip` satu per satu per klik, bukan mode **Character Studio 360°** yang mendukung *draft kombinasi*, pratinjau item dimiliki vs belum dimiliki, tombol reset/lepas per slot, dan simpan atomik **"Simpan & Kembali ke Lobby"**.
     - Ketika `CoinShopModal` atau `RewardsGiftModal` terbuka di atas `GameLobbyStage`, `showSingleWebGL={canUseWebGL}` di `StudentArena.tsx` sebelumnya tetap menyalakan WebGL hero Lobby secara bersamaan sehingga berisiko melampaui batas konteks WebGL pada iPad/Android.

2. **Toko Koin & Keandalan Transaksi (`src/components/CoinShopModal.tsx`, `src/data/shopCatalog.ts`, `server.ts`)**:
   - Katalog (`SHOP_CATALOG`) sudah selaras 100% dengan `SHOP_ITEM_META` di `server.ts` (topi, kacamata, ekspresi, baju/seragam SUKMA, punggung, latar belakang, pet sahabat, bingkai profil, joget viral) termasuk aturan `tierOnly: 'sd'`, `rewardOnly`, `fridayDrop`, serta diskon level & Event Minggu.
   - **Gap ditemukan**:
     - Klik **`Buka Item`** atau **`Beli Semua`** sebelumnya langsung membeli tanpa dialog konfirmasi eksplisit (risiko salah pencet di layar sentuh dan kurang memperlihatkan rincian harga normal, diskon aktif, total bayar, dan **saldo koin setelah pembelian**).
     - `POST /api/students/:id/shop/buy` di `server.ts` memang mengecek `unlockedItems.includes(itemId)` dan validasi server, namun belum memiliki **`clientTxId` idempotency store** dan belum mencatat **riwayat transaksi belanja Toko Koin** (`GET /api/students/:id/shop/history`) secara terstruktur.
     - Pesan saat koin belum cukup belum menampilkan selisih kekurangan koin secara eksplisit.

3. **Achievement & Reward Center (`src/components/RewardsGiftModal.tsx`, `src/components/AchievementBadges.tsx`, `src/utils/achievements.ts`, `src/utils/quests.ts`)**:
   - `AchievementBadges.tsx` (koleksi medali & progres) dan `RewardsGiftModal.tsx` (klaim misi) saat ini terpisah dan belum merangkum XP level, koin diperoleh vs dibelanjakan, riwayat transaksi toko + riwayat klaim hadiah, serta umpan balik perolehan badge baru.
   - Perlu menyatukan keduanya menjadi **Achievement & Reward Center** (`RewardsGiftModal.tsx` ditingkatkan dengan 4 tab terstruktur) yang terhubung langsung ke Lobby, Profil, dan koleksi.

4. **Leaderboard & Podium 3D (`src/components/SubjectLeaderboard.tsx`, `src/components/RobloxPodium3D.tsx`, `server.ts`)**:
   - `RobloxPodium3D.tsx` sudah merender podium 3D Top-3 (#2 kiri, #1 tengah, #3 kanan) dengan nameplate, level, pet, emote viral, dan pelindung `isDeveloperStudent`.
   - **Gap ditemukan**:
     - `SubjectLeaderboard.tsx` menggunakan `catch {}` senyap ketika `fetch('/api/leaderboard/...')` gagal, tanpa indikator kesalahan yang jelas maupun tombol **"Muat Ulang Peringkat"**.
     - Ketika WebGL gagal/dibatasi perangkat (`webglError`), `RobloxPodium3D.tsx` sebelumnya hanya merender teks placeholder kecil alih-alih tampilan **Podium 2.5D Fallback** lengkap dengan `RobloxAvatarSnapshot`, lencana #1/#2/#3, poin peringkat, dan pet.
     - Penjelasan metrik peringkat (`Nilai + Bonus Streak maks +20`), cakupan periode/mode/filter aktif, serta aturan XP adil (`1× per Mapel`) belum dirangkum dalam panel informasi ringkas yang konsisten.

5. **Integrasi Game Lobby & Keamanan Firestore (`StudentArena.tsx`, `GameLobbyStage.tsx`, `GameLobbyChrome.tsx`, `firestore.rules`)**:
   - `firestore.rules` menerapkan allowlist ketat `hasOnly(...)` pada dokumen `/students/{studentId}` dan `/learning/{studentId}`.
   - **Keputusan Arsitektur Penting**: Jangan menambahkan properti baru pada objek `StudentProfile` (`students.json`) yang disinkronkan ke Firestore! Riwayat transaksi belanja (`ShopTransactionRecord`) dan kunci idempotensi (`clientTxId`) disimpan terpisah pada `/data/shop-transactions.json` di server dan dilayani melalui endpoint khusus `/api/students/:id/shop/history` agar *Cloud Firestore auto-sync* tetap 100% bebas `PERMISSION_DENIED`.

---

## 2. Arsitektur Solusi Phase 4

### A. Character Studio 360° (`RobloxAvatar3D.tsx` + `CoinShopModal.tsx`)
1. **Kontrol Studio 360° & Zoom pada `RobloxAvatar3D.tsx`**:
   - Tambah dukungan props opsional `enableZoom`, `showStudioControls`, dan `autoRotate?: boolean`.
   - Zoom `0.78×` s.d. `1.45×` melalui tombol **`Zoom -`**, **`100%`**, **`Zoom +`**, *pinch-to-zoom* dua jari di layar sentuh, dan *scroll wheel* saat pointer berada di area panggung 3D.
   - Tambah *vertical tilt* lembut terkalibrasi (`pitchRef` dibatasi aman `[-0.22, 0.28]`), toggle **Putar Otomatis 360°**, serta tombol **`Hadap Depan & Reset`** yang mereset sudut rotasi maupun zoom sekaligus.
   - Pertahankan fallback `RobloxAvatarSnapshot` jika WebGL tidak tersedia.
2. **Mode Studio & Simpan Atomik (`CoinShopModal.tsx` + `POST /api/students/:id/avatar/save`)**:
   - Header & navigasi jelas antara **Kustomisasi Studio (Gratis & Dimiliki)** dan **Katalog Toko Koin**.
   - Staging/draft langsung untuk tampilan dasar (`skinTone`, `hairOrHat`, `face`, `shirt`, `pants`, `backItem`, `glasses`, `background`, `pet`, `emote`) + item Toko Koin (pratinjau kombinasi sebelum beli).
   - Tombol **"Simpan & Kembali ke Lobby"** menyimpan seluruh perubahan slot milik siswa secara atomik dalam 1 request (`POST /api/students/:id/avatar/save`), langsung memperbarui state `selectedStudent` di `App.tsx` dan `GameLobbyStage` tanpa reload halaman.

### B. Toko Koin Andal & Transaksional (`CoinShopModal.tsx` + `server.ts`)
1. **Konfirmasi Pembelian Eksplisit**:
   - Baik pembelian satuan (`Buka Item`) maupun pembelian kombinasi (`Beli Pilihan`) wajib melewati **Modal Konfirmasi Pembelian** yang menampilkan:
     - Preview avatar/item, nama item, kategori & rarity.
     - Harga normal, potongan diskon aktif (`Level + Event Minggu`), total bayar bersih.
     - **Saldo saat ini → Estimasi saldo setelah beli**, plus tombol `Batal` dan `Konfirmasi Beli Sekarang`.
2. **Validasi Server, Idempotency & Riwayat Belanja**:
   - `POST /api/students/:id/shop/buy` menerima `clientTxId` opsional. Setiap transaksi tersimpan di `data/shop-transactions.json`.
   - Jika `clientTxId` yang sama dikirim ulang (misalnya double-tap atau retry jaringan), server mengembalikan `{ idempotentReplay: true, student, transaction }` tanpa memotong koin lagi.
   - Endpoint baru `GET /api/students/:id/shop/history` (dilindungi `isAuthorizedForStudent`) menyediakan daftar transaksi pembelian lengkap (nama item, harga asli, diskon, koin dibayar, saldo sesudah, waktu WIB) untuk ditampilkan di Toko Koin maupun Pusat Hadiah.
   - Pesan error koin kurang menampilkan angka kekurangan pasti (`Kurang X Koin lagi`).

### C. Achievement & Reward Center (`RewardsGiftModal.tsx` + `StudentArena.tsx`)
- Evolusi `RewardsGiftModal.tsx` menjadi **Pusat Prestasi & Hadiah (Achievement & Reward Center)** dengan 4 tab:
  1. **Ringkasan**: Progres Level & XP (`Lv.X` + bar menuju level berikutnya), ringkasan saldo koin & hemat diskon, serta sorotan **Medali Terbaru** & **Target Medali Terdekat**.
  2. **Medali & Prestasi**: Integrasi penuh `AchievementBadges` (filter Semua / Diraih / Belum, kriteria pembukaan, progres target, tanggal raih).
  3. **Misi & Event**: Klaim misi harian/mingguan (idempoten di server), pintasan Event Minggu & Misi Jum'at, plus timer jendela WIB.
  4. **Riwayat Hadiah & Belanja**: Gabungan riwayat klaim hadiah (`questHistory`), bonus sesi kuis, dan riwayat belanja Toko Koin (`/api/students/:id/shop/history`).
- Notifikasi pembukaan badge baru di `StudentArena.tsx` dilengkapi tombol pintas **"Lihat di Pusat Prestasi"**.

### D. Leaderboard & Podium 3D (`SubjectLeaderboard.tsx` + `RobloxPodium3D.tsx`)
1. **Podium 2.5D Rich Fallback (`RobloxPodium3D.tsx`)**:
   - Saat WebGL tidak tersedia/gagal, panggung podium tidak kosong: merender Podium Top-3 visual (`#2` kiri, `#1` tengah lebih tinggi dengan mahkota emas, `#3` kanan) lengkap dengan `RobloxAvatarSnapshot`, level badge, skor peringkat, dan pet.
2. **Error Handling Jelas + Transparansi Skor & Periode (`SubjectLeaderboard.tsx`)**:
   - Menampilkan banner peringatan jelas + tombol **"Muat Ulang Peringkat"** bila sinkronisasi `/api/leaderboard/:subjectId` gagal (sambil tetap menjaga data lokal terverifikasi agar tidak blank).
   - Menambahkan **Panel Penjelasan Skor & Periode Aktif** yang merinci rumus poin peringkat (`Nilai + Bonus Streak maks +20`), cakupan filter (`Semua Mapel` vs Mapel, Mode `Inti`/`Komplit`, `Terbaik per Anak` vs `Semua Sesi`), serta aturan privasi/keadilan (`Developer & akun terkunci disembunyikan`).

### E. Integrasi Game Lobby & Penghematan WebGL (`StudentArena.tsx`, `GameLobbyStage.tsx`, `GameLobbyChrome.tsx`, `StudentPersonalProfile.tsx`)
- Enforce single-WebGL budget: `showSingleWebGL={canUseWebGL && !showShopModal && !showRewardsModal && !shareRankEntry}` agar hanya 1 kanvas Three.js aktif di foreground saat modal Studio/Hadiah/Share dibuka.
- Tambah akses cepat di Lobby Stage & Top HUD / Dock / Profil menuju **Studio Avatar 360°**, **Toko Koin**, **Pusat Prestasi & Hadiah**, serta **Podium Juara 3D**, lengkap dengan ringkasan badge terbaru dan jumlah misi siap klaim.

---

## 3. Daftar File Target Phase 4

| File | Jenis Perubahan | Tujuan |
| :--- | :--- | :--- |
| `docs/implementation/*` | Baru / Diperbarui | Rencana, progress, kompatibilitas data, hasil tes, changelog, indeks, laporan akhir Phase 4 |
| `src/types/quiz.ts` | Modifikasi ringan | Tipe `ShopTransactionRecord` & payload respon `/shop/buy`, `/shop/history`, `/avatar/save` |
| `server.ts` | Modifikasi | Store `data/shop-transactions.json`, idempotency `clientTxId` di `/shop/buy`, `GET /api/students/:id/shop/history`, `POST /api/students/:id/avatar/save` |
| `src/components/RobloxAvatar3D.tsx` | Modifikasi | Kontrol zoom (`+/-`, reset, wheel, pinch), pitch lembut, toggle Putar 360°, tombol Studio |
| `src/components/CoinShopModal.tsx` | Modifikasi | Unified Character Studio 360° + Toko Koin, konfirmasi beli, draft kombinasi & simpan atomik, riwayat belanja |
| `src/components/RewardsGiftModal.tsx` | Modifikasi | Evolusi menjadi Achievement & Reward Center 4 tab (Ringkasan, Medali, Misi & Event, Riwayat) |
| `src/components/RobloxPodium3D.tsx` | Modifikasi | Fallback podium 2.5D kaya visual dengan `RobloxAvatarSnapshot` saat WebGL nonaktif |
| `src/components/SubjectLeaderboard.tsx` | Modifikasi | Banner error + retry fetch peringkat, panel info rumus skor & periode aktif, tata letak responsif |
| `src/components/GameLobbyStage.tsx` | Modifikasi | Kartu akses cepat Studio 360°, Pusat Prestasi & Hadiah, dan Podium 3D di Lobby |
| `src/components/GameLobbyChrome.tsx` | Modifikasi | Label & akses konsisten Toko/Studio & Pusat Prestasi |
| `src/components/StudentPersonalProfile.tsx` | Modifikasi | Pintasan Studio Avatar 360° & Pusat Prestasi dari kartu profil siswa |
| `src/components/StudentArena.tsx` | Modifikasi | `showSingleWebGL` guard, penghubung tab awal Toko/Studio & Pusat Prestasi, toast badge terbaru |
| `public/sw.js` | Modifikasi ringan | Bump cache shell ke `arena-sukma-shell-v11` |
