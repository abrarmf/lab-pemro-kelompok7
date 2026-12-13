/* Responin: isi halaman bayar QRIS. Mesin pembayarannya ada di ../_shared/qris/qris-bayar.js.
   Responin tidak menjual paket langsung: yang dibayar adalah survei berbayar yang sudah dibuat
   di aplikasi (bayar.html?tagihan=<id survei>). Harganya dihitung di aplikasi (pricing.js). */
(function () {
  const app = () => Kit.store("responin_v2").get(null);
  const survei = (id) => { const S = app(); return S && (S.mine || []).find((m) => m.id === id); };

  window.BAYAR = {
    produk: "Responin",
    kode: "RSN",
    store: "responin_bayar",
    ikon: "clipboard",
    paket: [],
    tagihan(id) {
      const m = survei(id);
      if (!m || m.status !== "menunggu" || m.bayarRef) return null;
      const S = app(), p = S.profile || {};
      return {
        id: m.id,
        nama: "Survei: " + m.judul,
        desc: Kit.num(m.target) + " responden · " + m.menit + " menit · tenggat " + Kit.date(m.deadline),
        harga: m.harga,
        rincian: [["Pasang survei " + Kit.num(m.target) + " responden", m.harga]],
        feat: ["Tampil untuk responden yang cocok kriterianya", "Pantau respon masuk di Survei saya", "Tim mengaktifkan survei setelah pembayaran cocok"],
        pembeli: { nama: p.nama, usaha: p.kampus || p.instansi || "", wa: p.wa }
      };
    },
    kosong: { ikon: "clipboard", judul: "Belum ada survei yang perlu dibayar", teks: "Buat survei di aplikasi, pilih bayar dengan paket, lalu kamu diarahkan ke halaman ini.", href: "app.html#pasang", label: "Pasang survei" },
    form: {
      usaha: { label: "Kampus atau instansi", ph: "Universitas Diponegoro" },
      waHint: "Tim mengabari saat survei aktif lewat nomor ini.",
      catatanPh: "Contoh: mohon tayang paling lambat besok pagi"
    },
    pembeli() { const S = app(); const p = (S && S.profile) || {}; return { nama: p.nama, usaha: p.kampus || "", wa: p.wa }; },
    setelahBayar(o) {
      const db = Kit.store("responin_v2"), S = db.get(null);
      const m = S && (S.mine || []).find((x) => x.id === o.item.id);
      if (m) { m.bayarRef = o.ref; db.set(S); }
      return "";
    },
    selesai: { proses: "Survei aktif dan tampil ke responden", app: { href: "app.html#surveiku", label: "Lihat survei saya" } }
  };
})();
