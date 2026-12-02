/* Pengaturan Responin. Isi sebelum dipasarkan (Tahap 4). */
window.CONFIG = {
  product: "Responin",
  /* Nomor WhatsApp tim dengan kode negara, tanpa tanda +. Contoh: "6281234567890" */
  waNumber: "628126111055",
  /* ID Meta Pixel dan Google Analytics 4. Kosongkan bila belum dipakai. */
  metaPixelId: "",
  ga4Id: "",
  /* Paket berbayar */
  paketCepat: { harga: 50000, responden: 100 },
  /* Poin awal untuk pengguna baru */
  poinAwal: 5,
  /* Kalkulator harga pasang survei (harga usulan) */
  hargaPerResponden: 500,
  biayaFilter: 100,            /* per kategori kriteria yang dipersempit, per responden */
  kilatPersen: 25,             /* tambahan bila tenggat <= 3 hari */
  diskon: [[400, 15], [200, 10]], /* [minimal responden, persen diskon] */
  paket: [
    { nama: "Hemat", responden: 50 },
    { nama: "Cepat", responden: 100 },
    { nama: "Skripsi Pro", responden: 200 }
  ]
};
