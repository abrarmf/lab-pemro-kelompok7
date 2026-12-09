/* Pengaturan PesanDulu. Isi sebelum dipasarkan (Tahap 4). */
window.CONFIG = {
  product: "PesanDulu",
  /* Tidak dipakai lagi: upgrade paket Pro/Bisnis sekarang lewat bayar.html (simulasi
     pembayaran), bukan WhatsApp pribadi. Baris ini sengaja dikosongkan supaya tidak ada
     nomor pribadi yang tertinggal di kode. Kalau nanti ada nomor WA khusus tim (bukan
     pribadi) untuk keperluan lain, baru isi di sini: "6281234567890". */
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
  trialHari: 14,
  /* Rekening contoh yang tampil di halaman bayar.html (SIMULASI, bukan rekening
     sungguhan). Ganti kalau mau tampilannya beda, tapi bayar.html tidak pernah benar-benar
     memproses transfer apapun -- cuma mensimulasikan upgrade paket. */
  pembayaranDemo: {
    bank: "Bank Demo",
    norek: "0000000000",
    atasnama: "Della Selviana"
  }
};
