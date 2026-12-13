/* PesanDulu: isi halaman bayar QRIS. Mesin pembayarannya ada di ../_shared/qris/qris-bayar.js.
   Paket dibuka di dasbor begitu pembeli menekan "Saya sudah bayar"; tim tetap mencocokkan
   pembayarannya lewat riwayat transaksi QRIS. */
(function () {
  const C = window.CONFIG || {};
  const P = Object.assign({ pro: { nama: "Pro", harga: 29000 }, bisnis: { nama: "Bisnis", harga: 79000 } }, C.paket || {});
  const db = Kit.store("pesandulu_v2");
  const app = () => { const S = db.get(null); return S && S.v === 2 && S.toko ? S : null; };

  window.BAYAR = {
    produk: "PesanDulu",
    kode: "PSD",
    store: "pesandulu_bayar",
    ikon: "utensils",
    awal: "pro",
    paket: () => [
      { id: "pro", nama: "Paket " + P.pro.nama, harga: P.pro.harga, satuan: "bulan", tag: "Paling dipilih",
        desc: "Untuk jualan PO rutin.", feat: ["Pesanan tanpa batas", "Batch PO dan menu tanpa batas", "Kabari pelanggan setiap batch baru", "Rekap CSV"] },
      { id: "bisnis", nama: "Paket " + P.bisnis.nama, harga: P.bisnis.harga, satuan: "bulan",
        desc: "Untuk usaha dengan banyak pesanan.", feat: ["Semua fitur Pro", "Laporan laba per batch", "Prioritas bantuan tim"] }
    ],
    cegah() {
      if (app()) return null;
      return { ikon: "store", judul: "Siapkan tokomu dulu", teks: "Buat toko dan batch PO pertama sebelum upgrade paket.", href: "app.html", label: "Buka dasbor PesanDulu" };
    },
    form: {
      usaha: { label: "Nama toko", ph: "Dapur Bu Rini" },
      waHint: "Tim mengabari status pembayaran lewat nomor ini.",
      catatanPh: "Opsional"
    },
    pembeli() { const S = app(); return S ? { usaha: S.toko.nama, wa: S.toko.wa } : {}; },
    setelahBayar(o) {
      const S = app();
      if (!S) return "";
      S.plan = { tier: o.item.id, trialEnd: null, trialUsed: true, ref: o.ref };
      db.set(S);
      return o.item.nama + " sudah aktif di dasbor tokomu.";
    },
    selesai: { proses: (o) => o.item.nama + " aktif penuh", app: { href: "app.html", label: "Buka dasbor" } }
  };
})();
