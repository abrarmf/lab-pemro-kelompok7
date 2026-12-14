# Tahap 4: Pemasaran

Kelima produk dipasarkan secara organik lewat satu akun Instagram kelompok, [@labpemogramankelompok7](https://www.instagram.com/labpemogramankelompok7/). Konten utamanya berupa satu video iklan (Reels) per produk. Unggahan lanjutan berupa carousel dan story disiapkan di [kalender konten 4 minggu](kalender-konten.md).

Status: **selesai**.

| Berkas | Isi |
|---|---|
| [akun.md](akun.md) | Akun media sosial dan tautan tiap produk |
| [kalender-konten.md](kalender-konten.md) | Rencana 3 unggahan per produk per minggu selama 4 minggu, dengan status tayang |
| [konten/](konten/) | Sampul video iklan yang sudah tayang |
| [metrik/](metrik/) | Lembar metrik mingguan (CSV) dan tangkapan layar statistik |

## Video iklan yang sudah tayang

| Produk | Tanggal | Pesan utama | Ajakan | Tautan |
|---|---|---|---|---|
| Responin | 11 Des 2026 | Skripsi mandek karena cari responden; Responin mempertemukan peneliti dan responden sesuai kriteria | Komen A (peneliti) atau B (responden), coba web | [Reel](https://www.instagram.com/labpemogramankelompok7/reel/Dg0zK8VAkgi/) |
| BeresKos | 11 Des 2026 | Cucian dan tugas numpuk; jemput dan antar cucian sesuai jadwal, mulai Rp35.000 per minggu | Pesan sekarang lewat tautan | [Reel](https://www.instagram.com/labpemogramankelompok7/reel/Dg1vaDrAdJh/) |
| Tampilin | 12 Des 2026 | Usaha tidak muncul di Google Maps; cek skor digital usaha dan langkah perbaikannya | Cek skor digital gratis | [Reel](https://www.instagram.com/labpemogramankelompok7/reel/Dg2nQG8gUuU/) |
| PesanDulu | 11 Des 2026 | PO ramai tapi chat berantakan; satu link pesanan dengan rekap otomatis (daftar masak, status bayar, rute antar) | Coba gratis lewat tautan | [Reel](https://www.instagram.com/labpemogramankelompok7/reel/DgzwE31A0E6/) |
| KelolaKos | 13 Des 2026 | Mengelola kos secara manual memakan waktu; data penghuni, pembayaran, dan kamar dalam satu platform | Kelola kos tanpa ribet bersama KelolaKos | [Reel](https://www.instagram.com/labpemogramankelompok7/reel/Dg4vGFDAWOb/) |

<p>
  <img src="konten/iklan-responin.jpg" width="200" alt="Sampul iklan Responin">
  <img src="konten/iklan-bereskos.jpg" width="200" alt="Sampul iklan BeresKos">
  <img src="konten/iklan-tampilin.jpg" width="200" alt="Sampul iklan Tampilin">
  <img src="konten/iklan-pesandulu.jpg" width="200" alt="Sampul iklan PesanDulu">
  <img src="konten/iklan-kelolakos.jpg" width="200" alt="Sampul iklan KelolaKos">
</p>

## Halaman produk siap menerima pembelian

Setiap produk punya landing page di Cloudflare Pages dengan harga yang tercantum, tombol coba gratis, dan halaman bayar QRIS (`bayar.html`) dengan hitung mundur 15 menit dan kode unik untuk mencocokkan pembayaran. Halaman bayar memuat pemberitahuan data dan janji pengembalian uang.

| Produk | Yang bisa dibeli | Harga |
|---|---|---|
| Responin | Survei berbayar dari dasbor | Rp500 per responden, mulai Rp25.000 |
| KelolaKos | Pro, Juragan | Rp5.000 per kamar per bulan (min. Rp25.000); Rp149.000 per bulan |
| Tampilin | Setup Google Maps, Paket Tampil, Paket Laris | Rp99.000 sekali; Rp249.000 dan Rp499.000 per bulan |
| PesanDulu | Pro, Bisnis | Rp29.000 dan Rp79.000 per bulan |
| BeresKos | Hemat, Reguler, Plus (1 atau 4 minggu), tagihan mingguan | Rp35.000, Rp50.000, Rp75.000 per minggu |

## Lanjutan setelah Tahap 4

- [ ] Penuhi 3 unggahan per produk per minggu sesuai kalender.
- [ ] Ubah akun ke mode profesional dan simpan tangkapan layar Insights tiap minggu.
- [ ] Ganti tautan di caption dan bio ke alamat Cloudflare dengan parameter UTM.
- [ ] Isi ID Google Analytics 4 di `config.js` tiap produk supaya pengunjung landing page terhitung.
- [ ] Cantumkan sumber angka di caption. Angka "70% mahasiswa" di caption Responin berasal dari riset JakPat Januari 2025 (sumber T1 di laporan Tahap 2).
- [ ] Cek nama kelima merek di PDKI (pdki-indonesia.dgip.go.id) dan simpan tangkapan layarnya.
