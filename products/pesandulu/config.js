/* Pengaturan PesanDulu. Isi sebelum dipasarkan (Tahap 4). */
window.CONFIG = {
  product: "PesanDulu",
  /* Sengaja dikosongkan supaya tidak ada nomor pribadi di kode. Upgrade paket Pro/Bisnis
     dibayar lewat QRIS di bayar.html. Kalau nanti ada nomor WA khusus tim, isi di sini
     ("6281234567890") dan tombol "Kirim bukti bayar" otomatis muncul di halaman bayar. */
  waNumber: "",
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
