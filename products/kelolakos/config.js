/* Pengaturan KelolaKos. Isi sebelum dipasarkan (Tahap 4). */
window.CONFIG = {
  product: "KelolaKos",
  /* Nomor WhatsApp tim dengan kode negara, tanpa tanda +. Contoh: "6281234567890" */
  waNumber: "08126111055",
  metaPixelId: "",
  ga4Id: "",
  /* Paket (harga usulan, ubah sesuai keputusan kelompok) */
  paket: {
    gratisKamar: 5,                                   /* batas kamar paket Gratis */
    pro: { nama: "Pro", perKamar: 5000, minimum: 25000 },  /* per kamar per bulan */
    juragan: { nama: "Juragan", harga: 149000 }       /* dibantu tim, banyak lokasi */
  },
  trialHari: 14
};
