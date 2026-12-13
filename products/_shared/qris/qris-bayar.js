/* Halaman bayar QRIS bersama untuk kelima produk Kelompok 7.
   Alur: pilih paket (atau tagihan dari aplikasi) + isi data -> QR berisi nominal + hitung mundur
   -> pembeli konfirmasi -> menunggu verifikasi tim.

   Setiap produk punya bayar.html (tampilan) dan bayar.js yang mengisi window.BAYAR:
     produk, kode (awalan nomor pesanan), store (kunci localStorage), ikon,
     paket()        -> daftar paket [{ id, nama, harga, satuan: "bulan"|"minggu"|"sekali", desc, tag, feat: [] }]
     awal           -> id paket yang dipilih kalau URL tidak menyebut ?plan=
     periode        -> opsional, pilihan lama bayar [{ id, label, kali, diskon }]
     tagihan(id)    -> opsional, tagihan siap bayar dari aplikasi (?tagihan=id):
                       { id, nama, harga, desc, rincian: [[label, nominal]], pembeli: {...} }
     cegah()        -> opsional, { judul, teks, href, label } bila halaman belum bisa dipakai
     pembeli()      -> data untuk mengisi form otomatis { nama, usaha, wa }
     form           -> label form { usaha: { label, ph }, namaPh, waHint, catatanPh }
     setelahBayar(o)-> opsional, dijalankan setelah pembeli menekan "Saya sudah bayar"; boleh
                       mengembalikan teks yang tampil di langkah terakhir
     selesai        -> { proses: "teks langkah terakhir", app: { href, label } }

   QR dibuat dari QRIS statis (QRIS.payload di bawah): tag 01 diubah ke "12" (dinamis), tag 54
   (nominal) disisipkan, lalu CRC16 (tag 63) dihitung ulang. Pembeli tidak perlu mengetik nominal.
   QRIS statis tidak mengirim notifikasi ke website, jadi pembayaran dicek tim lewat riwayat
   transaksi. Kode unik 3 digit pada total membantu mencocokkan setiap pesanan. */
(function () {
  /* Isi QRIS statis tim. Nama penerima yang muncul di aplikasi e-wallet berasal dari data QR ini
     dan tidak bisa diubah dari website. Ganti payload di sini kalau QRIS-nya diganti. */
  const QRIS = {
    payload: "00020101021126570011ID.DANA.WWW011893600915303446493602090344649360303UMI51440014ID.CO.QRIS.WWW0215ID10265784238690303UMI5204561153033605802ID5907AbrarMF6013Kota Semarang6105502716304C3F2",
    nmid: "ID1026578423869",
    terminal: "A01",
    gambar: "../_shared/qris/qris-statis.png",
    berlakuMenit: 15,
    kodeUnik: true
  };

  const C = window.CONFIG || {};
  const B = Object.assign({ produk: C.product || "Kelompok 7", kode: "K7", store: "k7_bayar", ikon: "sparkle", form: {}, selesai: {} }, window.BAYAR || {});
  const Q = Object.assign({}, QRIS, C.qris || {});
  const F = Object.assign({ usaha: { label: "Nama usaha", ph: "" }, namaPh: "Rina Lestari", waHint: "Tim mengabari status pembayaran lewat nomor ini.", catatanPh: "" }, B.form);
  const { $, $$, esc, rp } = Kit;
  const I = Kit.icon;
  const db = Kit.store(B.store);
  const S = db.get(null) || { aktif: null, riwayat: [], pembeli: null };
  const save = () => db.set(S);
  const DUR = Q.berlakuMenit * 60 * 1000;
  const adaWa = () => !!Kit.waNumber();
  const JUDUL = "Bayar dengan QRIS · " + B.produk;

  const pad = (n) => String(n).padStart(2, "0");
  const jam = (t) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }).replace(".", ":");
  const waktu = (t) => new Date(t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).replace(/\./g, ":");
  const SAT = { bulan: ["/bulan", "Bulanan (1 bulan)"], minggu: ["/minggu", "Mingguan (1 minggu)"], sekali: [" sekali", "Sekali bayar"] };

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
  const payloadValid = (p) => /^000201/.test(p || "") && crc16(p.slice(0, -4)) === p.slice(-4);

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

  /* ---------- Paket, periode, tagihan ---------- */
  const daftarPaket = () => (typeof B.paket === "function" ? B.paket() : B.paket) || [];
  const cariPaket = (id) => daftarPaket().find((p) => p.id === id);
  const daftarPeriode = () => B.periode || [];
  const cariPeriode = (id) => daftarPeriode().find((x) => String(x.id) === String(id)) || daftarPeriode()[0] || null;

  /* Item yang dibayar disimpan utuh di pesanan supaya tampilannya tidak berubah kalau harga di config berubah */
  function itemDariPaket(p, per) {
    const kali = per ? per.kali : 1;
    const kotor = p.harga * kali;
    const diskon = per && per.diskon ? Math.round(kotor * per.diskon / 100) : 0;
    return {
      jenis: "paket", id: p.id, per: per ? per.id : null, nama: p.nama, satuan: p.satuan,
      siklus: per ? per.label + (per.diskon ? ", hemat " + per.diskon + "%" : "") : (SAT[p.satuan] || SAT.sekali)[1],
      harga: kotor - diskon, rincian: diskon ? [["Harga " + per.label, kotor], ["Diskon " + per.diskon + "%", -diskon]] : [["Harga paket", kotor]]
    };
  }
  function itemDariTagihan(t) {
    return {
      jenis: "tagihan", id: t.id, nama: t.nama, satuan: "sekali", siklus: t.siklus || "Sekali bayar",
      harga: t.harga, rincian: t.rincian && t.rincian.length ? t.rincian : [["Tagihan", t.harga]]
    };
  }

  /* ---------- Kerangka halaman ---------- */
  function kerangka() {
    return '' +
      '<div class="pay-sticky hidden" id="sticky" aria-hidden="true"><span>' + I("clock") + ' Sisa <b class="mono" data-timer>15:00</b></span><b class="mono" data-total>Rp0</b></div>' +
      '<main class="container pay-main">' +
      '<ol class="steps pay-steps" id="steps"><li class="on" id="step-1">Paket &amp; data</li><li>Bayar QRIS</li><li>Verifikasi</li></ol>' +

      /* Langkah 1 */
      '<section id="s-data" class="hidden">' +
      '<header class="pay-head"><span class="eyebrow">Checkout ' + esc(B.produk) + '</span><h1 id="d-judul">Pilih paket, lalu bayar pakai <span class="pay-mark">QRIS</span></h1><p class="muted">Satu kode untuk semua e-wallet dan m-banking. Tanpa daftar akun.</p></header>' +
      '<div class="pay-grid">' +
      '<form id="f-data" class="card pay-form" novalidate>' +
      '<fieldset class="pay-pick" id="pay-pick"><legend>Paket</legend><div class="plan-opts" id="plan-opts"></div></fieldset>' +
      '<fieldset class="pay-pick hidden" id="per-pick"><legend>Bayar untuk</legend><div class="per-opts" id="per-opts"></div></fieldset>' +
      '<div class="bill hidden" id="bill"></div>' +
      '<h3 class="pay-sub">Data pemesan</h3>' +
      '<div class="field-row">' +
      '<div class="field"><label for="b-nama">Nama kamu</label><input id="b-nama" name="nama" data-type="name" required minlength="3" maxlength="40" autocomplete="name" placeholder="' + esc(F.namaPh) + '"></div>' +
      '<div class="field"><label for="b-usaha">' + esc(F.usaha.label) + '</label><input id="b-usaha" name="usaha" required minlength="2" maxlength="60" autocomplete="organization" placeholder="' + esc(F.usaha.ph || "") + '"></div>' +
      '</div>' +
      '<div class="field"><label for="b-wa">Nomor WhatsApp</label><input id="b-wa" name="wa" data-type="phone" required autocomplete="tel" inputmode="tel" placeholder="0812xxxxxxxx"><span class="small muted">' + esc(F.waHint) + '</span></div>' +
      '<div class="field"><label for="b-catatan">Catatan untuk tim <span class="muted">(opsional)</span></label><textarea id="b-catatan" name="catatan" maxlength="200" rows="2" placeholder="' + esc(F.catatanPh || "") + '"></textarea></div>' +
      '<button class="btn btn-primary btn-lg btn-block" type="submit">' + I("lock") + ' Lanjut bayar <span data-total-btn></span></button>' +
      '<p class="small muted center pay-fine">Dengan melanjutkan, kamu setuju pesanan diproses setelah pembayaran diverifikasi tim.</p>' +
      '<p class="small muted pay-privacy">' + I("shield", "ico-sm") + '<span><b>Data kamu.</b> Nama, ' + esc(F.usaha.label.toLowerCase()) + ', dan nomor WhatsApp dipakai untuk memproses dan mengabari pesanan ini, dilihat oleh tim ' + esc(B.produk) + ' (Kelompok 7 Lab Pemrograman) dan dosen, dan dihapus paling lambat akhir semester. Bila ' + esc(B.produk) + ' tidak dilanjutkan, pembayaranmu dikembalikan penuh.</span></p>' +
      '</form>' +
      '<aside class="card pay-summary" aria-label="Ringkasan pesanan"><h3>Ringkasan</h3>' +
      '<div class="sum-plan"><span class="sum-ico">' + I(B.ikon) + '</span><div><b id="sum-nama"></b><div class="small muted" id="sum-desc"></div></div></div>' +
      '<ul class="sum-feat check-list" id="sum-feat"></ul>' +
      '<dl class="sum-rows" id="sum-rows"></dl>' +
      '<div class="sum-pay">' + I("shield") + '<span>Bayar dari DANA, GoPay, OVO, ShopeePay, LinkAja, atau m-banking apa pun yang berlogo QRIS.</span></div>' +
      (adaWa() ? '<a class="small sum-wa" href="#" data-ask>' + I("chat") + ' Tanya dulu lewat WhatsApp</a>' : "") +
      '</aside></div></section>' +

      /* Langkah 2 */
      '<section id="s-pay" class="hidden"><div class="pay-grid pay-grid-qr">' +
      '<div class="qr-col"><article class="qris-ticket" aria-label="Kode QRIS">' +
      '<header class="qt-head"><span class="qt-logo">QRIS</span><span class="qt-std">QR Code Standar<br>Pembayaran Nasional</span><span class="qt-gpn">GPN</span></header>' +
      '<div class="qt-merchant"><b>Pembayaran ' + esc(B.produk) + '</b><span class="mono">NMID: ' + esc(Q.nmid) + ' · ' + esc(Q.terminal) + '</span></div>' +
      '<div class="qt-frame" id="qt-frame">' +
      '<canvas id="qr" width="560" height="560" role="img" aria-label="Kode QR pembayaran"></canvas>' +
      '<img id="qr-static" class="hidden" alt="Kode QRIS statis" width="560" height="560">' +
      '<span class="qt-scan" aria-hidden="true"></span><i class="qt-c tl"></i><i class="qt-c tr"></i><i class="qt-c bl"></i><i class="qt-c br"></i>' +
      '<div class="qt-expired hidden" id="qt-expired">' + I("clock", "ico-lg") + '<b>Waktu habis</b><span class="small">Kode unik sudah tidak berlaku.</span><button class="btn btn-primary" type="button" data-act="renew">' + I("refresh") + ' Buat QR baru</button></div>' +
      '</div>' +
      '<div class="qt-amount" id="qt-amount-wrap"><span class="small">Nominal sudah ada di QR</span><b class="mono" data-total>Rp0</b></div>' +
      '<footer class="qt-foot">SATU QRIS UNTUK SEMUA</footer></article>' +
      '<div class="qr-actions"><button class="btn btn-ghost" type="button" data-act="save">' + I("download") + ' Simpan QR</button><button class="btn btn-ghost" type="button" data-act="static" aria-pressed="false">' + I("eye") + ' <span data-static-label>Pakai QRIS statis</span></button></div>' +
      '<p class="small muted center qr-hint" id="static-hint"></p></div>' +

      '<div class="card pay-panel">' +
      '<div class="pp-top"><div><span class="small muted">No. pesanan</span><button class="ref-btn mono" type="button" data-act="copy-ref" title="Salin nomor pesanan"><span id="ref"></span> ' + I("copy", "ico-sm") + '</button></div><span class="badge warn" id="pay-badge">Menunggu pembayaran</span></div>' +
      '<div class="timer" id="timer" data-state="ok"><div class="timer-row"><span class="timer-label">' + I("clock") + ' Selesaikan dalam</span><b class="timer-val mono" data-timer>15:00</b></div>' +
      '<div class="timer-bar" role="progressbar" aria-label="Sisa waktu pembayaran" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i id="timer-fill"></i></div>' +
      '<span class="small timer-until" id="timer-until"></span><span class="sr-only" aria-live="polite" id="timer-live"></span></div>' +
      '<dl class="sum-rows pp-rows" id="pp-rows"></dl>' +
      '<div class="pp-total"><span>Total bayar</span><button class="total-btn" type="button" data-act="copy-total" title="Salin nominal"><b class="mono" data-total>Rp0</b>' + I("copy", "ico-sm") + '</button></div>' +
      '<div class="how"><div class="seg how-tabs" role="tablist"><button type="button" role="tab" data-how="lain" aria-selected="true">Scan dari HP lain</button><button type="button" role="tab" data-how="ini" aria-selected="false">Bayar di HP ini</button></div>' +
      '<ol class="how-list" id="how-lain"><li>Buka aplikasi e-wallet atau m-banking berlogo <b>QRIS</b>.</li><li>Pilih <b>Scan / Bayar</b>, arahkan kamera ke QR.</li><li>Pastikan nominalnya <b data-total>Rp0</b>, lalu bayar.</li><li>Setelah berhasil, tekan <b>Saya sudah bayar</b>.</li></ol>' +
      '<ol class="how-list hidden" id="how-ini"><li>Tekan <b>Simpan QR</b>. Gambar tersimpan di galeri atau unduhan.</li><li>Buka e-wallet atau m-banking, pilih <b>Scan</b>, lalu ikon <b>galeri</b>.</li><li>Pilih gambar QR tadi dan pastikan nominalnya <b data-total>Rp0</b>.</li><li>Selesaikan pembayaran, kembali ke sini, lalu tekan <b>Saya sudah bayar</b>.</li></ol>' +
      '<ul class="apps" aria-label="Aplikasi yang bisa dipakai"><li>DANA</li><li>GoPay</li><li>OVO</li><li>ShopeePay</li><li>LinkAja</li><li>m-Banking</li></ul></div>' +
      '<button class="btn btn-primary btn-lg btn-block" type="button" data-act="paid">' + I("check") + ' Saya sudah bayar</button>' +
      '<button class="btn btn-ghost btn-block pp-cancel" type="button" data-act="cancel">Batalkan pembayaran</button>' +
      '<p class="small muted pp-note">' + I("shield", "ico-sm") + '<span>Pembayaran dicek tim lewat riwayat transaksi QRIS, lalu pesananmu diproses. Kami kabari lewat WhatsApp.</span></p>' +
      '</div></div></section>' +

      /* Langkah 3 */
      '<section id="s-done" class="hidden"><div class="done-card card">' +
      '<div class="done-ico">' + I("clock", "ico-lg") + '</div><span class="badge warn">Menunggu verifikasi</span>' +
      '<h1>Terima kasih, <span id="d-nama">kak</span>!</h1>' +
      '<p class="muted" id="d-teks"></p>' +
      '<p class="done-note hidden" id="d-aktif"></p>' +
      '<ol class="pay-timeline"><li class="done"><b>Pesanan dibuat</b><span class="small muted" id="d-t-buat"></span></li>' +
      '<li class="done"><b>Kamu konfirmasi sudah bayar</b><span class="small muted" id="d-t-bayar"></span></li>' +
      '<li class="on"><b>Tim memverifikasi pembayaran</b><span class="small muted">Dikabari lewat WhatsApp <span id="d-wa"></span></span></li>' +
      '<li><b id="d-proses"></b><span class="small muted">Setelah pembayaran cocok</span></li></ol>' +
      '<dl class="sum-rows done-rows"><div><dt>No. pesanan</dt><dd class="mono" id="d-ref"></dd></div><div><dt>Pesanan</dt><dd id="d-item"></dd></div><div><dt>Total dibayar</dt><dd class="mono" id="d-total"></dd></div></dl>' +
      '<div class="btn-row done-actions">' +
      (adaWa() ? '<button class="btn btn-wa btn-lg" type="button" data-act="proof">' + I("chat") + ' Kirim bukti bayar</button>' : "") +
      '<a class="btn btn-ghost btn-lg" id="d-app" href="app.html">Buka ' + esc(B.produk) + '</a></div>' +
      '<button class="linkish small" type="button" data-act="new">Buat pesanan lain</button>' +
      '</div></section></main>';
  }

  function step(name) {
    ["data", "pay", "done"].forEach((s) => $("#s-" + s).classList.toggle("hidden", s !== name));
    const idx = { data: 0, pay: 1, done: 2 }[name];
    $$("#steps li").forEach((li, i) => { li.className = i < idx ? "done" : i === idx ? "on" : ""; });
    $("#sticky").classList.toggle("hidden", name !== "pay");
    if (name !== "pay") { stopTimer(); document.title = JUDUL; }
    window.scrollTo(0, 0);
  }
  function kosong(info) {
    $("#steps").classList.add("hidden");
    const el = $("#s-data");
    el.classList.remove("hidden");
    el.innerHTML = '<div class="empty card pay-empty">' + I(info.ikon || "alert") + "<h2>" + esc(info.judul) + "</h2><p>" + esc(info.teks) + "</p>" +
      (info.href ? '<a class="btn btn-primary" href="' + esc(info.href) + '">' + esc(info.label || "Lanjut") + "</a>" : "") + "</div>";
  }

  function newRef() {
    const d = new Date(), abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = ""; for (let i = 0; i < 4; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return B.kode + "-" + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + s;
  }
  function buatOrder(item, data, tagihanData) {
    const kode = Q.kodeUnik ? 101 + Math.floor(Math.random() * 899) : 0;
    const total = item.harga + kode, now = Date.now();
    return {
      ref: newRef(), item, nama: data.nama, usaha: data.usaha, wa: data.wa, catatan: data.catatan || "",
      harga: item.harga, kode, total, payload: qrisDenganNominal(Q.payload, total), tagihanData: tagihanData || null,
      createdAt: now, expiresAt: now + DUR, status: "menunggu_bayar", src: Kit.source()
    };
  }
  function arsip(o) { S.riwayat = [o].concat((S.riwayat || []).filter((x) => x.ref !== o.ref)).slice(0, 20); }
  const rows = (list) => list.map(([k, v, cls]) => "<div><dt>" + k + "</dt><dd" + (cls ? ' class="' + cls + '"' : "") + ">" + v + "</dd></div>").join("");
  const rupiahBaris = (n) => (n < 0 ? "−" + rp(-n) : rp(n));

  /* ---------- Langkah 1 ---------- */
  let pilihan = null, periode = null, tagihan = null;
  function itemSekarang() { return tagihan ? itemDariTagihan(tagihan) : itemDariPaket(cariPaket(pilihan), cariPeriode(periode)); }

  function renderData() {
    const pakai = !tagihan;
    $("#pay-pick").classList.toggle("hidden", !pakai);
    $("#per-pick").classList.toggle("hidden", !pakai || !daftarPeriode().length);
    $("#bill").classList.toggle("hidden", pakai);
    $("#step-1").textContent = (pakai ? "Paket" : "Tagihan") + " & data";
    $("#d-judul").innerHTML = pakai ? 'Pilih paket, lalu bayar pakai <span class="pay-mark">QRIS</span>' : 'Bayar tagihan pakai <span class="pay-mark">QRIS</span>';
    if (pakai) {
      $("#plan-opts").innerHTML = daftarPaket().map((p) =>
        '<label class="plan-opt">' + (p.tag ? '<span class="po-tag">' + esc(p.tag) + "</span>" : "") +
        '<input type="radio" name="plan" value="' + esc(p.id) + '"' + (p.id === pilihan ? " checked" : "") + ">" +
        "<b>" + esc(p.nama) + "</b>" +
        '<span class="po-price">' + rp(p.harga) + "<small>" + (SAT[p.satuan] || SAT.sekali)[0] + "</small></span>" +
        '<span class="small muted">' + esc(p.desc || "") + "</span></label>").join("");
      $("#per-opts").innerHTML = daftarPeriode().map((x) =>
        '<label class="per-opt"><input type="radio" name="periode" value="' + esc(String(x.id)) + '"' + (String(x.id) === String(periode) ? " checked" : "") + ">" +
        "<span>" + esc(x.label) + (x.diskon ? ' <em>hemat ' + x.diskon + "%</em>" : "") + "</span></label>").join("");
    } else {
      $("#bill").innerHTML = '<div class="bill-head"><span class="small muted">Tagihan</span><b>' + esc(tagihan.nama) + "</b>" + (tagihan.desc ? '<span class="small muted">' + esc(tagihan.desc) + "</span>" : "") + "</div>" +
        '<dl class="sum-rows">' + rows((tagihan.rincian || []).map(([k, v]) => [esc(k), rupiahBaris(v)])) + "</dl>";
    }
    renderSummary();
    step("data");
  }
  function renderSummary() {
    const it = itemSekarang();
    const p = tagihan ? { desc: tagihan.desc, feat: tagihan.feat } : cariPaket(pilihan);
    $("#sum-nama").textContent = it.nama;
    $("#sum-desc").textContent = (p && p.desc) || "";
    const feat = (p && p.feat) || [];
    $("#sum-feat").innerHTML = feat.map((f) => "<li>" + I("check") + esc(f) + "</li>").join("");
    $("#sum-feat").classList.toggle("hidden", !feat.length);
    $("#sum-rows").innerHTML = rows(it.rincian.map(([k, v]) => [esc(k), rupiahBaris(v)]).concat([["Tagihan", esc(it.siklus)], ["Kode unik", "dibuat di langkah bayar", "muted"]]));
    $("[data-total-btn]").textContent = "· " + rp(it.harga);
  }
  function prefill() {
    const d = Object.assign({}, (B.pembeli && B.pembeli()) || {}, (tagihan && tagihan.pembeli) || {});
    const lama = S.pembeli || {};
    ["nama", "usaha", "wa"].forEach((k) => { if (!d[k] && lama[k]) d[k] = lama[k]; });
    if (d.wa) d.wa = String(d.wa).replace(/^\+?62/, "0");
    const catatan = (new URLSearchParams(location.search).get("catatan") || "").slice(0, 200);
    Kit.fill($("#f-data"), { nama: d.nama || "", usaha: d.usaha || "", wa: d.wa || "", catatan });
  }

  /* ---------- Langkah 2 ---------- */
  let tick = null, lastLive = -1;
  function stopTimer() { if (tick) { clearInterval(tick); tick = null; } }

  function renderPay() {
    const o = S.aktif, it = o.item;
    $("#ref").textContent = o.ref;
    $("#pp-rows").innerHTML = rows(
      [["Pesanan", esc(it.nama)], ["Tagihan", esc(it.siklus)], ["Atas nama", esc(o.usaha)]]
        .concat(it.rincian.map(([k, v]) => [esc(k), rupiahBaris(v)]))
        .concat(o.kode ? [['Kode unik <button class="tip" type="button" data-act="tip-kode" aria-label="Apa itu kode unik?">' + I("info", "ico-sm") + "</button>", "+" + rp(o.kode)]] : [])
    );
    $$("[data-total]").forEach((el) => { el.textContent = rp(o.total); });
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
    document.title = (left > 0 ? txt + " · " : "") + JUDUL;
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
    $('[data-act="static"]').setAttribute("aria-pressed", String(on));
    $("[data-static-label]").textContent = on ? "Pakai QR dengan nominal" : "Pakai QRIS statis";
    $("#qt-amount-wrap .small").textContent = on ? "Ketik nominal ini di aplikasi" : "Nominal sudah ada di QR";
    $("#static-hint").textContent = on
      ? "Ini QRIS statis. Setelah scan, ketik nominal " + rp(S.aktif.total) + " persis, termasuk kode unik."
      : "QR di atas sudah berisi nominal. Kalau aplikasimu menolak, pakai QRIS statis lalu ketik nominalnya sendiri.";
    if (!quiet) Kit.toast(on ? "Menampilkan QRIS statis. Ketik nominal sendiri saat bayar." : "Menampilkan QR dengan nominal");
  }
  function setHow(which) {
    $$("[data-how]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.how === which)));
    $("#how-lain").classList.toggle("hidden", which !== "lain");
    $("#how-ini").classList.toggle("hidden", which !== "ini");
  }

  /* Gambar QR yang disimpan memuat produk, nominal, dan nomor pesanan supaya tidak tertukar */
  function saveQrImage(o) {
    const css = getComputedStyle(document.body);
    const v = (k, d) => (css.getPropertyValue(k) || "").trim() || d;
    const brand = v("--brand", "#334155"), accent = v("--accent", "#0369a1"), head = v("--font-head", "sans-serif"), body = v("--font-body", "sans-serif"), mono = v("--font-mono", "monospace");
    const W = 720, H = 980, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    x.fillStyle = "#f4f4f5"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#fff"; x.strokeStyle = "#d4d4d8"; x.lineWidth = 3;
    x.fillRect(40, 40, W - 80, H - 80); x.strokeRect(40, 40, W - 80, H - 80);
    x.fillStyle = brand; x.fillRect(40, 40, (W - 80) / 2, 12);
    x.fillStyle = accent; x.fillRect(W / 2, 40, (W - 80) / 2, 12);
    x.fillStyle = "#111"; x.textAlign = "center";
    x.font = "800 30px " + head; x.fillText("QRIS · " + B.produk, W / 2, 110);
    x.font = "500 20px " + mono; x.fillStyle = "#555";
    x.fillText("NMID " + Q.nmid + " · " + Q.terminal, W / 2, 146);
    if (S.statis) x.drawImage($("#qr-static"), 80, 170, 560, 560);
    else { const qc = document.createElement("canvas"); qc.width = qc.height = 560; drawQr(qc, o.payload); x.drawImage(qc, 80, 170); }
    x.fillStyle = "#fef9c3"; x.strokeStyle = "#111"; x.lineWidth = 2; x.fillRect(150, 760, 420, 92); x.strokeRect(150, 760, 420, 92);
    x.fillStyle = "#111"; x.font = "700 18px " + body;
    x.fillText(S.statis ? "Ketik nominal ini di aplikasi" : "Total bayar (sudah ada di QR)", W / 2, 792);
    x.font = "800 34px " + mono; x.fillText(rp(o.total), W / 2, 834);
    x.font = "500 18px " + body; x.fillStyle = "#3f3f46";
    x.fillText("No. pesanan " + o.ref + " · berlaku sampai " + jam(o.expiresAt), W / 2, 892);
    x.fillText(B.produk + " · " + o.item.nama, W / 2, 920);
    const a = document.createElement("a");
    a.download = "QRIS-" + o.ref + ".png";
    a.href = cv.toDataURL("image/png");
    document.body.appendChild(a); a.click(); a.remove();
    Kit.toast("QR tersimpan. Buka e-wallet, pilih Scan, lalu galeri.", 3600);
    Kit.track("SaveQR", { ref: o.ref });
  }

  /* ---------- Langkah 3 ---------- */
  function renderDone() {
    const o = S.aktif, sel = B.selesai || {};
    $("#d-nama").textContent = String(o.nama).split(" ")[0];
    $("#d-teks").textContent = adaWa()
      ? "Tim sedang mencocokkan pembayaranmu. Kirim bukti bayar lewat WhatsApp supaya lebih cepat diproses."
      : "Tim sedang mencocokkan pembayaranmu. Simpan tangkapan layar bukti bayar, tim akan menghubungimu lewat WhatsApp.";
    $("#d-aktif").textContent = o.catatanAktif || "";
    $("#d-aktif").classList.toggle("hidden", !o.catatanAktif);
    $("#d-t-buat").textContent = waktu(o.createdAt);
    $("#d-t-bayar").textContent = waktu(o.paidAt);
    $("#d-wa").textContent = String(o.wa).replace(/^62/, "0");
    $("#d-proses").textContent = typeof sel.proses === "function" ? sel.proses(o) : sel.proses || "Pesanan diproses";
    $("#d-ref").textContent = o.ref;
    $("#d-item").textContent = o.item.nama;
    $("#d-total").textContent = rp(o.total);
    if (sel.app) { $("#d-app").href = sel.app.href; $("#d-app").textContent = sel.app.label; }
    step("done");
  }
  function kirimBukti() {
    const o = S.aktif;
    Kit.openWa(
      "Halo " + B.produk + ", saya sudah membayar lewat QRIS.\n\n" +
      "No. pesanan: " + o.ref + "\nPesanan: " + o.item.nama + " (" + o.item.siklus.toLowerCase() + ")\n" +
      "Total dibayar: " + rp(o.total) + "\nNama: " + o.nama + "\n" + F.usaha.label + ": " + o.usaha + "\n" +
      "Waktu bayar: " + waktu(o.paidAt) + (o.catatan ? "\nCatatan: " + o.catatan : "") +
      "\n\nBukti pembayaran saya lampirkan di chat ini.",
      "Contact", { ref: o.ref, value: o.total, currency: "IDR" }
    );
  }

  /* ---------- Aksi ---------- */
  function mulaiBayar(d) {
    S.pembeli = { nama: d.nama, usaha: d.usaha, wa: d.wa };
    if (S.aktif && S.aktif.status === "menunggu_bayar") { S.aktif.status = "diganti"; arsip(S.aktif); }
    S.aktif = buatOrder(itemSekarang(), d, tagihan ? tagihan.data : null);
    S.statis = false;
    arsip(S.aktif); save();
    Kit.track("InitiateCheckout", { plan: S.aktif.item.nama, value: S.aktif.total, currency: "IDR" });
    Kit.track("AddPaymentInfo", { method: "QRIS", ref: S.aktif.ref });
    renderPay();
  }
  function perbarui() {
    const o = S.aktif;
    const baru = buatOrder(o.item, o, o.tagihanData);
    o.status = "kedaluwarsa"; arsip(o);
    S.aktif = baru; arsip(baru); save();
    Kit.toast("QR baru dibuat dengan kode unik baru");
    renderPay();
  }
  function konfirmasiBayar() {
    const o = S.aktif;
    Kit.modal(
      "<h3>Sudah bayar " + esc(rp(o.total)) + "?</h3>" +
      '<p class="muted" style="margin-top:0">Pastikan saldo sudah terpotong dan aplikasimu menampilkan pembayaran berhasil. Simpan tangkapan layar bukti bayarnya.</p>' +
      '<div class="modal-actions"><button class="btn btn-ghost" data-close>Belum</button><button class="btn btn-primary" data-yes>' + I("check") + " Ya, sudah bayar</button></div>",
      (m, close) => {
        m.querySelector("[data-yes]").addEventListener("click", () => {
          o.status = "menunggu_verifikasi"; o.paidAt = Date.now();
          if (B.setelahBayar) { try { o.catatanAktif = B.setelahBayar(o) || ""; } catch (err) { console.error(err); } }
          arsip(o); save(); close();
          Kit.track("Purchase", { value: o.total, currency: "IDR", plan: o.item.nama, ref: o.ref });
          renderDone();
        });
      }
    );
  }
  function batalkan() {
    Kit.modal(
      '<h3>Batalkan pembayaran?</h3><p class="muted" style="margin-top:0">QR dan kode unik ini tidak bisa dipakai lagi. Kalau sudah terlanjur bayar, pilih <b>Saya sudah bayar</b> saja.</p>' +
      '<div class="modal-actions"><button class="btn btn-ghost" data-close>Kembali</button><button class="btn btn-danger" data-yes>Ya, batalkan</button></div>',
      (m, close) => {
        m.querySelector("[data-yes]").addEventListener("click", () => {
          const o = S.aktif; o.status = "batal"; arsip(o);
          S.aktif = null; save(); close();
          Kit.toast("Pembayaran dibatalkan");
          mulaiDari(o.item); renderData(); prefill();
        });
      }
    );
  }
  /* Kembalikan pilihan langkah 1 sesuai pesanan sebelumnya */
  function mulaiDari(item) {
    if (!item) return;
    if (item.jenis === "tagihan") { tagihan = B.tagihan ? B.tagihan(item.id) : null; }
    else { tagihan = null; if (cariPaket(item.id)) pilihan = item.id; if (item.per != null) periode = item.per; }
    if (!tagihan && !cariPaket(pilihan)) pilihan = (daftarPaket()[0] || {}).id;
  }

  function onClick(e) {
    const how = e.target.closest("[data-how]");
    if (how) { setHow(how.dataset.how); return; }
    if (e.target.closest("[data-ask]")) {
      e.preventDefault();
      const it = itemSekarang();
      Kit.openWa("Halo " + B.produk + ", saya mau tanya soal " + it.nama + " (" + rp(it.harga) + ") sebelum bayar.", "Lead", { plan: it.nama });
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
      case "new": {
        const item = o && o.item; S.aktif = null; save();
        mulaiDari(item);
        if (!tagihan && !daftarPaket().length) { location.href = (B.selesai.app || {}).href || "./"; return; }
        renderData(); prefill(); break;
      }
      case "tip-kode":
        Kit.modal('<h3>Apa itu kode unik?</h3><p class="muted" style="margin-top:0">Tiga digit terakhir total bayar (+' + esc(String(o.kode)) + ") adalah penanda pesananmu. Dengan nominal yang berbeda-beda, tim bisa langsung tahu pembayaran mana milikmu tanpa perlu menebak. Bayar persis sesuai total, ya.</p>" +
          '<div class="modal-actions"><button class="btn btn-primary" data-close>Mengerti</button></div>');
        break;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const root = $("#bayar");
    root.innerHTML = kerangka();
    if (!payloadValid(Q.payload)) return kosong({ judul: "QRIS belum diatur", teks: "Isi QRIS.payload di _shared/qris/qris-bayar.js dengan isi QR statis tim." });
    const cegah = B.cegah && B.cegah();
    if (cegah) return kosong(cegah);

    document.addEventListener("click", onClick);
    $("#plan-opts").addEventListener("change", (e) => { if (e.target.name === "plan") { pilihan = e.target.value; renderSummary(); } });
    $("#per-opts").addEventListener("change", (e) => { if (e.target.name === "periode") { periode = e.target.value; renderSummary(); } });
    Kit.form($("#f-data"), mulaiBayar);

    const q = new URLSearchParams(location.search);
    const qTagihan = q.get("tagihan"), qPlan = q.get("plan");
    tagihan = qTagihan && B.tagihan ? B.tagihan(qTagihan) : null;
    pilihan = cariPaket(qPlan) ? qPlan : null;
    periode = q.get("periode") && cariPeriode(q.get("periode")) ? q.get("periode") : (cariPeriode(null) || {}).id;
    const diminta = !!(tagihan || pilihan);
    const o = S.aktif;
    const sama = o && (!diminta || (tagihan ? o.item.jenis === "tagihan" && o.item.id === tagihan.id : o.item.id === pilihan));

    if (o && sama && o.status === "menunggu_verifikasi" && !diminta) { renderDone(); return; }
    if (o && sama && (o.status === "menunggu_bayar" || o.status === "kedaluwarsa")) { renderPay(); return; }
    if (!diminta) mulaiDari(o ? o.item : null);
    if (!tagihan && !pilihan) pilihan = cariPaket(B.awal) ? B.awal : (daftarPaket()[0] || {}).id;
    if (!tagihan && !pilihan) {
      if (qTagihan) return kosong({ judul: "Tagihan tidak ditemukan", teks: "Tagihan ini sudah dibayar atau tidak ada lagi. Buka aplikasi untuk melihat tagihan terbaru.", href: (B.selesai.app || {}).href || "./", label: (B.selesai.app || {}).label || "Kembali" });
      return kosong(B.kosong || { judul: "Belum ada yang perlu dibayar", teks: "Buka aplikasi untuk membuat pesanan.", href: "./", label: "Kembali" });
    }
    renderData();
    prefill();
  });
})();
