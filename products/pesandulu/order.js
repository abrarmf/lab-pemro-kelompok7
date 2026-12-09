/* Form pesanan pelanggan. Data toko, batch, dan menu dibaca dari hash URL (dibuat di dasbor penjual).
   Pesanan dikirim ke WhatsApp penjual beserta "Kode pesanan PD2.…" yang bisa diimpor ke dasbor. */
(function () {
  const { $, $$, esc, rp } = Kit;
  let D, waText = "";
  const qty = {};

  function closedOrInvalid() {
    D = Kit.decode(location.hash.slice(1));
    if (!D || D.v !== 2 || !D.t || !D.b || !Array.isArray(D.m) || !D.m.length) { $("#invalid").classList.remove("hidden"); return true; }
    document.title = "Pesan di " + D.t.n;
    if (D.b.tu < Kit.isoDate()) {
      $("#closed").classList.remove("hidden");
      $("#closed-text").innerHTML = esc(D.b.n) + " dari " + esc(D.t.n) + " ditutup pada " + Kit.date(D.b.tu) + '. Tanyakan batch berikutnya ke penjual lewat <a href="' + Kit.waLink("Halo " + D.t.n + ", kapan PO berikutnya dibuka?", D.t.w) + '" target="_blank" rel="noopener">WhatsApp</a>.';
      return true;
    }
    return false;
  }

  function sums() {
    const items = D.m.filter((m) => qty[m[0]] > 0).map((m) => ({ id: m[0], nama: m[1], harga: m[2], satuan: m[3], qty: qty[m[0]] }));
    const sub = items.reduce((a, x) => a + x.qty * x.harga, 0);
    const antar = ($("input[name=metode]:checked") || {}).value !== "ambil";
    const ar = $("#o-area"); const area = ar ? ar.value : "";
    const og = antar && area ? ((D.o || []).find((x) => x[0] === area) || [0, 0])[1] : 0;
    const total = sub + og;
    const dp = D.b.dp ? Math.ceil(total * D.b.dp / 100 / 500) * 500 : 0;
    return { items, sub, og, total, dp, antar, area };
  }

  function drawSummary() {
    const s = sums();
    $("#o-sum").innerHTML = '<div class="r-head">' + esc(D.t.n) + '</div><div class="r-sub">' + esc(D.b.n) + "</div><hr>" +
      (s.items.length ? s.items.map((x) => '<div class="r-row"><span>' + x.qty + "× " + esc(x.nama) + '</span><span class="lead-dots"></span><span>' + rp(x.qty * x.harga) + "</span></div>").join("") : '<p class="small muted">Belum ada menu dipilih.</p>') +
      (s.og ? '<div class="r-row"><span>Ongkir ' + esc(s.area) + '</span><span class="lead-dots"></span><span>' + rp(s.og) + "</span></div>" : "") +
      '<hr><div class="r-total"><span>TOTAL</span><span>' + rp(s.total) + "</span></div>" +
      (s.dp && s.total ? '<div class="r-row small" style="margin-top:6px"><span>' + (D.b.dp === 100 ? "Bayar di depan" : "DP " + D.b.dp + "%") + '</span><span class="lead-dots"></span><span>' + rp(s.dp) + "</span></div>" : "") +
      '<hr><button class="btn btn-primary btn-lg" type="submit" style="width:100%">' + Kit.icon("send") + " Kirim pesanan</button>";
    $("#bar-total").textContent = rp(s.total);
  }

  function drawMenu() {
    $("#o-menu").innerHTML = D.m.map((m) => '<div class="menu-item' + (qty[m[0]] ? " on" : "") + '"><div><div class="mi-name">' + esc(m[1]) + '</div><div class="mi-price">' + rp(m[2]) + ' <span class="small muted">/ ' + esc(m[3]) + "</span></div></div>" +
      '<div class="qty"><button type="button" data-q="-1" data-m="' + esc(m[0]) + '" aria-label="Kurangi ' + esc(m[1]) + '">−</button><input data-type="int" min="0" max="99" data-qty="' + esc(m[0]) + '" value="' + (qty[m[0]] || 0) + '" aria-label="Jumlah ' + esc(m[1]) + '" data-label="Jumlah ' + esc(m[1]) + '"><button type="button" data-q="1" data-m="' + esc(m[0]) + '" aria-label="Tambah ' + esc(m[1]) + '">+</button></div></div>').join("");
    Kit.prepFields($("#o-menu"));
  }

  function syncMetode() {
    const antar = sums().antar;
    $("#antar").classList.toggle("hidden", !antar);
    drawSummary();
  }

  function init() {
    if (closedOrInvalid()) return;
    D.m.forEach((m) => { qty[m[0]] = 0; });
    $("#order").classList.remove("hidden");
    $("#o-batch").textContent = D.b.n;
    $("#o-toko").textContent = D.t.n;
    const left = Math.round((new Date(D.b.tu + "T00:00:00") - new Date(Kit.isoDate() + "T00:00:00")) / 864e5);
    $("#o-meta").innerHTML = '<span class="chip">' + Kit.icon("clock", "ico-sm") + " " + (left === 0 ? "Tutup hari ini" : "Tutup " + Kit.date(D.b.tu)) + '</span><span class="chip">' + Kit.icon("truck", "ico-sm") + " Kirim " + Kit.date(D.b.k, { weekday: "short", day: "numeric", month: "short" }) + "</span>" +
      (D.t.k ? '<span class="chip">' + Kit.icon("pin", "ico-sm") + " " + esc(D.t.k) + "</span>" : "") + (D.b.dp ? '<span class="chip">' + Kit.icon("wallet", "ico-sm") + " " + (D.b.dp === 100 ? "Bayar di depan" : "DP " + D.b.dp + "%") + "</span>" : "");
    if (!D.t.am) { $("#opt-ambil").remove(); } else { $("#ambil-addr").textContent = "Alamat ambil: " + D.t.am; }
    if (D.o && D.o.length) $("#o-area").insertAdjacentHTML("beforeend", D.o.map((x) => '<option value="' + esc(x[0]) + '">' + esc(x[0]) + " (+" + rp(x[1]) + ")</option>").join(""));
    else $("#area-wrap").remove();
    drawMenu(); syncMetode();
    Kit.track("ViewOrderForm");

    const f = $("#order");
    f.addEventListener("click", (e) => {
      const b = e.target.closest("[data-q]");
      if (!b) return;
      const id = b.dataset.m;
      qty[id] = Math.min(99, Math.max(0, (qty[id] || 0) + Number(b.dataset.q)));
      $('[data-qty="' + CSS.escape(id) + '"]').value = qty[id];
      b.closest(".menu-item").classList.toggle("on", qty[id] > 0);
      $$(".field-error", $("#o-items")).forEach((x) => x.remove());
      drawSummary();
    });
    f.addEventListener("input", (e) => {
      if (e.target.dataset.qty) { qty[e.target.dataset.qty] = Math.min(99, Number(e.target.value) || 0); e.target.closest(".menu-item").classList.toggle("on", qty[e.target.dataset.qty] > 0); drawSummary(); }
    });
    f.addEventListener("change", (e) => { if (e.target.name === "metode") syncMetode(); if (e.target.id === "o-area") drawSummary(); });

    Kit.form(f, (d) => {
      const s = sums();
      if (!s.items.length) {
        $("#o-items").insertAdjacentHTML("beforeend", '<div class="field-error" style="margin-top:8px">' + Kit.icon("alert") + "<span>Pilih minimal satu menu.</span></div>");
        $("#o-items").scrollIntoView({ behavior: "smooth", block: "center" });
        Kit.toast("Pesanan masih kosong");
        return;
      }
      const code = "PD2." + Kit.encode({ b: D.b.i, n: d.nama, w: d.wa, m: s.antar ? "antar" : "ambil", ar: s.area, a: s.antar ? d.alamat : "", c: d.catatan || "", it: s.items.map((x) => [x.id, x.qty]), t: Date.now() });

      /* Kirim juga ke API (functions/api/orders.js) supaya pesanan langsung masuk ke
         dasbor penjual walau HP-nya beda dengan HP pelanggan ini -- tanpa perlu
         penjual tempel kode dari chat secara manual. Diam-diam dilewati kalau API-nya
         belum ada di hosting ini (misal masih GitHub Pages, atau KV belum diikat);
         kode PD2 di pesan WhatsApp di bawah tetap jadi cadangan impor manual. */
      if (D.t.i) {
        fetch("api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tokoId: D.t.i,
            order: { kode: code, batch: D.b.i, nama: d.nama, wa: d.wa, metode: s.antar ? "antar" : "ambil", area: s.area, alamat: s.antar ? d.alamat : "", catatan: d.catatan || "", items: s.items.map((x) => [x.id, x.qty]), at: new Date().toISOString() }
          })
        }).catch(() => {});
      }

      waText = "Halo " + D.t.n + ", saya mau pesan (" + D.b.n + ", kirim " + Kit.date(D.b.k) + "):\n" +
        s.items.map((x) => "- " + x.qty + " " + x.satuan + " " + x.nama + " = " + rp(x.qty * x.harga)).join("\n") +
        (s.og ? "\nOngkir " + s.area + ": " + rp(s.og) : "") + "\nTotal: " + rp(s.total) + (s.dp ? "\n" + (D.b.dp === 100 ? "Bayar di depan" : "DP " + D.b.dp + "%") + ": " + rp(s.dp) : "") +
        "\n\nNama: " + d.nama + "\nWA: 0" + d.wa.replace(/^62/, "") + "\n" + (s.antar ? "Antar ke: " + (s.area ? s.area + ", " : "") + d.alamat : "Ambil sendiri") + (d.catatan ? "\nCatatan: " + d.catatan : "") +
        "\n\nKode pesanan (untuk penjual): " + code;
      window.open(Kit.waLink(waText, D.t.w), "_blank", "noopener");
      Kit.track("CustomerOrder", { value: s.total, currency: "IDR" });
      f.classList.add("hidden");
      $("#done").classList.remove("hidden");
      $("#done-receipt").innerHTML = '<div class="r-head">Pesanan terkirim</div><div class="r-sub">' + esc(D.t.n) + " · " + esc(D.b.n) + "</div><hr>" +
        s.items.map((x) => '<div class="r-row"><span>' + x.qty + "× " + esc(x.nama) + '</span><span class="lead-dots"></span><span>' + rp(x.qty * x.harga) + "</span></div>").join("") +
        (s.og ? '<div class="r-row"><span>Ongkir</span><span class="lead-dots"></span><span>' + rp(s.og) + "</span></div>" : "") +
        '<hr><div class="r-total"><span>TOTAL</span><span>' + rp(s.total) + "</span></div>" +
        (D.r ? '<hr><div class="small"><b>' + (s.dp ? (D.b.dp === 100 ? "Bayar " : "Bayar DP ") + rp(s.dp) : "Pembayaran") + "</b> ke " + esc(D.r[0]) + ' <span class="mono">' + esc(D.r[1]) + "</span> a.n. " + esc(D.r[2]) + ', lalu kirim bukti transfer di chat penjual.</div>' : '<hr><p class="small">Penjual akan mengonfirmasi pesanan dan cara bayar lewat WhatsApp.</p>') +
        '<p class="small muted" style="margin-top:10px">Kalau WhatsApp tidak terbuka otomatis, tekan tombol di bawah.</p><div class="barcode"></div><span class="stamp">TERKIRIM</span>';
      window.scrollTo({ top: 0 });
    });
    $("#again").onclick = () => window.open(Kit.waLink(waText, D.t.w), "_blank", "noopener");
    $("#new").onclick = () => location.reload();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
