# Rencana Ekspansi KelolaKos

## Dasar

KelolaKos menang dengan 37 interaksi dari satu reel (28 suka, 9 komentar) dalam dua hari tayang, satu-satunya reel yang mendapat komentar ([perhitungan-pemenang.md](perhitungan-pemenang.md)). Pesan yang paling berhasil adalah masalah pengelolaan manual: data penghuni, pembayaran, dan kamar yang tercatat terpisah.

## Fitur yang dibangun berikutnya

1. **Data tersimpan di server dan bisa dibuka di beberapa perangkat.** Versi uji coba menyimpan data di browser perangkat pemilik (dijelaskan di FAQ landing page), sehingga data hilang bila browser dibersihkan dan tidak bisa dipakai bersama penjaga kos. Penyimpanan server bisa memakai pola yang sudah berjalan di PesanDulu (Cloudflare Pages Functions dan KV).
2. **Halaman tagihan untuk penghuni.** Penghuni menerima satu tautan untuk melihat tagihan dan membayar lewat QRIS, tanpa memasang aplikasi. Pembayaran yang dikonfirmasi langsung menandai kamar lunas di denah.
3. **Input data awal dibantu tim.** Tahap 2 mencatat risiko bahwa sebagian pemilik kos berusia lanjut. Layanan ini sudah ada di paket Juragan dan akan ditawarkan juga sebagai sekali bayar.

Umpan balik dari komentar reel dan pengguna uji coba dicatat sebagai Issues di GitHub dan dipakai untuk mengurutkan ulang daftar ini.

## Kanal pemasaran tambahan

- Grup dan komunitas pemilik kos di sekitar kampus Tembalang.
- Kunjungan langsung ke pemilik kos di sekitar kampus dengan demo di HP, karena pemilik kos lebih mudah ditemui langsung daripada lewat media sosial.

## Model pendapatan

| Paket | Harga | Untuk |
|---|---|---|
| Gratis | Rp0 | Sampai 5 kamar |
| Pro | Rp5.000 per kamar per bulan, minimal Rp25.000 | Kos dengan kamar tanpa batas, pengingat massal, laporan CSV |
| Juragan | Rp149.000 per bulan | Beberapa kos, input data dan laporan dibantu tim |

Semua paket berbayar bisa dicoba gratis 14 hari dan dibayar lewat QRIS.

## Target 3 bulan (Januari sampai Maret 2027)

| Ukuran | Target | Dasar |
|---|---|---|
| Pemilik kos memakai versi gratis | 20 | Reel pertama menghasilkan 37 interaksi dalam 2 hari dari akun dengan 3 pengikut |
| Pelanggan Pro berbayar | 5 | Sekitar 1 dari 4 pengguna gratis yang kosnya lebih dari 5 kamar |
| Pendapatan bulanan di akhir Maret | Rp250.000 | 5 kos x rata-rata 10 kamar x Rp5.000 |

Target ini adalah sasaran, bukan hasil. Angka aktualnya dicatat tiap bulan di lembar metrik.
