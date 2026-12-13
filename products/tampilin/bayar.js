/* Tampilin: halaman bayar QRIS.
   Alur: pilih paket + isi data -> QR berisi nominal + hitung mundur -> konfirmasi -> menunggu verifikasi tim.

   QR yang tampil dibuat dari QRIS statis merchant (config.js > qris.payload):
   - tag 01 diubah dari "11" (statis) ke "12" (dinamis)
   - tag 54 (nominal) disisipkan, berisi total bayar
   - CRC16 (tag 63) dihitung ulang
   Dengan begitu pembeli tidak perlu mengetik nominal. QRIS statis asli tetap tersedia sebagai cadangan.

   QRIS statis tidak mengirim notifikasi pembayaran ke website, jadi pembayaran dicek tim lewat
   riwayat transaksi merchant. Kode unik 3 digit pada total membantu mencocokkan setiap pesanan.
   Data pesanan disimpan di localStorage "tampilin_bayar". */
(function () {
  const C = window.CONFIG || {};
  const Q = Object.assign({ berlakuMenit: 15, kodeUnik: true }, C.qris || {});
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
  const ORDER = ["setup", "tampil", "laris"];
  const { $, $$, esc, rp } = Kit;
  const I = Kit.icon;
  const db = Kit.store("tampilin_bayar");
  const S = db.get(null) || { aktif: null, riwayat: [], pembeli: null };
  const save = () => db.set(S);
  const DUR = Q.berlakuMenit * 60 * 1000;

  const siklus = (k) => (L[k].satuan === "bulan" ? "Bulanan (1 bulan)" : "Sekali bayar");
  const pad = (n) => String(n).padStart(2, "0");
  const jam = (t) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }).replace(".", ":");
  const waktu = (t) => new Date(t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).replace(/\./g, ":");

  /* ---------- QRIS: payload dinamis ---------- */
  function crc16(s) {
    let c = 0xffff;
    for (let i = 0; i < s.length; i++) {
      c ^= s.charCodeAt(i) << 8;
      for (let b = 0; b < 8; b++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
    }
    return c.toString(16).toUpperCase().padStart(4, "0");
  }
  function parseTlv(s) {
    const out = [];
    let i = 0;
    while (i + 4 <= s.length) {
      const tag = s.slice(i, i + 2), len = parseInt(s.slice(i + 2, i + 4), 10);
      if (isNaN(len)) break;
      out.push([tag, s.slice(i + 4, i + 4 + len)]);
      i += 4 + len;
    }
    return out;
  }
  function qrisDenganNominal(base, amount) {
    const tlv = parseTlv(base).filter(([t]) => t !== "63" && t !== "54");
    const f01 = tlv.find(([t]) => t === "01");
    if (f01) f01[1] = "12";
    const nominal = String(Math.round(amount));
    const at = tlv.findIndex(([t]) => t > "54");
    tlv.splice(at < 0 ? tlv.length : at, 0, ["54", nominal]);
    const body = tlv.map(([t, v]) => t + pad(v.length) + v).join("") + "6304";
    return body + crc16(body);
  }
  function payloadValid(p) { return /^000201/.test(p || "") && crc16(p.slice(0, -4)) === p.slice(-4); }

  /* ---------- QR ke canvas ---------- */
  function drawQr(canvas, text) {
    const qr = qrcode(0, "M");
    qr.addData(text, "Byte");
    qr.make();
    const n = qr.getModuleCount(), quiet = 2;
    const size = canvas.width, cell = Math.floor(size / (n + quiet * 2)), off = Math.floor((size - cell * n) / 2);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#111";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
  }

  /* Gambar QR yang disimpan berisi merchant, nominal, dan nomor pesanan supaya tidak tertukar */
  function saveQrImage(o) {
    const W = 720, H = 980, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    x.fillStyle = "#fffbf5"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#fff"; x.strokeStyle = "#111"; x.lineWidth = 4;
    x.fillRect(40, 40, W - 80, H - 80); x.strokeRect(40, 40, W - 80, H - 80);
    x.fillStyle = "#db2777"; x.fillRect(40, 40, (W - 80) / 2, 12);
    x.fillStyle = "#0e7490"; x.fillRect(W / 2, 40, (W - 80) / 2, 12);
    x.fillStyle = "#111"; x.textAlign = "center";
    x.font = "800 30px Lexend, sans-serif"; x.fillText("QRIS · " + (Q.merchant || ""), W / 2, 110);
    x.font = "500 20px 'JetBrains Mono', monospace"; x.fillStyle = "#555";
    x.fillText("NMID " + (Q.nmid || "") + " · " + (Q.terminal || ""), W / 2, 146);
    const qc = document.createElement("canvas"); qc.width = qc.height = 560;
    if (S.statis) { const img = $("#qr-static"); x.drawImage(img, 80, 170, 560, 560); }
    else { drawQr(qc, o.payload); x.drawImage(qc, 80, 170); }
    x.fillStyle = "#fde047"; x.fillRect(150, 760, 420, 92); x.strokeRect(150, 760, 420, 92);
    x.fillStyle = "#111"; x.font = "700 18px 'Public Sans', sans-serif";
    x.fillText(S.statis ? "Ketik nominal ini di aplikasi" : "Total bayar (sudah ada di QR)", W / 2, 792);
    x.font = "800 34px 'JetBrains Mono', monospace"; x.fillText(rp(o.total), W / 2, 834);
    x.font = "500 18px 'Public Sans', sans-serif"; x.fillStyle = "#3f3f46";
    x.fillText("No. pesanan " + o.ref + " · berlaku sampai " + jam(o.expiresAt), W / 2, 892);
    x.fillText("Tampilin · " + L[o.plan].nama, W / 2, 920);
    const a = document.createElement("a");
    a.download = "QRIS-" + o.ref + ".png";
    a.href = cv.toDataURL("image/png");
    document.body.appendChild(a); a.click(); a.remove();
    Kit.toast("QR tersimpan. Buka e-wallet, pilih Scan, lalu galeri.", 3600);
    Kit.track("SaveQR", { ref: o.ref });
  }

  /* ---------- Langkah & tampilan ---------- */
  function step(name) {
    ["data", "pay", "done"].forEach((s) => $("#s-" + s).classList.toggle("hidden", s !== name));
    const idx = { data: 0, pay: 1, done: 2 }[name];
    $$("#steps li").forEach((li, i) => { li.className = i < idx ? "done" : i === idx ? "on" : ""; });
    $("#sticky").classList.toggle("hidden", name !== "pay");
    if (name !== "pay") { stopTimer(); document.title = "Bayar dengan QRIS · Tampilin"; }
    window.scrollTo(0, 0);
  }

  function newRef() {
    const d = new Date(), abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = ""; for (let i = 0; i < 4; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return "TMP-" + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + s;
  }
  function buatOrder(plan, data) {
    const harga = L[plan].harga;
    const kode = Q.kodeUnik ? 101 + Math.floor(Math.random() * 899) : 0;
    const total = harga + kode, now = Date.now();
    return {
      ref: newRef(), plan, nama: data.nama, usaha: data.usaha, wa: data.wa, catatan: data.catatan || "",
      harga, kode, total, payload: qrisDenganNominal(Q.payload, total),
      createdAt: now, expiresAt: now + DUR, status: "menunggu_bayar", src: Kit.source()
    };
  }
  function arsip(o) {
    S.riwayat = [o].concat((S.riwayat || []).filter((x) => x.ref !== o.ref)).slice(0, 20);
  }

  /* ---------- Langkah 1 ---------- */
  let pilihan = "tampil";
  function renderData(plan) {
    if (plan && L[plan]) pilihan = plan;
    $("#plan-opts").innerHTML = ORDER.filter((k) => L[k]).map((k) =>
      '<label class="plan-opt">' + (INFO[k].tag ? '<span class="po-tag">' + esc(INFO[k].tag) + "</span>" : "") +
      '<input type="radio" name="plan" value="' + k + '"' + (k === pilihan ? " checked" : "") + ">" +
      "<b>" + esc(L[k].nama) + "</b>" +
      '<span class="po-price">' + rp(L[k].harga) + "<small>" + (L[k].satuan === "bulan" ? "/bulan" : " sekali") + "</small></span>" +
      '<span class="small muted">' + esc(INFO[k].desc) + "</span></label>").join("");
    renderSummary();
    step("data");
  }
  function renderSummary() {
    const p = L[pilihan], inf = INFO[pilihan] || { feat: [], desc: "" };
    $("#sum-nama").textContent = p.nama;
    $("#sum-desc").textContent = inf.desc;
    $("#sum-feat").innerHTML = inf.feat.map((f) => "<li>" + I("check") + esc(f) + "</li>").join("");
    $("#sum-harga").textContent = rp(p.harga);
    $("#sum-siklus").textContent = siklus(pilihan);
    $("[data-total-btn]").textContent = "· " + rp(p.harga);
  }
  function prefill() {
    const f = $("#f-data");
    const app = Kit.store("tampilin_v2").get(null);
    const d = Object.assign({}, S.pembeli || {});
    if (app && app.usaha) {
      if (!d.usaha) d.usaha = app.usaha.nama;
      if (!d.wa && app.usaha.wa) d.wa = String(app.usaha.wa).replace(/^62/, "0");
    }
    if (d.wa) d.wa = String(d.wa).replace(/^62/, "0");
    const catatan = (new URLSearchParams(location.search).get("catatan") || "").slice(0, 200);
    Kit.fill(f, { nama: d.nama || "", usaha: d.usaha || "", wa: d.wa || "", catatan });
  }

  /* ---------- Langkah 2 ---------- */
  let tick = null, lastLive = -1;
  function stopTimer() { if (tick) { clearInterval(tick); tick = null; } }

  function renderPay() {
    const o = S.aktif, p = L[o.plan];
    $("#ref").textContent = o.ref;
    $("#qt-merchant").textContent = Q.merchant || "";
    $("#qt-nmid").textContent = Q.nmid || "";
    $("#qt-term").textContent = Q.terminal || "";
    $("#pp-paket").textContent = p.nama;
    $("#pp-siklus").textContent = siklus(o.plan);
    $("#pp-usaha").textContent = o.usaha;
    $("#pp-merchant").textContent = Q.merchant || "";
    $("#pp-harga").textContent = rp(o.harga);
    $("#pp-kode-row").classList.toggle("hidden", !o.kode);
    $("#pp-kode").textContent = "+" + rp(o.kode).replace("Rp", "Rp ");
    $$("[data-total]").forEach((el) => { el.textContent = rp(o.total); });
    $$("[data-merchant]").forEach((el) => { el.textContent = Q.merchant || ""; });
    $("#timer-until").textContent = "Kode unik berlaku sampai pukul " + jam(o.expiresAt) + ".";
    drawQr($("#qr"), o.payload);
    setStatic(!!S.statis, true);
    setHow(window.matchMedia("(max-width: 899px)").matches ? "ini" : "lain");
    step("pay");
    lastLive = -1;
    stopTimer(); update(); tick = setInterval(update, 1000);
  }

  function update() {
    const o = S.aktif;
    if (!o) return stopTimer();
    const left = Math.max(0, o.expiresAt - Date.now());
    const s = Math.ceil(left / 1000), txt = pad(Math.floor(s / 60)) + ":" + pad(s % 60);
    $$("[data-timer]").forEach((el) => { el.textContent = txt; });
    const pct = (left / DUR) * 100;
    $("#timer-fill").style.width = pct + "%";
    $(".timer-bar").setAttribute("aria-valuenow", String(Math.round(pct)));
    const state = left <= 0 ? "end" : s <= 60 ? "bad" : s <= 180 ? "warn" : "ok";
    $("#timer").dataset.state = state;
    $("#sticky").dataset.state = state;
    document.title = (left > 0 ? txt + " · " : "") + "Bayar dengan QRIS · Tampilin";
    const m = Math.ceil(s / 60);
    if (left > 0 && m !== lastLive && (s % 60 === 0 || lastLive === -1)) { $("#timer-live").textContent = "Sisa waktu " + m + " menit"; lastLive = m; }
    const expired = left <= 0;
    $("#qt-frame").classList.toggle("is-expired", expired);
    $("#qt-expired").classList.toggle("hidden", !expired);
    $("#pay-badge").className = "badge " + (expired ? "bad" : "warn");
    $("#pay-badge").textContent = expired ? "Kedaluwarsa" : "Menunggu pembayaran";
    $('[data-act="paid"]').disabled = expired;
    $('[data-act="save"]').disabled = expired;
    if (expired) {
      $("#timer-live").textContent = "Waktu pembayaran habis. Buat QR baru untuk melanjutkan.";
      if (o.status === "menunggu_bayar") { o.status = "kedaluwarsa"; save(); }
      stopTimer();
    }
  }

  function setStatic(on, quiet) {
    S.statis = !!on; save();
    const img = $("#qr-static"), cv = $("#qr");
    if (on && !img.getAttribute("src")) img.src = Q.gambar;
    img.classList.toggle("hidden", !on);
    cv.classList.toggle("hidden", on);
    const b = $('[data-act="static"]');
    b.setAttribute("aria-pressed", String(on));
    $("[data-static-label]").textContent = on ? "Pakai QR dengan nominal" : "Pakai QRIS statis";
    $("#qt-amount-wrap .small").textContent = on ? "Ketik nominal ini di aplikasi" : "Nominal sudah ada di QR";
    $("#static-hint").textContent = on
      ? "Ini QRIS statis asli. Setelah scan, ketik nominal " + rp(S.aktif.total) + " persis, termasuk kode unik."
      : "QR di atas sudah berisi nominal. Kalau aplikasimu menolak, pakai QRIS statis lalu ketik nominalnya sendiri.";
    if (!quiet) Kit.toast(on ? "Menampilkan QRIS statis. Ketik nominal sendiri saat bayar." : "Menampilkan QR dengan nominal");
  }
  function setHow(which) {
    $$("[data-how]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.how === which)));
    $("#how-lain").classList.toggle("hidden", which !== "lain");
    $("#how-ini").classList.toggle("hidden", which !== "ini");
  }

  /* ---------- Langkah 3 ---------- */
  function renderDone() {
    const o = S.aktif;
    $("#d-nama").textContent = String(o.nama).split(" ")[0];
    $("#d-t-buat").textContent = waktu(o.createdAt);
    $("#d-t-bayar").textContent = waktu(o.paidAt);
    $("#d-wa").textContent = String(o.wa).replace(/^62/, "0");
    $("#d-paket").textContent = L[o.plan].nama;
    $("#d-ref").textContent = o.ref;
    $("#d-usaha").textContent = o.usaha;
    $("#d-total").textContent = rp(o.total);
    step("done");
  }
  function kirimBukti() {
    const o = S.aktif, p = L[o.plan];
    Kit.openWa(
      "Halo Tampilin, saya sudah membayar lewat QRIS.\n\n" +
      "No. pesanan: " + o.ref + "\nPaket: " + p.nama + " (" + (p.satuan === "bulan" ? "bulanan" : "sekali bayar") + ")\n" +
      "Total dibayar: " + rp(o.total) + "\nNama: " + o.nama + "\nUsaha: " + o.usaha + "\n" +
      "Waktu bayar: " + waktu(o.paidAt) + (o.catatan ? "\nCatatan: " + o.catatan : "") +
      "\n\nBukti pembayaran saya lampirkan di chat ini.",
      "Contact", { ref: o.ref, value: o.total, currency: "IDR" }
    );
  }

  /* ---------- Aksi ---------- */
  function mulaiBayar(d) {
    S.pembeli = { nama: d.nama, usaha: d.usaha, wa: d.wa };
    if (S.aktif && S.aktif.status === "menunggu_bayar") { S.aktif.status = "diganti"; arsip(S.aktif); }
    S.aktif = buatOrder(pilihan, d);
    S.statis = false;
    arsip(S.aktif); save();
    Kit.track("InitiateCheckout", { plan: L[pilihan].nama, value: S.aktif.total, currency: "IDR" });
    Kit.track("AddPaymentInfo", { method: "QRIS", ref: S.aktif.ref });
    renderPay();
  }
  function perbarui() {
    const o = S.aktif;
    const baru = buatOrder(o.plan, o);
    o.status = "kedaluwarsa"; arsip(o);
    S.aktif = baru; arsip(baru); save();
    Kit.toast("QR baru dibuat dengan kode unik baru");
    renderPay();
  }
  function konfirmasiBayar() {
    const o = S.aktif;
    Kit.modal(
      "<h3>Sudah bayar " + esc(rp(o.total)) + "?</h3>" +
      '<p class="muted" style="margin-top:0">Pastikan saldo sudah terpotong dan pembayaran ke <b>' + esc(Q.merchant || "") + "</b> berhasil di aplikasimu. Simpan tangkapan layar bukti bayarnya.</p>" +
      '<div class="modal-actions"><button class="btn btn-ghost" data-close>Belum</button><button class="btn btn-primary" data-yes>' + I("check") + " Ya, sudah bayar</button></div>",
      (m, close) => {
        m.querySelector("[data-yes]").addEventListener("click", () => {
          o.status = "menunggu_verifikasi"; o.paidAt = Date.now();
          arsip(o); save(); close();
          Kit.track("Purchase", { value: o.total, currency: "IDR", plan: L[o.plan].nama, ref: o.ref });
          renderDone();
        });
      }
    );
  }
  function batalkan() {
    Kit.modal(
      "<h3>Batalkan pembayaran?</h3><p class=\"muted\" style=\"margin-top:0\">QR dan kode unik ini tidak bisa dipakai lagi. Kalau sudah terlanjur bayar, pilih <b>Saya sudah bayar</b> saja.</p>" +
      '<div class="modal-actions"><button class="btn btn-ghost" data-close>Kembali</button><button class="btn btn-danger" data-yes>Ya, batalkan</button></div>',
      (m, close) => {
        m.querySelector("[data-yes]").addEventListener("click", () => {
          const o = S.aktif; o.status = "batal"; arsip(o);
          const plan = o.plan; S.aktif = null; save(); close();
          Kit.toast("Pembayaran dibatalkan");
          renderData(plan); prefill();
        });
      }
    );
  }

  document.addEventListener("click", (e) => {
    const how = e.target.closest("[data-how]");
    if (how) { setHow(how.dataset.how); return; }
    if (e.target.closest("[data-ask]")) {
      e.preventDefault();
      Kit.openWa("Halo Tampilin, saya mau tanya soal " + L[pilihan].nama + " (" + rp(L[pilihan].harga) + ") sebelum bayar.", "Lead", { plan: L[pilihan].nama });
      return;
    }
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    const o = S.aktif;
    switch (b.dataset.act) {
      case "copy-ref": Kit.copy(o.ref); break;
      case "copy-total": Kit.copy(String(o.total)); break;
      case "save": saveQrImage(o); break;
      case "static": setStatic(!S.statis); break;
      case "renew": perbarui(); break;
      case "paid": konfirmasiBayar(); break;
      case "cancel": batalkan(); break;
      case "proof": kirimBukti(); break;
      case "new": S.aktif = null; save(); renderData(pilihan); prefill(); break;
      case "tip-kode":
        Kit.modal('<h3>Apa itu kode unik?</h3><p class="muted" style="margin-top:0">Tiga digit terakhir total bayar (+' + esc(String(o.kode)) + ") adalah penanda pesananmu. Dengan nominal yang berbeda-beda, tim bisa langsung tahu pembayaran mana milikmu tanpa perlu menebak. Bayar persis sesuai total, ya.</p>" +
          '<div class="modal-actions"><button class="btn btn-primary" data-close>Mengerti</button></div>');
        break;
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    if (!payloadValid(Q.payload)) {
      $("#s-data").classList.remove("hidden");
      $("#s-data").innerHTML = '<div class="empty card"><span data-icon="alert"></span><h2>QRIS belum diatur</h2><p>Isi <code>qris.payload</code> di config.js dengan isi QR statis merchant.</p></div>';
      Kit.hydrateIcons($("#s-data"));
      return;
    }
    $("#poster-link").href = Q.poster || Q.gambar;
    $("#plan-opts").addEventListener("change", (e) => { if (e.target.name === "plan") { pilihan = e.target.value; renderSummary(); } });
    Kit.form($("#f-data"), mulaiBayar);

    const q = new URLSearchParams(location.search);
    const plan = L[q.get("plan")] ? q.get("plan") : null;
    const o = S.aktif;
    if (o && o.status === "menunggu_verifikasi" && !plan) { pilihan = o.plan; renderDone(); return; }
    if (o && (o.status === "menunggu_bayar" || o.status === "kedaluwarsa") && (!plan || plan === o.plan)) { pilihan = o.plan; renderPay(); return; }
    renderData(plan || (o && o.plan) || "tampil");
    prefill();
  });
})();
