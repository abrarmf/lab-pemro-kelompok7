# Produk Tahap 3

Lima website statis (HTML, CSS, dan JavaScript tanpa framework) yang dibangun dari lima ide pilihan kelompok. Semua bisa dibuka langsung di browser dan di-hosting gratis di Cloudflare Pages (cara deploy ada di `deploy-cloudflare.sh` di root repo).

| Folder | Produk | Masalah (no. Tahap 1) | Halaman |
|---|---|---|---|
| `responin/` | Responin, bank responden skripsi | 33 | `index.html` (landing), `app.html` (dasbor) |
| `kelolakos/` | KelolaKos, manajemen kos | 45 | `index.html`, `app.html` |
| `tampilin/` | Tampilin, pendamping digital UMKM | 1 | `index.html`, `app.html` |
| `pesandulu/` | PesanDulu, aplikasi pre-order | 7 | `index.html`, `app.html` (penjual), `order.html` (pelanggan) |
| `bereskos/` | BeresKos, langganan laundry dan bersih kamar | 46 | `index.html`, `app.html` (jadwal penghuni) |
| `_shared/` | Komponen bersama | - | `base.css`, `kit.js`, `qris/` (halaman bayar QRIS) |

Setiap produk juga punya `bayar.html` untuk pembayaran QRIS. Isi paket dan teksnya diatur di `bayar.js` masing-masing produk, sedangkan QR, hitung mundur, dan langkah verifikasinya ada di `_shared/qris/qris-bayar.js`.

## Tampilan HP, tablet, dan PC

Setiap aplikasi memakai satu markup dengan tiga tata letak (`_shared/base.css`):

| Layar | Lebar | Navigasi | Isi |
|---|---|---|---|
| HP | di bawah 768px | menu bawah (maks. 5 ikon), jendela muncul dari bawah | satu kolom, tabel berubah jadi kartu |
| Tablet/iPad | 768–1179px | rel ikon di kiri | dua kolom |
| PC | 1180px ke atas | sidebar penuh dengan kartu paket | tiga sampai empat kolom |

Setiap produk punya gaya sendiri sesuai bidangnya: PesanDulu bergaya nota dapur, Tampilin neo-brutalis berani, Responin seperti lembar jurnal akademik, KelolaKos dasbor properti dengan denah kamar, dan BeresKos segar dengan strip jadwal mingguan.

## Validasi isian

Semua form memakai `Kit.form` di `_shared/kit.js`. Aturannya ditulis sebagai atribut di HTML:

| Atribut | Arti |
|---|---|
| `data-type="int"` / `"money"` / `"dec"` | hanya angka; uang otomatis diberi titik ribuan; desimal untuk berat (kg) |
| `data-type="phone"` | nomor WhatsApp Indonesia 10–13 digit, disimpan sebagai 62… |
| `data-type="name"` | huruf saja, angka otomatis dibuang |
| `data-type="url"` + `data-hosts` | tautan wajib dari domain tertentu (misalnya Google Form) |
| `data-type="date"` + `data-min-date` / `data-max-date` | batas tanggal, misalnya `today+2` |
| `min`, `max`, `minlength`, `maxlength`, `required` | batas nilai dan panjang |
| `data-gte="#idLain"` | nilai tidak boleh lebih kecil dari isian lain (usia maks, tanggal kirim) |
| `data-pattern` + `data-pattern-msg` | pola khusus, misalnya nomor kamar atau kode undangan |

Pesan galat muncul tepat di bawah isian, dalam bahasa Indonesia.

## Pengaturan pemasaran (Tahap 4)

Setiap produk punya `config.js`. Isi tiga hal ini:

```js
waNumber: "6281234567890",   // nomor WhatsApp tim, kode negara tanpa +
metaPixelId: "",             // ID Meta Pixel untuk iklan Instagram/Facebook
ga4Id: ""                    // ID Google Analytics 4 (G-XXXXXXX)
```

Tanpa `waNumber`, tombol WhatsApp hanya menampilkan pemberitahuan dan tidak membuka chat. Pixel dan GA4 hanya dipasang bila ID-nya diisi.

## Pelacakan iklan

- Pasang parameter UTM di link iklan, misalnya `.../responin/?utm_source=instagram&utm_medium=paid&utm_campaign=ads1`.
- Sumber kunjungan disimpan di browser dan otomatis ditambahkan di akhir pesan WhatsApp, contoh `(Sumber: instagram / paid / ads1)`. Dengan begitu tim bisa menghitung chat dan penjualan per iklan untuk menghitung ROAS di Tahap 5.
- Event yang dikirim ke Pixel dan GA4: `PageView`, `Lead` (klik tombol WhatsApp), `InitiateCheckout` (pesan paket berbayar), `CompleteRegistration` (mulai memakai aplikasi), serta event khusus tiap produk.

## Menjalankan di komputer sendiri

Dari folder utama repo:

```bash
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000/`.

## Catatan versi uji coba

- Data pengguna disimpan di `localStorage` browser masing-masing, belum ada server atau database.
- Responin dan BeresKos memakai pendekatan concierge: survei berbayar dan langganan dijalankan manual oleh tim selama masa uji coba, dengan pembayaran lewat QRIS dan konfirmasi lewat WhatsApp.
- KelolaKos, Tampilin, dan PesanDulu sudah bisa dipakai penuh oleh satu pengguna di satu perangkat. KelolaKos menyediakan cadangan data ke file JSON.
- Semua harga ada di `config.js` tiap produk dan masih **harga usulan**. Ubah di sana bila kelompok memutuskan lain; halaman landing dan aplikasi ikut berubah.
  - Responin: Rp500 per responden, +Rp100 per kategori filter, kilat +25%, diskon 10% (200+) dan 15% (400+). Paket Hemat 50, Cepat 100, Skripsi Pro 200 responden.
  - KelolaKos: Gratis 5 kamar; Pro Rp5.000 per kamar per bulan (minimal Rp25.000); Juragan Rp149.000 per bulan.
  - Tampilin: mandiri gratis; Setup Google Maps Rp99.000 sekali; Paket Tampil Rp249.000 dan Paket Laris Rp499.000 per bulan.
  - PesanDulu: Gratis (1 batch aktif, 30 pesanan per bulan, 8 menu); Pro Rp29.000 dan Bisnis Rp79.000 per bulan.
  - BeresKos: Hemat Rp35.000, Reguler Rp50.000, Plus Rp75.000 per minggu; tambahan setrika, ekspres, dan kelebihan berat.
- Uji coba Pro (KelolaKos, PesanDulu) dicatat di browser. Pembayaran paket dan tagihan lewat halaman bayar QRIS: QR sudah berisi nominal, berlaku 15 menit, dan diberi kode unik 3 digit supaya tim bisa mencocokkan pembayaran di riwayat transaksi. Setiap tombol bayar mengirim event `InitiateCheckout` dan `Purchase` beserta nilainya untuk perhitungan ROAS.
- Halaman bayar memuat pemberitahuan data (data apa, untuk apa, siapa yang melihat, kapan dihapus) dan janji pengembalian uang bila produk tidak dilanjutkan.
- Kuota laundry dan minimal 5 kamar per gedung BeresKos masih asumsi di `config.js`.
