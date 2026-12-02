/* Kalkulator harga Responin, dipakai di landing dan dasbor. Angka diambil dari config.js. */
window.RHarga = (function () {
  const c = () => window.CONFIG || {};
  function hitung(o) {
    const per = c().hargaPerResponden || 500;
    const fee = c().biayaFilter || 100;
    const target = Math.max(0, Number(o.target) || 0);
    const filters = Math.min(3, Math.max(0, Number(o.filters) || 0));
    const dasar = target * per;
    const filter = target * fee * filters;
    const sub = dasar + filter;
    const kilat = o.kilat ? Math.round(sub * (c().kilatPersen || 25) / 100) : 0;
    const d = (c().diskon || []).slice().sort((a, b) => b[0] - a[0]).find((x) => target >= x[0]);
    const diskonPct = d ? d[1] : 0;
    const diskon = Math.round((sub + kilat) * diskonPct / 100);
    const total = Math.ceil((sub + kilat - diskon) / 1000) * 1000;
    return { target, dasar, filter, filters, kilat, diskon, diskonPct, total, per };
  }
  return { hitung };
})();
