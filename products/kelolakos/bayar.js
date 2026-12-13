/* KelolaKos: isi halaman bayar QRIS. Mesin pembayarannya ada di ../_shared/qris/qris-bayar.js.
   Harga Pro mengikuti jumlah kamar di aplikasi (per kamar per bulan, ada harga minimal). */
(function () {
  const C = window.CONFIG || {};
  const P = Object.assign({ gratisKamar: 5, pro: { nama: "Pro", perKamar: 5000, minimum: 25000 }, juragan: { nama: "Juragan", harga: 149000 } }, C.paket || {});
  const db = Kit.store("kelolakos_v2");
  const app = () => db.get(null);
  const kamar = () => { const S = app(); return S && S.kamar ? S.kamar.length : 0; };

  window.BAYAR = {
    produk: "KelolaKos",
    kode: "KLK",
    store: "kelolakos_bayar",
    ikon: "building",
    awal: "pro",
    paket() {
      const n = kamar(), harga = Math.max(P.pro.minimum, n * P.pro.perKamar);
      return [
        { id: "pro", nama: "Paket " + P.pro.nama, harga, satuan: "bulan", tag: "Paling dipilih",
          desc: n ? "Untuk " + n + " kamar (" + Kit.rp(P.pro.perKamar) + "/kamar)." : Kit.rp(P.pro.perKamar) + "/kamar, minimal " + Kit.rp(P.pro.minimum) + ".",
          feat: ["Kamar tanpa batas", "Pengingat tagihan massal", "Laporan CSV", "Riwayat pembayaran lengkap"] },
        { id: "juragan", nama: "Paket " + P.juragan.nama, harga: P.juragan.harga, satuan: "bulan",
          desc: "Untuk beberapa kos, dibantu tim.",
          feat: ["Semua fitur Pro", "Banyak lokasi kos", "Input data awal dibantu tim", "Prioritas bantuan WhatsApp"] }
      ];
    },
    form: {
      usaha: { label: "Nama kos", ph: "Kos Melati Tembalang" },
      waHint: "Tim mengabari status pembayaran lewat nomor ini.",
      catatanPh: "Contoh: punya 2 lokasi kos di Tembalang"
    },
    pembeli() { const S = app(); return S && S.kos ? { usaha: S.kos.nama, wa: S.kos.wa } : {}; },
    /* Pro langsung dibuka di dasbor; tim tetap mencocokkan pembayarannya */
    setelahBayar(o) {
      const S = app();
      if (!S || !S.kos) return "";
      S.plan = { tier: "pro", trialEnd: null, trialUsed: true, ref: o.ref };
      db.set(S);
      return "Fitur Pro sudah terbuka di dasbor KelolaKos-mu.";
    },
    selesai: { proses: (o) => o.item.nama + " aktif penuh", app: { href: "app.html", label: "Buka dasbor" } }
  };
})();
