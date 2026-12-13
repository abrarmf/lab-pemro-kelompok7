/* Tampilin: isi halaman bayar QRIS. Mesin pembayarannya ada di ../_shared/qris/qris-bayar.js. */
(function () {
  const C = window.CONFIG || {};
  const L = Object.assign({
    setup: { nama: "Setup Google Maps", harga: 99000, satuan: "sekali" },
    tampil: { nama: "Paket Tampil", harga: 249000, satuan: "bulan" },
    laris: { nama: "Paket Laris", harga: 499000, satuan: "bulan" }
  }, C.layanan || {});
  const INFO = {
    setup: { desc: "Usahamu muncul di Maps, rapi.", feat: ["Daftar dan bantu verifikasi", "Deskripsi, jam, kategori", "Unggah 10 foto pertama", "QR minta ulasan siap cetak"] },
    tampil: { desc: "Kami yang mengurus akunmu.", tag: "Paling dicari", feat: ["12 konten Instagram per bulan", "Balas ulasan Google", "Perbarui foto dan promo di Maps", "Laporan bulanan"] },
    laris: { desc: "Tampil plus iklan berbayar.", feat: ["Semua isi Paket Tampil", "Setup dan kelola iklan Meta", "Toko di marketplace", "Laporan mingguan"] }
  };

  window.BAYAR = {
    produk: "Tampilin",
    kode: "TMP",
    store: "tampilin_bayar",
    ikon: "sparkle",
    awal: "tampil",
    paket: () => ["setup", "tampil", "laris"].filter((k) => L[k]).map((k) => Object.assign({ id: k }, L[k], INFO[k])),
    form: {
      usaha: { label: "Nama usaha", ph: "Bakso Pak Darmo" },
      waHint: "Tim mengabari status pembayaran dan mulai kerja lewat nomor ini.",
      catatanPh: "Contoh: lokasi usaha belum ada di Google Maps"
    },
    pembeli() {
      const app = Kit.store("tampilin_v2").get(null);
      return app && app.usaha ? { usaha: app.usaha.nama, wa: app.usaha.wa } : {};
    },
    selesai: { proses: (o) => o.item.nama + " mulai dikerjakan", app: { href: "app.html", label: "Buka Tampilin" } }
  };
})();
