/* Pengaturan PesanDulu. Isi sebelum dipasarkan (Tahap 4). */
window.CONFIG = {
  product: "PesanDulu",
  /* Nomor WhatsApp tim dengan kode negara, tanpa tanda +. Contoh: "6281234567890" */
  waNumber: "6281381037869",
  metaPixelId: "",
  ga4Id: "",
  /* Paket berlangganan (harga usulan, ubah sesuai keputusan kelompok) */
  paket: {
    gratis: { pesananPerBulan: 30, batchAktif: 1, menu: 8 },
    pro: { nama: "Pro", harga: 29000 },
    bisnis: { nama: "Bisnis", harga: 79000 }
  },
  /* Lama uji coba gratis paket Pro (hari) */
  trialHari: 14
};
