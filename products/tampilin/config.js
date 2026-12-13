/* Pengaturan Tampilin. Isi sebelum dipasarkan (Tahap 4). */
window.CONFIG = {
  product: "Tampilin",
  /* Nomor WhatsApp tim dengan kode negara, tanpa tanda +. Contoh: "6281234567890" */
  waNumber: "6281390222235",
  metaPixelId: "",
  ga4Id: "",
  /* Layanan berbayar "Dibantu Tim" (harga usulan, ubah sesuai keputusan kelompok) */
  layanan: {
    setup: { nama: "Setup Google Maps", harga: 99000, satuan: "sekali" },
    tampil: { nama: "Paket Tampil", harga: 249000, satuan: "bulan" },
    laris: { nama: "Paket Laris", harga: 499000, satuan: "bulan" }
  }
  /* Pembayaran QRIS ada di bayar.html. Paketnya diambil dari "layanan" di atas,
     isi QRIS-nya dari ../_shared/qris/qris-bayar.js (dipakai kelima produk). */
};
