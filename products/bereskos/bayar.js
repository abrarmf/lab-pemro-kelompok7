/* BeresKos: isi halaman bayar QRIS. Mesin pembayarannya ada di ../_shared/qris/qris-bayar.js.
   Dua cara bayar:
   - paket langganan, 1 minggu atau 4 minggu sekaligus (diskon), lewat bayar.html?plan=<id>&periode=4
   - tagihan mingguan yang belum dibayar di aplikasi, lewat bayar.html?tagihan=minggu */
(function () {
  const C = window.CONFIG || {};
  const T = Object.assign({ setrika: 15000, ekspres: 10000, perKgLebih: 7000 }, C.tambahan || {});
  const DISC = C.diskonEmpatMinggu || 10, BONUS = C.bonusAjak || 5000;
  const db = Kit.store("bereskos_v2");
  const app = () => { const S = db.get(null); return S && S.m ? S : null; };
  const iso = (d) => Kit.isoDate(d);
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };

  /* Sama dengan perhitungan tagihan di app.js */
  function tagihanMingguan(S) {
    const p = Beres.paketById(S.m.paket), thisMon = iso(Beres.mondayOf(new Date()));
    const out = [];
    for (let w = S.m.mulai; w <= thisMon && out.length < 52; w = addDays(w, 7)) {
      if ((S.skip || []).includes(w) || (S.paid || {})[w]) continue;
      const a = (S.addon || {})[w] || {}, kg = (S.kg || {})[w] || 0, lebih = Math.max(0, Math.ceil(kg - p.kg));
      let t = p.harga;
      if (a.setrika && p.id !== "plus") t += T.setrika;
      if (a.ekspres) t += T.ekspres;
      if (lebih) t += lebih * T.perKgLebih;
      if (S.m.undangan && w === S.m.mulai) t -= BONUS;
      out.push([w, t]);
    }
    return out;
  }

  window.BAYAR = {
    produk: "BeresKos",
    kode: "BRK",
    store: "bereskos_bayar",
    ikon: "shirt",
    awal: "reguler",
    paket: () => Beres.paket().map((p) => ({
      id: p.id, nama: "Paket " + p.nama, harga: p.harga, satuan: "minggu", tag: p.id === "reguler" ? "Paling dipilih" : "",
      desc: p.kg + " kg cucian · bersih " + p.bersih.toLowerCase() + ".",
      feat: ["Cuci " + p.kg + " kg per minggu, jemput dan antar", "Bersih kamar " + p.bersih.toLowerCase(), "Jadwal tetap tiap minggu", "Lewati minggu kalau pulang kampung"]
    })),
    periode: [{ id: "1", label: "1 minggu", kali: 1 }, { id: "4", label: "4 minggu", kali: 4, diskon: DISC }],
    tagihan(id) {
      const S = app();
      if (id !== "minggu" || !S) return null;
      const list = tagihanMingguan(S);
      if (!list.length) return null;
      const total = list.reduce((s, x) => s + x[1], 0);
      return {
        id: "minggu", nama: "Tagihan " + list.length + " minggu", harga: total,
        desc: S.m.kos + " · kamar " + S.m.kamar,
        rincian: list.map(([w, t]) => ["Minggu " + Kit.date(w, { day: "numeric", month: "short" }), t]),
        data: { minggu: list.map((x) => x[0]) },
        pembeli: { nama: S.m.nama, usaha: S.m.kos + ", kamar " + S.m.kamar, wa: S.m.wa }
      };
    },
    form: {
      usaha: { label: "Kos dan nomor kamar", ph: "Kos Melati, kamar A3" },
      waHint: "Tim mengabari jadwal dan status pembayaran lewat nomor ini.",
      catatanPh: "Contoh: mulai Senin depan"
    },
    pembeli() { const S = app(); return S ? { nama: S.m.nama, usaha: S.m.kos + ", kamar " + S.m.kamar, wa: S.m.wa } : {}; },
    setelahBayar(o) {
      const S = app();
      if (!S || !o.tagihanData) return "";
      S.paid = S.paid || {};
      o.tagihanData.minggu.forEach((w) => { S.paid[w] = true; });
      db.set(S);
      return "Tagihan " + o.tagihanData.minggu.length + " minggu ditandai lunas di aplikasi.";
    },
    selesai: { proses: (o) => (o.item.jenis === "tagihan" ? "Tagihan lunas" : o.item.nama + " berjalan"), app: { href: "app.html", label: "Buka BeresKos" } }
  };
})();
