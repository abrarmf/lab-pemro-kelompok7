# Penghapusan Data

Janji di pemberitahuan data halaman bayar: data dipakai untuk memproses pesanan, dilihat oleh tim produk (Kelompok 7) dan dosen, dan dihapus paling lambat akhir semester.

## Di mana data tersimpan

| Data | Tempat | Siapa yang bisa melihat |
|---|---|---|
| Data kos, penghuni, pesanan, dan survei yang diisi pengguna di aplikasi | Browser perangkat pengguna (`localStorage`) | Pengguna sendiri |
| Data pemesan di halaman bayar (nama, nama usaha, nomor WhatsApp) | Browser perangkat pembeli, dan chat WhatsApp tim bila pembeli mengirim konfirmasi | Pembeli dan tim |
| Pesanan pelanggan PesanDulu yang disinkronkan | Cloudflare KV project PesanDulu | Tim |
| Riwayat transaksi QRIS | Aplikasi penerima QRIS tim | Tim |

Data pengguna tidak pernah disimpan di repo ini.

## Rencana dan catatan penghapusan

| Produk | Tindakan | Batas waktu | Tanggal penghapusan |
|---|---|---|---|
| Responin, Tampilin, PesanDulu, BeresKos | Hapus chat konfirmasi pembeli, kosongkan KV PesanDulu, hapus catatan pesanan | Akhir semester | 1 Januari 2027 |
| KelolaKos (dilanjutkan) | Kirim pemberitahuan data baru ke pengguna; yang tidak setuju dihapus | Sebelum ekspansi dimulai | 1 Januari 2027 |

Data di browser pengguna dihapus oleh pengguna sendiri dengan membersihkan data situs di browser.
