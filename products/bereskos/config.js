/* Pengaturan BeresKos. Isi sebelum dipasarkan (Tahap 4). */
window.CONFIG = {
  product: "BeresKos",
  /* Nomor WhatsApp tim dengan kode negara, tanpa tanda +. Contoh: "6281234567890" */
  waNumber: "628126111055",
  metaPixelId: "",
  ga4Id: "",
  /* Paket langganan. Kuota cucian dan minimal kamar masih asumsi, sesuaikan setelah uji coba. */
  hargaMingguan: 50000,
  kuotaKg: 5,
  minKamar: 5,
  area: "Tembalang, Semarang",
  /* Jadwal tetap mingguan (0 = Minggu, 1 = Senin, ... 6 = Sabtu) */
  jadwal: { jemput: 1, antar: 3, bersih: 6 },
  /* Pilihan paket (harga usulan; Reguler = hargaMingguan di atas) */
  paket: [
    { id: "hemat", nama: "Hemat", harga: 35000, kg: 3, bersih: "2 minggu sekali" },
    { id: "reguler", nama: "Reguler", kg: 5, bersih: "Setiap minggu" },
    { id: "plus", nama: "Plus", harga: 75000, kg: 8, bersih: "Setiap minggu + setrika" }
  ],
  tambahan: { setrika: 15000, ekspres: 10000, perKgLebih: 7000 },
  diskonEmpatMinggu: 10,     /* persen bila bayar 4 minggu sekaligus */
  bonusAjak: 5000            /* potongan 1 minggu per teman yang ikut */
};
