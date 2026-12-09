/* Halaman pembayaran (SIMULASI). Tidak tersambung ke payment gateway sungguhan — dipakai
   sebagai pengganti kontak WhatsApp pribadi untuk menguji alur upgrade paket Pro/Bisnis.
   Klik "Saya sudah transfer" langsung mengaktifkan paket di data toko (localStorage),
   sama seperti tombol "Coba Pro gratis" di dasbor. */
(function () {
  const C = window.CONFIG || {};
  const P = Object.assign({ pro: { nama: "Pro", harga: 29000 }, bisnis: { nama: "Bisnis", harga: 79000 } }, C.paket || {});
  const BAYAR = Object.assign({ bank: "Bank Demo", norek: "0000000000", atasnama: "-" }, C.pembayaranDemo || {});
  const db = Kit.store("pesandulu_v2");
  const { $, rp } = Kit;

  const params = new URLSearchParams(location.search);
  const plan = params.get("plan") === "bisnis" ? "bisnis" : "pro";
  const info = P[plan];

  const S = db.get(null);
  if (!S || S.v !== 2 || !S.toko) {
    $("#no-toko").classList.remove("hidden");
    return;
  }

  $("#pay").classList.remove("hidden");
  $("#p-nama").textContent = info.nama || (plan === "bisnis" ? "Bisnis" : "Pro");
  $("#p-nama2").textContent = $("#p-nama").textContent;
  $("#p-toko").textContent = S.toko.nama;
  $("#p-harga").textContent = rp(info.harga) + "/bulan";
  $("#p-bank").textContent = BAYAR.bank;
  $("#p-norek").textContent = BAYAR.norek;
  $("#p-atasnama").textContent = BAYAR.atasnama;

  Kit.track("InitiateCheckout", { plan: info.nama, value: info.harga, currency: "IDR" });

  $("#p-confirm").addEventListener("click", () => {
    S.plan = { tier: plan, trialEnd: null, trialUsed: true };
    db.set(S);
    Kit.track("Purchase", { plan: info.nama, value: info.harga, currency: "IDR" });
    $("#pay").classList.add("hidden");
    $("#d-sub").textContent = S.toko.nama + " · " + rp(info.harga) + "/bulan";
    $("#d-nama").textContent = $("#p-nama").textContent;
    $("#done").classList.remove("hidden");
    window.scrollTo({ top: 0 });
  });
})();
