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
  },
  /* Pembayaran QRIS (bayar.html). "payload" adalah isi QR statis merchant (hasil scan gambar
     img/qris-abrarmf.png). Halaman bayar menambahkan nominal ke payload ini sehingga QR yang
     tampil sudah berisi total bayar, lalu menghitung ulang CRC-nya. */
  qris: {
    payload: "00020101021126570011ID.DANA.WWW011893600915303446493602090344649360303UMI51440014ID.CO.QRIS.WWW0215ID10265784238690303UMI5204561153033605802ID5907AbrarMF6013Kota Semarang6105502716304C3F2",
    merchant: "AbrarMF",
    nmid: "ID1026578423869",
    terminal: "A01",
    gambar: "img/qris-statis.png",       /* QR saja, dipotong dari poster */
    poster: "img/qris-abrarmf.png",       /* poster QRIS asli dari DANA */
    berlakuMenit: 15,
    /* Kode unik 3 digit ditambahkan ke total supaya tim mudah mencocokkan mutasi masuk. */
    kodeUnik: true
  }
};
