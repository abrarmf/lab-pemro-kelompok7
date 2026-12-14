# Perhitungan Pemenang

## Aturan

Aturan pemenang sudah tertulis sejak awal project di [README](../README.md): satu produk terbaik dipilih **berdasarkan return iklan (ROAS)**. Kriteria kelima di matriks Tahap 2 ("kemudahan dipasarkan dan diukur return iklannya") juga ditambahkan untuk keperluan ini.

ROAS dihitung dengan rumus:

```
ROAS = pendapatan dari iklan / biaya iklan
```

Seluruh iklan di Tahap 4 adalah konten organik di akun Instagram kelompok, tanpa promosi berbayar, sehingga **biaya iklan setiap produk Rp0**. Pembagian dengan nol membuat ROAS tidak bisa dipakai sebagai angka pembanding. Karena itu aturan dijalankan bertingkat:

1. **Pendapatan terverifikasi dari iklan.** Dengan biaya Rp0, membandingkan ROAS sama dengan membandingkan pendapatan. Pendapatan dihitung dari pembayaran QRIS yang cocok dengan kode unik di nomor pesanan ([ringkasan-penjualan.md](ringkasan-penjualan.md)). Pembayaran dari anggota kelompok dan teman sekelas tidak dihitung.
2. **Return organik.** Bila pendapatan sama, termasuk bila sama-sama belum ada, return iklan diukur dari interaksi reel (suka + komentar), karena interaksi adalah hasil yang dibeli oleh biaya produksi konten.
3. **Aturan seri.** Bila interaksi sama, dipakai interaksi per hari tayang, supaya reel yang tayang lebih awal tidak diuntungkan.

## Data

Diambil dari halaman reel masing-masing pada 14 Desember 2026. Tangkapan layarnya ada di [metrik/](metrik/), dan CSV-nya di [metrik/metrik-akhir-2026-12-14.csv](metrik/metrik-akhir-2026-12-14.csv).

| Produk | Tayang | Hari tayang | Suka | Komentar | Biaya iklan |
|---|---|---|---|---|---|
| KelolaKos | 13 Des 2026 | 2 | 28 | 9 | Rp0 |
| PesanDulu | 11 Des 2026 | 4 | 12 | 0 | Rp0 |
| Tampilin | 12 Des 2026 | 3 | 4 | 0 | Rp0 |
| BeresKos | 11 Des 2026 | 4 | 4 | 0 | Rp0 |
| Responin | 11 Des 2026 | 4 | 3 | 0 | Rp0 |

Hari tayang dihitung dari tanggal tayang sampai 14 Desember, kedua tanggal ikut dihitung.

## Perhitungan

| Produk | ROAS | Interaksi | Interaksi per hari | Pangsa interaksi | Peringkat |
|---|---|---|---|---|---|
| KelolaKos | tidak terdefinisi (biaya Rp0) | 37 | 18,50 | 61,7% | 1 |
| PesanDulu | tidak terdefinisi (biaya Rp0) | 12 | 3,00 | 20,0% | 2 |
| Tampilin | tidak terdefinisi (biaya Rp0) | 4 | 1,33 | 6,7% | 3 |
| BeresKos | tidak terdefinisi (biaya Rp0) | 4 | 1,00 | 6,7% | 4 |
| Responin | tidak terdefinisi (biaya Rp0) | 3 | 0,75 | 5,0% | 5 |
| **Total** | | **60** | | **100%** | |

Langkah 1: pendapatan terverifikasi kelima produk Rp0 ([ringkasan-penjualan.md](ringkasan-penjualan.md)), sehingga seri dan peringkat ditentukan langkah 2. Tampilin dan BeresKos sama-sama 4 interaksi. Seri diputus dengan interaksi per hari: Tampilin 1,33, BeresKos 1,00.

## Uji sensitivitas

Pemenang tidak berubah dengan ukuran lain yang masuk akal:

| Ukuran | KelolaKos | Pesaing terdekat | Pemenang |
|---|---|---|---|
| Suka saja | 28 | PesanDulu 12 | KelolaKos |
| Komentar saja | 9 | semua produk lain 0 | KelolaKos |
| Interaksi per hari tayang | 18,50 | PesanDulu 3,00 | KelolaKos |
| Kenaikan suka 13 ke 14 Des | +14 | BeresKos dan Tampilin +2 | KelolaKos |

Angka 13 Desember diambil dari [lembar metrik minggu 1](../03-pemasaran/metrik/metrik-minggu-1.csv).

## Keputusan

**Pemenang: KelolaKos**, dengan 37 interaksi dari satu reel (28 suka, 9 komentar), atau 61,7% dari seluruh interaksi kelima reel. KelolaKos unggul di semua ukuran pada uji sensitivitas, termasuk setelah disesuaikan dengan lama tayang.

Pendapatan terverifikasi semua produk Rp0, sehingga langkah 1 tidak mengubah hasil. Bila kelak ada pendapatan terverifikasi untuk produk lain yang lebih besar dari KelolaKos, langkah 1 didahulukan dan keputusan ini ditinjau ulang.

## Keterbatasan

- Biaya iklan Rp0 membuat ROAS dalam rupiah tidak bisa dibandingkan; yang dibandingkan adalah return organiknya.
- Jangkauan dan jumlah putar reel hanya tersedia di Instagram Insights akun kelompok dan tidak dipakai di sini.
- Suka dan komentar belum dipilah antara pengguna luar dan teman sekelas, karena nama akun pemberi suka tidak disimpan di repo.
- Periode hitung pendek (2 sampai 4 hari per reel). Pelajaran ini dicatat untuk project berikutnya: periode dan biaya iklan perlu ditetapkan sebelum konten tayang.
