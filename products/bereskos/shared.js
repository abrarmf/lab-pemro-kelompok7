/* BeresKos: fungsi jadwal dan paket yang dipakai halaman utama dan aplikasi. */
window.Beres = (function () {
  const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const C = () => window.CONFIG || {};
  const J = () => C().jadwal || { jemput: 1, antar: 3, bersih: 6 };
  function paket() {
    return (C().paket || []).map((p) => Object.assign({}, p, { harga: p.harga || C().hargaMingguan || 50000 }));
  }
  const paketById = (id) => paket().find((p) => p.id === id) || paket()[1];
  function kegiatan(dow, weekIdx, pk) {
    const j = J();
    if (dow === j.jemput) return { ico: "box", text: "Jemput cucian", short: "Jemput" };
    if (dow === j.antar) return { ico: "shirt", text: "Antar cucian bersih", short: "Antar" };
    if (dow === j.bersih && (!pk || pk.id !== "hemat" || weekIdx % 2 === 0)) return { ico: "broom", text: "Bersih kamar", short: "Bersih" };
    return null;
  }
  /* Tujuh hari mulai Senin */
  function weekHtml(today, weekIdx, pk) {
    return [1, 2, 3, 4, 5, 6, 0].map((d) => {
      const k = kegiatan(d, weekIdx || 0, pk);
      return '<div class="day' + (k ? " on" : "") + (d === today ? " today" : "") + '"><b>' + HARI[d].slice(0, 3) + "</b>" + (k ? Kit.icon(k.ico) : '<span class="ico"></span>') + "<small>" + (k ? k.short : "") + "</small></div>";
    }).join("");
  }
  function mondayOf(date) { const d = new Date(date); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
  function fillConfig() {
    Kit.$$("[data-harga]").forEach((el) => { el.textContent = Kit.rp(C().hargaMingguan); });
    Kit.$$("[data-kg]").forEach((el) => { el.textContent = C().kuotaKg; });
    Kit.$$("[data-min]").forEach((el) => { el.textContent = C().minKamar; });
    Kit.$$("[data-area]").forEach((el) => { el.textContent = C().area; });
  }
  return { HARI, kegiatan, weekHtml, mondayOf, fillConfig, paket, paketById };
})();
