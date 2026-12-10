# README Maintenance Standard

Dokumen ini menjaga README utama tetap konsisten dari satu pembaruan ke pembaruan berikutnya.

## Aturan wajib
1. **Jangan mengganti urutan dan nama bagian utama** README tanpa keputusan maintainer.
2. Gunakan `docs/templates/README_TEMPLATE.md` sebagai acuan struktur; README utama boleh lebih rinci, tetapi urutan bab dan gaya visual harus konsisten.
3. Pertahankan banner header di `docs/readme/pintarverse-header.svg` dan banner bagian di `docs/readme/sections/`. Gunakan path relatif repository, bukan URL sementara.
4. Setiap fitur baru harus masuk ke bagian fitur yang sesuai; perubahan versi/tanggal harus konsisten dengan `CHANGELOG.md`.
5. Screenshot wajib berasal dari aplikasi aktual, memakai alt text deskriptif, dan path yang memang ada di repository.
6. Jangan menambahkan klaim fitur, endpoint, versi, statistik, atau status build yang belum diverifikasi dari source/config/workflow.
7. Instruksi instalasi harus cocok dengan `package.json`, workflow, dan file konfigurasi terkini.
8. Bagian lisensi harus identik dengan lisensi yang benar-benar tercantum di file `LICENSE`. Jangan menebak atau menyalin lisensi dari repository lain.
9. Jangan menghapus atau memindahkan bagian hanya untuk mempersingkat README; pindahkan detail ke dokumentasi khusus dan tautkan dengan jelas.
10. Semua pembaruan README dilakukan pada branch `main` setelah peninjauan perubahan, kecuali maintainer menetapkan workflow lain.

## Checklist setiap pembaruan
- [ ] Header dan seluruh banner bagian tetap tampil.
- [ ] Daftar isi dan anchor cocok dengan heading.
- [ ] Semua tautan internal dan gambar memakai path valid.
- [ ] Versi dan tanggal cocok dengan CHANGELOG/release.
- [ ] Fitur, endpoint, perintah, dan struktur folder diverifikasi.
- [ ] Lisensi sesuai file LICENSE.
- [ ] Tidak ada token, password, private key, atau data pribadi.
- [ ] Perubahan README tidak mengubah kode aplikasi.
