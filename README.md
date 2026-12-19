# Project Lab Pemrograman: Kelompok 7

Repositori project kelompok mata kuliah Lab Pemrograman. Project ini mencari masalah nyata di sekitar kita, mengubahnya menjadi produk startup teknologi, memasarkannya, lalu memilih satu produk terbaik berdasarkan return iklan (ROAS) untuk UAS.

**Status: project selesai. Produk pemenang: [KelolaKos](https://kelolakos-kelompok7.pages.dev/)**, aplikasi manajemen kos, dengan 37 interaksi iklan (61,7% dari seluruh interaksi kelima produk). Lihat [04-hasil/](04-hasil/).

## Dokumen Progres

Seluruh progres ditulis dan diperbarui di Google Docs:

**[Project Lab Pemrograman Kelompok 7 (Google Docs)](https://docs.google.com/document/d/16aSvFR3YMYhze5wWnqOkAYhEtFiXd0POj03iUIaPNCU/edit?usp=sharing)**

Tahap 1 ada di tab "Tab 1", Tahap 2 di tab "Tahap 2", Tahap 3 di tab "Tahap 3", Tahap 4 di tab "Tahap 4", dan Tahap 5 beserta kesimpulan di tab "Tahap 5". Salinan PDF-nya ada di [laporan.pdf](laporan.pdf), dan slide presentasinya di [slide.pdf](slide.pdf).

Akun pemasaran: **[@labpemogramankelompok7 di Instagram](https://www.instagram.com/labpemogramankelompok7/)**

## Anggota

- Abrar Mohammad Fathur
- Della Selviana
- Intan Dyah Larasati
- Muhammad Dezra Aria
- Yohanes Bosco Krishna K.

## Tahapan dan Progres

| Tahap | Kegiatan | Status |
|---|---|---|
| 1 | Mengumpulkan 50 permasalahan bisnis beserta data pendukung | Selesai |
| 2 | Analisis kelayakan bisnis (bisa disolusikan produk, kemauan membayar, pesaing, validasi pasar) | Selesai |
| 3 | Membangun minimal 5 produk startup teknologi (website, mobile app, desktop app, IoT) | Selesai (versi uji coba, diperbarui) |
| 4 | Memasarkan 5 produk secara organik atau berbayar | Selesai, lihat [03-pemasaran/](03-pemasaran/) |
| 5 | Menentukan 1 winning product berdasarkan return iklan tertinggi | Selesai: KelolaKos, lihat [04-hasil/](04-hasil/) |

## Ringkasan Tahap 2

Ke-50 masalah dinilai dengan lima kriteria (solusi produk, kemauan membayar, ruang dari pesaing, bukti pasar, dan kemudahan diiklankan), masing-masing berskala 1 sampai 5. Hasilnya: 5 masalah layak, 19 dapat dipertimbangkan, dan 26 kurang layak.

Setelah diskusi, setiap anggota mengusulkan satu ide, dan lima produk berikut dipilih untuk Tahap 3:

| No | Produk pilihan kelompok | Skor (dari 25) |
|---|---|---|
| 33 | Bank responden skripsi | 21 |
| 45 | Manajemen kos untuk pemilik | 20 |
| 1 | Visibilitas digital UMKM | 19 |
| 7 | Form pre-order dan rekap pesanan | 19 |
| 46 | Langganan laundry dan bersih kamar kos | 17 |

Langganan laundry dan bersih kamar berskor 17 karena butuh mitra laundry dan petugas kebersihan di lapangan, tetapi dipilih karena pendapatannya berulang setiap minggu. Sewa barang antarwarga dan mahasiswa (no. 31, skor 18) menjadi cadangan pertama.

Rincian skor, pesaing, dan rencana validasi ada di tab "Tahap 2" pada Google Docs.

## Tahap 3: Lima Produk

Kelima produk dibuat sebagai website statis (HTML, CSS, JavaScript) dengan tata letak berbeda untuk HP, tablet/iPad, dan PC. Setiap produk punya halaman landing untuk pemasaran, aplikasi versi uji coba (MVP), validasi isian yang ketat, dan paket berbayar. Tampilan tiap produk dibuat unik sesuai bidangnya.

Halaman utama semua produk: **https://lab-pemro-kelompok7.pages.dev/** (di-hosting di Cloudflare Pages).

| Produk | Masalah | Fitur utama | Website |
|---|---|---|---|
| Responin | Bank responden skripsi (no. 33) | Profil responden, survei sesuai kriteria dengan uji perhatian dan kode penyelesaian, level poin, pasang survei 4 langkah dengan kalkulator harga, pantau target | [Buka](https://responin-kelompok7.pages.dev/) |
| KelolaKos | Manajemen kos (no. 45) | Denah kamar berwarna, penghuni dengan kontrak dan deposit, tagihan dengan denda harian, pembayaran bertahap, pengeluaran dan laba bersih, paket Pro per kamar | [Buka](https://kelolakos-kelompok7.pages.dev/) |
| Tampilin | Visibilitas digital UMKM (no. 1) | Cek skor 11 pertanyaan, rencana "langkah berikutnya" dengan teks siap tempel, kalender konten, balas dan minta ulasan, caption promo, halaman link, pantau hasil, layanan dibantu tim | [Buka](https://tampilin-kelompok7.pages.dev/) |
| PesanDulu | Pre-order katering dan PO (no. 7) | Batch PO dengan kuota, tanggal tutup, dan DP; link pesanan dengan ongkir per area; impor dari chat; pembayaran DP/lunas; daftar masak; rute antar; data pelanggan; paket Pro | [Buka](https://pesandulu-kelompok7-esq.pages.dev/) |
| BeresKos | Laundry dan bersih kamar kos (no. 46) | Paket Hemat/Reguler/Plus, jadwal mingguan, catat berat cucian, tambahan setrika dan ekspres, tagihan mingguan, lewati minggu, kumpulkan kamar segedung dengan kode undangan | [Buka](https://bereskos-kelompok7.pages.dev/) |

Setiap produk menerima pembayaran lewat halaman bayar QRIS (`bayar.html`) dengan hitung mundur 15 menit dan kode unik. Nomor WhatsApp tim, Meta Pixel, dan Google Analytics diatur di `config.js` tiap produk; panduannya ada di [products/README.md](products/README.md).

## Tahap 4: Pemasaran

Kelima produk dipasarkan secara organik lewat satu akun Instagram kelompok, [@labpemogramankelompok7](https://www.instagram.com/labpemogramankelompok7/), dengan satu video iklan (Reels) per produk. Kalender konten 4 minggu (11 Desember 2026 sampai 7 Januari 2027) disiapkan untuk unggahan lanjutan.

| Produk | Video iklan | Tayang |
|---|---|---|
| Responin | [Reel: skripsi mandek karena cari responden](https://www.instagram.com/labpemogramankelompok7/reel/Dg0zK8VAkgi/) | 11 Des 2026 |
| BeresKos | [Reel: cucian dan tugas numpuk](https://www.instagram.com/labpemogramankelompok7/reel/Dg1vaDrAdJh/) | 11 Des 2026 |
| Tampilin | [Reel: usaha tidak muncul di Google Maps](https://www.instagram.com/labpemogramankelompok7/reel/Dg2nQG8gUuU/) | 12 Des 2026 |
| PesanDulu | [Reel: PO ramai tapi chat berantakan](https://www.instagram.com/labpemogramankelompok7/reel/DgzwE31A0E6/) | 11 Des 2026 |
| KelolaKos | [Reel: urus kos jadi lebih mudah](https://www.instagram.com/labpemogramankelompok7/reel/Dg4vGFDAWOb/) | 13 Des 2026 |

Isi folder [03-pemasaran/](03-pemasaran/):

- [akun.md](03-pemasaran/akun.md): akun media sosial dan tautan tiap produk
- [kalender-konten.md](03-pemasaran/kalender-konten.md): rencana konten 4 minggu dengan status tayang
- [metrik/](03-pemasaran/metrik/): lembar metrik mingguan (CSV) dan tangkapan layar statistik
- [konten/](03-pemasaran/konten/): sampul video iklan

Setiap pembayaran QRIS punya nomor pesanan dan kode unik 3 digit, sehingga bisa dicocokkan dengan riwayat transaksi tanpa menyimpan data pembeli di repo.

## Tahap 5: Produk Pemenang

Pemenang ditentukan dengan aturan yang ditulis sejak awal project: return iklan (ROAS = pendapatan dari iklan / biaya iklan). Kelima iklan adalah konten organik dengan biaya Rp0, sehingga return iklan dibandingkan dari pendapatan terverifikasi lalu dari interaksi reel (suka + komentar), dengan interaksi per hari tayang sebagai pemutus seri.

| Peringkat | Produk | Suka | Komentar | Interaksi | Per hari tayang |
|---|---|---|---|---|---|
| 1 | **KelolaKos** | 28 | 9 | 37 | 18,50 |
| 2 | PesanDulu | 12 | 0 | 12 | 3,00 |
| 3 | Tampilin | 4 | 0 | 4 | 1,33 |
| 4 | BeresKos | 4 | 0 | 4 | 1,00 |
| 5 | Responin | 3 | 0 | 3 | 0,75 |

Data dicek 14 Desember 2026, dengan tangkapan layar di [04-hasil/metrik/](04-hasil/metrik/). KelolaKos unggul di semua ukuran pada uji sensitivitas.

Isi folder [04-hasil/](04-hasil/):

- [perhitungan-pemenang.md](04-hasil/perhitungan-pemenang.md): aturan, perhitungan ROAS dan return iklan, uji sensitivitas
- [kenapa-kalah/](04-hasil/kenapa-kalah/): catatan untuk Responin, Tampilin, PesanDulu, dan BeresKos
- [rencana-ekspansi.md](04-hasil/rencana-ekspansi.md): fitur berikutnya, kanal tambahan, model pendapatan, dan target 3 bulan KelolaKos
- [ringkasan-penjualan.md](04-hasil/ringkasan-penjualan.md) dan [penghapusan-data.md](04-hasil/penghapusan-data.md)
- [KENAPA-KAMI.md](KENAPA-KAMI.md): KelolaKos dibanding buku catatan, spreadsheet, dan Mamikos

## Kesimpulan

Dari 50 masalah di Tahap 1, lima dinilai layak di Tahap 2 dan dibangun menjadi produk yang bisa dicoba dan dibayar di Tahap 3. Kelimanya dipasarkan lewat satu video iklan per produk di Tahap 4, dan KelolaKos menjadi pemenang di Tahap 5. Pesan iklan yang paling berhasil adalah masalah sehari-hari yang jelas pemiliknya: pemilik kos yang masih mengelola data penghuni, pembayaran, dan kamar secara manual. Produk dengan skor riset tertinggi (Responin) justru mendapat interaksi paling rendah, sehingga validasi lewat pasar terbukti tetap perlu setelah riset meja.

## Cara Menjalankan

**Versi online (tanpa instalasi):** buka https://lab-pemro-kelompok7.pages.dev/ lalu pilih produk. Produk pemenang langsung di https://kelolakos-kelompok7.pages.dev/.

**Dari salinan repo (lokal):** semua produk berupa situs statis HTML, CSS, dan JavaScript, sehingga tidak perlu instalasi paket. Data yang dimasukkan tersimpan di browser (`localStorage`).

```bash
git clone https://github.com/abrarmf/lab-pemro-kelompok7.git
cd lab-pemro-kelompok7
python -m http.server 8000
```

Lalu buka di browser:

- Halaman utama: http://localhost:8000/
- KelolaKos: http://localhost:8000/products/kelolakos/
- Responin, Tampilin, PesanDulu, BeresKos: ganti `kelolakos` dengan `responin`, `tampilin`, `pesandulu`, atau `bereskos`

Server harus dijalankan dari folder root repo karena setiap produk memuat `../_shared/`. Tanpa Python, bisa juga memakai `npx serve .` atau ekstensi Live Server di VS Code. Fitur "Sinkron pesanan online" PesanDulu memakai Cloudflare Pages Functions dan KV, jadi hanya aktif di versi online; fitur lainnya berjalan penuh secara lokal.

**Deploy ulang ke Cloudflare Pages:** `npx wrangler login`, lalu `bash deploy-cloudflare.sh`.

## Struktur Repositori

```
index.html        halaman utama yang menautkan kelima produk
03-pemasaran/     akun, kalender konten, metrik mingguan, dan materi iklan Tahap 4
04-hasil/         perhitungan pemenang, kenapa kalah, rencana ekspansi, penjualan, dan penghapusan data (Tahap 5)
KENAPA-KAMI.md    alasan produk pemenang dibanding alternatifnya
laporan.pdf       salinan PDF laporan lengkap Tahap 1 sampai 5
slide.pdf         slide presentasi hasil akhir
deploy-cloudflare.sh  deploy kelima produk dan halaman utama ke Cloudflare Pages
products/
  _shared/        komponen bersama (base.css: tata letak HP/tablet/PC, kit.js: validasi, ikon, pelacakan,
                  qris/: halaman bayar QRIS dengan hitung mundur)
  responin/       bank responden skripsi
  kelolakos/      manajemen kos
  tampilin/       pendamping digital UMKM
  pesandulu/      aplikasi pre-order
  bereskos/       langganan laundry dan bersih kamar
```
