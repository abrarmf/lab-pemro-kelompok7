/* KelolaKos: dasbor pemilik kos (data di localStorage "kelolakos_v2").
   Kamar → penghuni (kontrak, deposit, kontak darurat) → tagihan bulanan + denda harian
   → pembayaran (bisa bertahap) → pengeluaran → laba bersih per bulan. */
(function () {
  const C = window.CONFIG || {};
  const P = Object.assign({ gratisKamar: 5, pro: { nama: "Pro", perKamar: 5000, minimum: 25000 }, juragan: { nama: "Juragan", harga: 149000 } }, C.paket || {});
  const TRIAL = C.trialHari || 14;
  const { $, $$, esc, rp } = Kit;
  const I = Kit.icon;
  const db = Kit.store("kelolakos_v2");
  const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const BANK = ["BCA", "BRI", "BNI", "Mandiri", "BSI", "SeaBank", "Bank Jago", "DANA", "OVO", "GoPay", "Lainnya"];
  const TIPE = ["Standar", "Kamar mandi dalam", "AC", "AC + kamar mandi dalam"];
  const KAT = ["Listrik", "Air", "Internet", "Kebersihan", "Perbaikan", "Gaji penjaga", "Pajak", "Lainnya"];
  const METODE = ["Transfer bank", "QRIS", "E-wallet", "Tunai"];
  const today = () => Kit.isoDate();
  const ym = (d) => (d || today()).slice(0, 7);
  const pad = (n) => String(n).padStart(2, "0");
  const days = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5);
  const blank = () => ({ v: 2, kos: null, kamar: [], penghuni: [], tagihan: [], keluar: [], plan: { tier: "gratis", trialEnd: null, trialUsed: false } });
  let S = db.get(null);
  if (!S || S.v !== 2) S = blank();
  const save = () => db.set(S);

  /* ---------- Hitungan ---------- */
  const kamarById = (id) => S.kamar.find((k) => k.id === id);
  const orgById = (id) => S.penghuni.find((p) => p.id === id);
  const aktif = () => S.penghuni.filter((p) => !p.keluar);
  const penghuniDi = (kid) => aktif().find((p) => p.kamarId === kid);
  const due = (t) => t.periode + "-" + pad(S.kos.tempo);
  function denda(t) {
    if (t.dendaFinal != null) return t.dendaFinal;
    if (!S.kos.denda || (t.dibayar || 0) >= t.jumlah) return 0;
    const telat = days(due(t), today());
    return telat > 0 ? Math.min(30, telat) * S.kos.denda : 0;
  }
  function st(t) {
    const d = denda(t), total = t.jumlah + d, bayar = t.dibayar || 0, sisa = Math.max(0, total - bayar);
    const telat = days(due(t), today());
    let s = sisa <= 0 ? "lunas" : telat > 0 ? "telat" : bayar > 0 ? "sebagian" : "belum";
    return { d, total, bayar, sisa, s, telat };
  }
  const ST = { lunas: ["Lunas", "ok"], telat: ["Telat", "bad"], sebagian: ["Sebagian", "warn"], belum: ["Belum bayar", "mute"] };
  function kamarState(k) {
    const p = penghuniDi(k.id);
    if (!p) return { c: "", lbl: "Kosong" };
    if (S.tagihan.some((t) => t.penghuniId === p.id && st(t).s === "telat")) return { c: "late", lbl: "Telat bayar", p };
    if (p.kontrak && days(today(), p.kontrak) <= 30) return { c: "soon", lbl: "Kontrak " + (days(today(), p.kontrak) < 0 ? "lewat" : "habis " + days(today(), p.kontrak) + " hr"), p };
    return { c: "full", lbl: p.nama.split(" ")[0], p };
  }
  function pemasukan(month) { let n = 0; S.tagihan.forEach((t) => (t.log || []).forEach((l) => { if (l.tgl.slice(0, 7) === month) n += l.jml; })); return n; }
  const pengeluaran = (month) => S.keluar.filter((x) => x.tgl.slice(0, 7) === month).reduce((a, x) => a + x.jumlah, 0);

  /* ---------- Paket ---------- */
  const isPro = () => S.plan.tier === "pro" || (S.plan.tier === "trial" && S.plan.trialEnd >= today());
  const proPrice = () => Math.max(P.pro.minimum, S.kamar.length * P.pro.perKamar);
  function planText() { return S.plan.tier === "pro" ? "Paket Pro" : isPro() ? "Uji coba Pro, sisa " + (days(today(), S.plan.trialEnd) + 1) + " hari" : "Paket Gratis"; }
  function upgrade(feature, why) {
    Kit.track("ViewUpgrade", { feature });
    Kit.modal('<span class="badge">' + I("crown", "ico-sm") + " Pro</span><h3 style=\"margin-top:12px\">" + esc(why) + '</h3><p class="muted">Pro membuka kamar tanpa batas, pengingat massal, dan laporan CSV. Harga ' + rp(P.pro.perKamar) + "/kamar/bulan, minimal " + rp(P.pro.minimum) + '.</p><p style="font-size:1.6rem;font-weight:800;margin:0">' + rp(proPrice()) + '<small class="muted" style="font-size:.9rem">/bulan untuk ' + S.kamar.length + " kamar</small></p>" +
      '<div class="modal-actions"><button class="btn btn-ghost" data-close>Nanti saja</button>' + (S.plan.trialUsed ? "" : '<button class="btn btn-soft" data-trial>' + I("gift") + " Coba " + TRIAL + " hari gratis</button>") + '<button class="btn btn-wa" data-buy>' + I("chat") + " Ajukan Pro</button></div>", (m, close) => {
      const t = m.querySelector("[data-trial]"); if (t) t.onclick = () => { startTrial(); close(); };
      m.querySelector("[data-buy]").onclick = () => { buyPro(); close(); };
    });
    return false;
  }
  function startTrial() { const d = new Date(); d.setDate(d.getDate() + TRIAL - 1); S.plan = { tier: "trial", trialEnd: Kit.isoDate(d), trialUsed: true }; save(); Kit.track("StartTrial"); Kit.toast("Uji coba Pro aktif sampai " + Kit.date(S.plan.trialEnd)); render(); }
  function buyPro() { Kit.openWa("Halo KelolaKos, saya ingin berlangganan Pro untuk " + S.kos.nama + " (" + S.kamar.length + " kamar, " + rp(proPrice()) + "/bulan).", "InitiateCheckout", { plan: "Pro", value: proPrice(), currency: "IDR" }); }

  /* ---------- WhatsApp ---------- */
  const rek = () => S.kos.bank ? S.kos.bank + " " + S.kos.norek + " a.n. " + S.kos.an : "";
  const per = (p) => { const [y, m] = p.split("-"); return BULAN[Number(m) - 1] + " " + y; };
  function waTagih(t) {
    const p = orgById(t.penghuniId), k = kamarById(t.kamarId), x = st(t);
    return "Halo " + p.nama + ", ini pengingat sewa kamar " + (k ? k.no : "") + " di " + S.kos.nama + " periode " + per(t.periode) + ".\n\nSewa: " + rp(t.jumlah) + (x.d ? "\nDenda keterlambatan (" + Math.min(30, x.telat) + " hari): " + rp(x.d) : "") + (x.bayar ? "\nSudah dibayar: " + rp(x.bayar) : "") + "\nSisa: " + rp(x.sisa) + "\nJatuh tempo: " + Kit.date(due(t)) + (rek() ? "\n\nPembayaran ke " + rek() + "." : "") + "\n\nTerima kasih.";
  }
  function waKuitansi(t) {
    const p = orgById(t.penghuniId), k = kamarById(t.kamarId), x = st(t), last = (t.log || [])[t.log.length - 1];
    return "KUITANSI " + S.kos.nama.toUpperCase() + "\n\nDiterima dari: " + p.nama + "\nKamar: " + (k ? k.no : "") + "\nPeriode: " + per(t.periode) + "\nJumlah diterima: " + rp(last ? last.jml : x.bayar) + " (" + (last ? last.metode : "") + ", " + Kit.date(last ? last.tgl : today()) + ")\nStatus: " + (x.s === "lunas" ? "LUNAS" : "sisa " + rp(x.sisa)) + "\n\nTerima kasih.";
  }
  const waTo = (num, text) => window.open(Kit.waLink(text, num), "_blank", "noopener");

  /* ---------- Tagihan ---------- */
  function generate(periode) {
    let n = 0;
    const end = periode + "-31";
    aktif().forEach((p) => {
      if (p.masuk > end) return;
      if (S.tagihan.some((t) => t.penghuniId === p.id && t.periode === periode)) return;
      const k = kamarById(p.kamarId); if (!k) return;
      S.tagihan.push({ id: Kit.uid(), penghuniId: p.id, kamarId: k.id, periode, jumlah: p.sewa || k.harga, dibayar: 0, log: [] }); n++;
    });
    save(); return n;
  }

  /* ---------- Data contoh ---------- */
  function sample() {
    S = blank();
    S.kos = { nama: "Kos Melati Tembalang", alamat: "Jl. Banjarsari No. 21, Tembalang, Semarang", tempo: 5, wa: "6281234567890", bank: "BCA", norek: "1234567890", an: "Budi Santoso", denda: 10000 };
    const nm = ["Rina Puspita", "Dimas Pratama", "Salsa Nabila", "Yoga Saputra", "Ayu Lestari", "Fikri Ramadhan", "Nadia Putri", "Bima Ardi", "Sinta Maharani", "Raka Wibowo"];
    for (let i = 0; i < 12; i++) S.kamar.push({ id: Kit.uid() + i, no: (i < 6 ? "A" : "B") + ((i % 6) + 1), tipe: TIPE[i % 3 === 0 ? 1 : 0], harga: i % 3 === 0 ? 1100000 : 850000, lantai: i < 6 ? 1 : 2 });
    const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return Kit.isoDate(x); };
    nm.forEach((n, i) => S.penghuni.push({ id: "p" + i, nama: n, wa: "62812" + (30000000 + i * 111111), kamarId: S.kamar[i].id, masuk: d(-200 - i * 20), kontrak: i === 3 ? d(20) : d(160), deposit: 500000, darurat: "Orang tua", daruratWa: "62813" + (40000000 + i * 1111), sewa: S.kamar[i].harga }));
    const cur = ym(), prev = ym(Kit.isoDate(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 10)));
    generate(prev); generate(cur);
    S.tagihan.forEach((t, i) => {
      const full = t.periode === prev ? true : i % 4 !== 1;
      if (full || i % 4 === 1 && t.periode === prev) { t.dibayar = t.jumlah; t.dendaFinal = 0; t.log = [{ tgl: t.periode + "-0" + (3 + (i % 3)), jml: t.jumlah, metode: METODE[i % 3] }]; }
    });
    const x = S.tagihan.find((t) => t.periode === cur && !t.dibayar); if (x) { x.dibayar = 300000; x.log = [{ tgl: cur + "-02", jml: 300000, metode: "Transfer bank" }]; }
    [[prev, "Listrik", "Token listrik bersama", 650000], [prev, "Air", "PDAM", 220000], [prev, "Internet", "WiFi 100 Mbps", 375000], [prev, "Gaji penjaga", "Pak Darto", 1200000], [cur, "Listrik", "Token listrik bersama", 600000], [cur, "Perbaikan", "Ganti keran kamar B2", 150000]].forEach((e) => S.keluar.push({ id: Kit.uid(), tgl: e[0] + "-04", kat: e[1], ket: e[2], jumlah: e[3] }));
    S.plan = { tier: "trial", trialEnd: d(13), trialUsed: true };
    save();
  }

  /* ---------- Pengaturan awal ---------- */
  function kosFields() {
    return '<div class="field-row"><div class="field"><label for="k-nama">Nama kos</label><input id="k-nama" name="nama" required minlength="3" maxlength="40" placeholder="Kos Melati"></div>' +
      '<div class="field"><label for="k-wa">WhatsApp pemilik</label><input id="k-wa" name="wa" data-type="phone" required placeholder="0812xxxxxxxx"></div></div>' +
      '<div class="field"><label for="k-alamat">Alamat</label><input id="k-alamat" name="alamat" required minlength="10" maxlength="120" placeholder="Jl. Banjarsari No. 21, Tembalang"></div>' +
      '<div class="field-row"><div class="field"><label for="k-tempo">Jatuh tempo setiap tanggal</label><input id="k-tempo" name="tempo" data-type="int" required min="1" max="28" value="5"><span class="hint">1 sampai 28.</span></div>' +
      '<div class="field"><label for="k-denda">Denda keterlambatan per hari</label><div class="input-group"><span class="addon">Rp</span><input id="k-denda" name="denda" data-type="money" min="0" max="100000" placeholder="0 = tanpa denda"></div><span class="hint">Maksimal dihitung 30 hari.</span></div></div>' +
      '<div class="field-row three"><div class="field"><label for="k-bank">Bank / e-wallet</label><select id="k-bank" name="bank" required><option value="">Pilih</option>' + BANK.map((b) => "<option>" + b + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="k-norek">Nomor rekening</label><input id="k-norek" name="norek" data-type="int" required data-pattern="^\\d{6,20}$" data-pattern-msg="Nomor rekening 6–20 digit angka." maxlength="20"></div>' +
      '<div class="field"><label for="k-an">Atas nama</label><input id="k-an" name="an" data-type="name" required maxlength="50"></div></div>';
  }
  function setup() {
    $("#shell").classList.add("hidden");
    const el = $("#setup"); el.classList.remove("hidden");
    el.innerHTML = '<a class="logo" href="./" style="margin-bottom:24px"><span class="logo-mark">' + I("building") + '</span>KelolaKos</a><h1 style="font-size:clamp(1.9rem,5vw,2.6rem)">Siapkan kosmu</h1><p class="muted">Data ini dipakai di pesan tagihan dan kuitansi.</p>' +
      '<form id="sf" class="card">' + kosFields() + '<h3 style="margin-top:8px">Kamar</h3><div class="field-row three"><div class="field"><label for="k-jml">Jumlah kamar</label><input id="k-jml" name="jml" data-type="int" required min="1" max="200" placeholder="10"></div>' +
      '<div class="field"><label for="k-awalan">Awalan nomor</label><input id="k-awalan" name="awalan" maxlength="2" data-pattern="^[A-Za-z]{0,2}$" data-pattern-msg="Awalan 0–2 huruf." placeholder="A"></div>' +
      '<div class="field"><label for="k-harga">Harga sewa per bulan</label><div class="input-group"><span class="addon">Rp</span><input id="k-harga" name="harga" data-type="money" required min="100000" max="20000000" placeholder="850.000"></div></div></div>' +
      '<div class="btn-row stack-m"><button class="btn btn-primary btn-lg">Simpan dan mulai</button><button type="button" class="btn btn-ghost btn-lg" id="sample">Coba dengan data contoh</button></div></form>';
    $("#sample").onclick = () => { sample(); Kit.track("UseSample"); start(); };
    Kit.form($("#sf"), (d) => {
      const n = d.jml;
      const { jml, awalan, harga } = d; delete d.jml; delete d.awalan; delete d.harga;
      d.norek = $("#k-norek").value; d.denda = d.denda || 0;
      S.kos = d;
      for (let i = 1; i <= jml; i++) S.kamar.push({ id: Kit.uid() + i, no: (awalan || "").toUpperCase() + i, tipe: "Standar", harga, lantai: 1 });
      if (n > P.gratisKamar) S.plan = { tier: "trial", trialEnd: (() => { const x = new Date(); x.setDate(x.getDate() + TRIAL - 1); return Kit.isoDate(x); })(), trialUsed: true };
      save(); Kit.track("CompleteRegistration", { rooms: n });
      if (n > P.gratisKamar) Kit.toast("Kosmu punya lebih dari " + P.gratisKamar + " kamar, uji coba Pro " + TRIAL + " hari diaktifkan", 4500);
      start();
    });
  }

  /* ---------- Modal ---------- */
  function kamarModal(k) {
    if (!k && !isPro() && S.kamar.length >= P.gratisKamar) return upgrade("limit-kamar", "Paket Gratis memuat " + P.gratisKamar + " kamar");
    Kit.modal("<h3>" + (k ? "Ubah kamar " + esc(k.no) : "Tambah kamar") + '</h3><form id="kf"><div class="field-row three"><div class="field"><label for="r-no">Nomor kamar</label><input id="r-no" name="no" required maxlength="6" data-pattern="^[A-Za-z0-9-]{1,6}$" data-pattern-msg="Huruf, angka, atau tanda hubung, maks. 6."></div>' +
      '<div class="field"><label for="r-lantai">Lantai</label><input id="r-lantai" name="lantai" data-type="int" required min="1" max="20" value="1"></div><div class="field"><label for="r-tipe">Tipe</label><select id="r-tipe" name="tipe">' + TIPE.map((t) => "<option>" + t + "</option>").join("") + "</select></div></div>" +
      '<div class="field"><label for="r-harga">Harga sewa per bulan</label><div class="input-group"><span class="addon">Rp</span><input id="r-harga" name="harga" data-type="money" required min="100000" max="20000000"></div></div>' +
      '<div class="modal-actions">' + (k && !penghuniDi(k.id) ? '<button type="button" class="btn btn-danger" data-delk>Hapus kamar</button>' : "") + '<button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan</button></div></form>', (m, close) => {
      const f = $("#kf", m);
      if (k) Kit.fill(f, k);
      const del = m.querySelector("[data-delk]");
      if (del) del.onclick = () => { if (confirm("Hapus kamar " + k.no + "?")) { S.kamar = S.kamar.filter((x) => x !== k); save(); close(); render(); } };
      Kit.form(f, (d) => {
        d.no = d.no.toUpperCase();
        if (S.kamar.some((x) => x.no === d.no && x !== k)) { Kit.showError($("#r-no", f), "Nomor kamar " + d.no + " sudah dipakai."); return; }
        if (k) Object.assign(k, d); else S.kamar.push(Object.assign({ id: Kit.uid() }, d));
        save(); close(); Kit.toast("Kamar disimpan"); render();
      });
    });
  }
  function penghuniModal(p, kamarId) {
    const kosong = S.kamar.filter((k) => !penghuniDi(k.id) || (p && p.kamarId === k.id));
    if (!kosong.length) { Kit.toast("Semua kamar terisi. Tambah kamar dulu."); return; }
    Kit.modal("<h3>" + (p ? "Ubah penghuni" : "Penghuni baru") + '</h3><form id="pf">' +
      '<div class="field-row"><div class="field"><label for="h-nama">Nama lengkap</label><input id="h-nama" name="nama" data-type="name" required maxlength="50"></div><div class="field"><label for="h-wa">WhatsApp</label><input id="h-wa" name="wa" data-type="phone" required></div></div>' +
      '<div class="field-row"><div class="field"><label for="h-kamar">Kamar</label><select id="h-kamar" name="kamarId" required><option value="">Pilih kamar kosong</option>' + kosong.map((k) => '<option value="' + k.id + '">' + esc(k.no) + " · " + esc(k.tipe) + " · " + rp(k.harga) + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="h-sewa">Sewa per bulan</label><div class="input-group"><span class="addon">Rp</span><input id="h-sewa" name="sewa" data-type="money" required min="100000" max="20000000"></div><span class="hint">Otomatis dari harga kamar, bisa diubah.</span></div></div>' +
      '<div class="field-row"><div class="field"><label for="h-masuk">Tanggal masuk</label><input id="h-masuk" name="masuk" type="date" data-type="date" required data-max-date="today+60"></div><div class="field"><label for="h-kontrak">Kontrak sampai</label><input id="h-kontrak" name="kontrak" type="date" data-type="date" required data-gte="#h-masuk"></div></div>' +
      '<div class="field"><label for="h-deposit">Deposit</label><div class="input-group"><span class="addon">Rp</span><input id="h-deposit" name="deposit" data-type="money" min="0" max="20000000" placeholder="0"></div></div>' +
      '<div class="field-row"><div class="field"><label for="h-darurat">Kontak darurat</label><input id="h-darurat" name="darurat" data-type="name" required maxlength="50" placeholder="Nama orang tua/wali"></div><div class="field"><label for="h-dwa">WhatsApp kontak darurat</label><input id="h-dwa" name="daruratWa" data-type="phone" required></div></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan</button></div></form>', (m, close) => {
      const f = $("#pf", m);
      const loc = (n) => n ? "0" + String(n).replace(/^62/, "") : "";
      if (p) Kit.fill(f, Object.assign({}, p, { wa: loc(p.wa), daruratWa: loc(p.daruratWa) }));
      else { if (kamarId) $("#h-kamar", f).value = kamarId; $("#h-masuk", f).value = today(); const x = new Date(); x.setFullYear(x.getFullYear() + 1); $("#h-kontrak", f).value = Kit.isoDate(x); }
      const syncSewa = () => { const k = kamarById($("#h-kamar", f).value); if (k && (!p || p.kamarId !== k.id)) Kit.setVal($("#h-sewa", f), k.harga); };
      $("#h-kamar", f).addEventListener("change", syncSewa); if (!p) syncSewa();
      Kit.form(f, (d) => {
        if (d.wa === d.daruratWa) { Kit.showError($("#h-dwa", f), "Kontak darurat harus nomor yang berbeda."); return; }
        if (S.penghuni.some((x) => !x.keluar && x.wa === d.wa && x !== p)) { Kit.showError($("#h-wa", f), "Nomor ini sudah terdaftar untuk penghuni lain."); return; }
        d.deposit = d.deposit || 0;
        if (p) Object.assign(p, d); else S.penghuni.push(Object.assign({ id: Kit.uid() }, d));
        save(); close(); Kit.toast("Penghuni disimpan"); render();
      });
    });
  }
  function payModal(t) {
    const x = st(t), p = orgById(t.penghuniId);
    Kit.modal("<h3>Catat pembayaran</h3><p class=\"muted\" style=\"margin-top:0\">" + esc(p.nama) + " · " + per(t.periode) + '</p><div class="kpis" style="margin-bottom:16px"><div class="kpi"><div class="k-label">Tagihan + denda</div><div class="k-val">' + rp(x.total) + '</div></div><div class="kpi"><div class="k-label">Sisa</div><div class="k-val" style="color:var(--bad)">' + rp(x.sisa) + "</div></div></div>" +
      '<form id="yf"><div class="field-row"><div class="field"><label for="y-jml">Jumlah diterima</label><div class="input-group"><span class="addon">Rp</span><input id="y-jml" name="jml" data-type="money" required min="1" max="' + x.sisa + '"></div><button type="button" class="btn btn-soft btn-sm" style="margin-top:6px;justify-self:start" data-full>Lunasi ' + rp(x.sisa) + "</button></div>" +
      '<div class="field"><label for="y-tgl">Tanggal bayar</label><input id="y-tgl" name="tgl" type="date" data-type="date" required data-max-date="today" value="' + today() + '"></div></div>' +
      '<div class="field"><label for="y-met">Metode</label><select id="y-met" name="metode">' + METODE.map((mm) => "<option>" + mm + "</option>").join("") + "</select></div>" +
      '<label class="choice" style="margin-bottom:8px"><input type="checkbox" name="kirim" checked> Kirim kuitansi lewat WhatsApp setelah disimpan</label>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan</button></div></form>', (m, close) => {
      const f = $("#yf", m);
      m.querySelector("[data-full]").onclick = () => { Kit.setVal($("#y-jml", f), x.sisa); Kit.showError($("#y-jml", f), ""); };
      Kit.form(f, (d) => {
        t.log = t.log || []; t.log.push({ tgl: d.tgl, jml: d.jml, metode: d.metode });
        t.dibayar = (t.dibayar || 0) + d.jml;
        if (st(t).sisa <= 0 || t.dibayar >= x.total) t.dendaFinal = x.d;
        save(); close(); Kit.toast(st(t).s === "lunas" ? "Tagihan lunas" : "Pembayaran dicatat"); Kit.track("RecordPayment");
        if (d.kirim) waTo(p.wa, waKuitansi(t));
        render();
      });
    });
  }
  function keluarModal(e) {
    Kit.modal("<h3>" + (e ? "Ubah pengeluaran" : "Catat pengeluaran") + '</h3><form id="ef"><div class="field-row"><div class="field"><label for="e-tgl">Tanggal</label><input id="e-tgl" name="tgl" type="date" data-type="date" required data-max-date="today" value="' + today() + '"></div>' +
      '<div class="field"><label for="e-kat">Kategori</label><select id="e-kat" name="kat" required><option value="">Pilih kategori</option>' + KAT.map((k) => "<option>" + k + "</option>").join("") + "</select></div></div>" +
      '<div class="field"><label for="e-ket">Keterangan</label><input id="e-ket" name="ket" required minlength="3" maxlength="80" placeholder="Token listrik bersama"></div>' +
      '<div class="field"><label for="e-jml">Jumlah</label><div class="input-group"><span class="addon">Rp</span><input id="e-jml" name="jumlah" data-type="money" required min="1000" max="100000000"></div></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan</button></div></form>', (m, close) => {
      const f = $("#ef", m); if (e) Kit.fill(f, e);
      Kit.form(f, (d) => { if (e) Object.assign(e, d); else S.keluar.push(Object.assign({ id: Kit.uid() }, d)); save(); close(); Kit.toast("Pengeluaran dicatat"); render(); });
    });
  }
  function checkoutModal(p) {
    Kit.modal("<h3>Penghuni keluar</h3><p class=\"muted\">" + esc(p.nama) + " · kamar " + esc((kamarById(p.kamarId) || {}).no || "") + '</p><form id="of"><div class="field"><label for="o-tgl">Tanggal keluar</label><input id="o-tgl" name="tgl" type="date" data-type="date" required value="' + today() + '"></div>' +
      '<div class="field"><label for="o-dep">Deposit dikembalikan</label><div class="input-group"><span class="addon">Rp</span><input id="o-dep" name="dep" data-type="money" min="0" max="' + (p.deposit || 0) + '"></div><span class="hint">Deposit tercatat ' + rp(p.deposit || 0) + ".</span></div>" +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-danger">Simpan</button></div></form>', (m, close) => {
      const f = $("#of", m); Kit.setVal($("#o-dep", f), p.deposit || 0);
      Kit.form(f, (d) => { p.keluar = d.tgl; p.depositKembali = d.dep || 0; save(); close(); Kit.toast(p.nama + " ditandai keluar, kamar kini kosong"); render(); });
    });
  }

  /* ---------- Tampilan ---------- */
  const view = () => $("#view");
  const TITLES = { ringkasan: "Ringkasan", kamar: "Kamar", tagihan: "Tagihan", keuangan: "Keuangan", penghuni: "Penghuni", pengaturan: "Pengaturan" };
  let current = "ringkasan", periode = ym(), fTag = "semua", year = new Date().getFullYear(), pQ = "";
  const kp = (ic, label, val, sub) => '<div class="kpi"><div class="k-label">' + I(ic, "ico-sm") + " " + label + '</div><div class="k-val">' + val + '</div><div class="k-sub">' + (sub || "") + "</div></div>";
  function render() {
    $("#title").textContent = TITLES[current];
    $("#sub").textContent = S.kos.nama + " · " + planText();
    const telat = S.tagihan.filter((t) => st(t).s === "telat").length;
    $("#dot-tagihan").textContent = telat; $("#dot-tagihan").classList.toggle("hidden", !telat);
    $("#side-foot").innerHTML = '<div class="plan-card"><b>' + esc(planText()) + '</b><span class="muted">' + S.kamar.length + " kamar" + (isPro() ? "" : " dari " + P.gratisKamar) + "</span>" + (S.plan.tier !== "pro" ? '<button class="btn btn-primary btn-sm btn-block" style="margin-top:10px" data-upgrade>' + I("crown", "ico-sm") + " Langganan Pro</button>" : "") + "</div>";
    ({ ringkasan: vRingkasan, kamar: vKamar, tagihan: vTagihan, keuangan: vKeuangan, penghuni: vPenghuni, pengaturan: vPengaturan })[current]();
    Kit.hydrateIcons(view());
  }
  function floor(list) {
    return '<div class="floor">' + list.map((k) => { const s = kamarState(k); return '<button class="tile ' + s.c + '" data-kamar="' + k.id + '"><b>' + esc(k.no) + "</b><small>" + esc(s.lbl) + "</small></button>"; }).join("") + "</div>" +
      '<div class="legend" style="margin-top:12px"><span><i style="background:var(--t-full)"></i>Terisi</span><span><i style="background:var(--t-late)"></i>Telat bayar</span><span><i style="background:var(--t-soon)"></i>Kontrak ≤30 hari</span><span><i style="background:var(--t-empty)"></i>Kosong</span></div>';
  }
  function vRingkasan() {
    const cur = ym(), tg = S.tagihan.filter((t) => t.periode === cur);
    const terisi = S.kamar.filter((k) => penghuniDi(k.id)).length;
    const target = tg.reduce((a, t) => a + st(t).total, 0), masuk = tg.reduce((a, t) => a + Math.min(st(t).bayar, st(t).total), 0);
    const tunggak = S.tagihan.filter((t) => st(t).s === "telat");
    const kontrak = aktif().filter((p) => p.kontrak && days(today(), p.kontrak) <= 30).sort((a, b) => a.kontrak.localeCompare(b.kontrak));
    const laba = pemasukan(cur) - pengeluaran(cur);
    view().innerHTML = '<div class="stack">' + (!tg.length && aktif().length ? '<div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;border-color:var(--brand)"><div style="flex:1;min-width:200px"><b>Tagihan ' + per(cur) + ' belum dibuat</b><div class="small muted">Buat tagihan untuk ' + aktif().length + " penghuni aktif sekaligus.</div></div><button class=\"btn btn-primary\" data-gen=\"" + cur + '">' + I("receipt") + " Buat tagihan</button></div>" : "") +
      '<div class="kpis">' + kp("bed", "Okupansi", (S.kamar.length ? Math.round(terisi / S.kamar.length * 100) : 0) + "%", terisi + " dari " + S.kamar.length + " kamar") + kp("receipt", "Terkumpul " + BULAN[Number(cur.slice(5)) - 1], rp(masuk), "dari " + rp(target)) + kp("alert", "Tunggakan", rp(tunggak.reduce((a, t) => a + st(t).sisa, 0)), tunggak.length + " tagihan telat") + kp("trend", "Laba bulan ini", rp(laba), "pemasukan − pengeluaran") + "</div>" +
      '<div class="dash"><section class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h3 style="margin:0">Denah kamar</h3><button class="btn btn-ghost btn-sm" data-view="kamar">Kelola</button></div>' + floor(S.kamar) + "</section>" +
      '<section class="stack" style="gap:12px"><h3 style="margin:0">Perlu perhatian</h3>' +
      (tunggak.length || kontrak.length ? tunggak.slice(0, 5).map((t) => { const p = orgById(t.penghuniId), x = st(t); return '<div class="alert-row">' + I("alert") + '<div class="grow" style="flex:1;min-width:0"><b>' + esc(p.nama) + '</b><div class="small muted">Telat ' + x.telat + " hari · sisa " + rp(x.sisa) + '</div></div><button class="btn btn-wa btn-sm" data-remind="' + t.id + '">' + I("chat", "ico-sm") + " Tagih</button></div>"; }).join("") +
        kontrak.slice(0, 4).map((p) => '<div class="alert-row warn">' + I("calendar") + '<div class="grow" style="flex:1;min-width:0"><b>' + esc(p.nama) + '</b><div class="small muted">Kontrak ' + (days(today(), p.kontrak) < 0 ? "sudah lewat" : "habis " + Kit.date(p.kontrak)) + '</div></div><button class="btn btn-ghost btn-sm" data-renew="' + p.id + '">Perpanjang</button></div>').join("") : '<div class="empty">' + I("check") + "<p>Semua aman. Tidak ada tunggakan atau kontrak yang segera habis.</p></div>") + "</section></div></div>";
  }
  function vKamar() {
    const lantai = [...new Set(S.kamar.map((k) => k.lantai))].sort((a, b) => a - b);
    view().innerHTML = '<div class="view-head"><div><h2>Kamar</h2><p>' + S.kamar.length + " kamar · " + S.kamar.filter((k) => !penghuniDi(k.id)).length + ' kosong. Ketuk kamar untuk detail.</p></div><button class="btn btn-primary" data-act="add-kamar">' + I("plus") + " Tambah kamar</button></div>" +
      '<div class="stack">' + lantai.map((l) => '<section class="card"><h3>Lantai ' + l + "</h3>" + floor(S.kamar.filter((k) => k.lantai === l)) + "</section>").join("") + "</div>";
  }
  function kamarDetail(k) {
    const s = kamarState(k), p = s.p;
    Kit.modal('<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Kamar ' + esc(k.no) + '</h3><span class="badge ' + (s.c === "late" ? "bad" : s.c === "soon" ? "warn" : s.c ? "ok" : "mute") + '">' + esc(p ? s.lbl === p.nama.split(" ")[0] ? "Terisi" : s.lbl : "Kosong") + '</span></div><p class="muted">' + esc(k.tipe) + " · lantai " + k.lantai + " · " + rp(k.harga) + "/bulan</p>" +
      (p ? '<div class="card" style="box-shadow:none"><b>' + esc(p.nama) + '</b><div class="small muted">0' + esc(String(p.wa).replace(/^62/, "")) + " · masuk " + Kit.date(p.masuk) + " · kontrak sampai " + Kit.date(p.kontrak) + "<br>Deposit " + rp(p.deposit || 0) + " · darurat: " + esc(p.darurat) + "</div></div>" : "") +
      '<div class="modal-actions">' + (p ? '<button class="btn btn-ghost" data-k-edit-p>Ubah penghuni</button><button class="btn btn-danger" data-k-out>Penghuni keluar</button>' : '<button class="btn btn-primary" data-k-new>Isi kamar ini</button>') + '<button class="btn btn-ghost" data-k-edit>Ubah kamar</button></div>', (m, close) => {
      const on = (sel, fn) => { const b = m.querySelector(sel); if (b) b.onclick = () => { close(); fn(); }; };
      on("[data-k-edit]", () => kamarModal(k)); on("[data-k-new]", () => penghuniModal(null, k.id)); on("[data-k-edit-p]", () => penghuniModal(p)); on("[data-k-out]", () => checkoutModal(p));
    });
  }
  function vTagihan() {
    const months = [...new Set(S.tagihan.map((t) => t.periode).concat([ym()]))].sort().reverse();
    const list = S.tagihan.filter((t) => t.periode === periode).filter((t) => fTag === "semua" || st(t).s === fTag || (fTag === "belum" && st(t).s !== "lunas"));
    const all = S.tagihan.filter((t) => t.periode === periode);
    view().innerHTML = '<div class="view-head"><div><h2>Tagihan ' + per(periode) + '</h2><p>Jatuh tempo tanggal ' + S.kos.tempo + (S.kos.denda ? " · denda " + rp(S.kos.denda) + "/hari" : "") + '</p></div><div class="btn-row"><select id="t-per" aria-label="Periode" style="width:auto">' + months.map((m) => '<option value="' + m + '"' + (m === periode ? " selected" : "") + ">" + per(m) + "</option>").join("") + '</select><button class="btn btn-soft" data-gen="' + periode + '">' + I("refresh") + ' Buat tagihan</button><button class="btn btn-wa" data-act="mass">' + I("send") + " Tagih semua" + (isPro() ? "" : " (Pro)") + "</button></div></div>" +
      '<div class="kpis" style="margin-bottom:16px">' + kp("receipt", "Total tagihan", rp(all.reduce((a, t) => a + st(t).total, 0))) + kp("check", "Lunas", all.filter((t) => st(t).s === "lunas").length + " / " + all.length) + kp("alert", "Telat", all.filter((t) => st(t).s === "telat").length) + kp("wallet", "Sisa", rp(all.reduce((a, t) => a + st(t).sisa, 0))) + "</div>" +
      '<div class="seg" role="group" aria-label="Saring" style="margin-bottom:14px">' + [["semua", "Semua"], ["belum", "Belum lunas"], ["telat", "Telat"], ["lunas", "Lunas"]].map((x) => '<button data-ft="' + x[0] + '" aria-pressed="' + (fTag === x[0]) + '">' + x[1] + "</button>").join("") + "</div>" +
      (list.length ? '<div class="table-wrap"><table class="rtable"><thead><tr><th>Penghuni</th><th>Kamar</th><th class="num">Sewa</th><th class="num">Denda</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Status</th><th></th></tr></thead><tbody>' +
        list.map((t) => { const p = orgById(t.penghuniId), k = kamarById(t.kamarId), x = st(t); return '<tr><td class="td-main" data-label="Penghuni">' + esc(p ? p.nama : "-") + '</td><td data-label="Kamar">' + esc(k ? k.no : "-") + '</td><td class="num" data-label="Sewa">' + rp(t.jumlah) + '</td><td class="num" data-label="Denda">' + (x.d ? rp(x.d) : "-") + '</td><td class="num" data-label="Dibayar">' + rp(x.bayar) + '</td><td class="num" data-label="Sisa"><b>' + rp(x.sisa) + '</b></td><td data-label="Status"><span class="badge ' + ST[x.s][1] + '">' + ST[x.s][0] + (x.s === "telat" ? " " + x.telat + " hr" : "") + '</span></td><td data-label="Aksi"><div class="btn-row" style="justify-content:flex-end;flex-wrap:nowrap">' +
          (x.sisa ? '<button class="btn btn-primary btn-sm" data-pay="' + t.id + '">Bayar</button><button class="btn btn-ghost btn-sm btn-icon" data-remind="' + t.id + '" aria-label="Kirim pengingat">' + I("chat", "ico-sm") + "</button>" : '<button class="btn btn-ghost btn-sm" data-receipt="' + t.id + '">' + I("receipt", "ico-sm") + " Kuitansi</button>") + "</div></td></tr>"; }).join("") + "</tbody></table></div>"
        : '<div class="empty">' + I("receipt") + "<p>Belum ada tagihan untuk filter ini.</p></div>");
    $("#t-per").onchange = (e) => { periode = e.target.value; render(); };
  }
  function vKeuangan() {
    const rows = BULAN.map((b, i) => { const m = year + "-" + pad(i + 1); return { b, m, in: pemasukan(m), out: pengeluaran(m) }; });
    const max = Math.max(1, ...rows.map((r) => Math.max(r.in, r.out)));
    const tIn = rows.reduce((a, r) => a + r.in, 0), tOut = rows.reduce((a, r) => a + r.out, 0);
    const exp = S.keluar.filter((x) => x.tgl.startsWith(String(year))).sort((a, b) => b.tgl.localeCompare(a.tgl));
    view().innerHTML = '<div class="view-head"><div><h2>Keuangan ' + year + '</h2><p>Pemasukan dihitung dari pembayaran yang dicatat.</p></div><div class="btn-row"><select id="k-year" style="width:auto" aria-label="Tahun">' + [year + 1, year, year - 1, year - 2].map((y) => "<option" + (y === year ? " selected" : "") + ">" + y + "</option>").join("") + '</select><button class="btn btn-primary" data-act="add-out">' + I("plus") + ' Pengeluaran</button><button class="btn btn-ghost" data-act="csv">' + I("download") + " CSV" + (isPro() ? "" : " (Pro)") + "</button></div></div>" +
      '<div class="kpis three" style="margin-bottom:16px">' + kp("trend", "Pemasukan", rp(tIn)) + kp("wallet", "Pengeluaran", rp(tOut)) + kp("chart", "Laba bersih", rp(tIn - tOut), tIn ? Math.round((tIn - tOut) / tIn * 100) + "% margin" : "") + "</div>" +
      '<div class="dash"><section class="card"><h3>Per bulan</h3><div class="chart">' + rows.map((r) => '<div class="col"><div class="bars"><span class="in" style="height:' + (r.in / max * 100) + '%" title="Pemasukan ' + rp(r.in) + '"></span><span class="out" style="height:' + (r.out / max * 100) + '%" title="Pengeluaran ' + rp(r.out) + '"></span></div>' + r.b + "</div>").join("") + '</div><div class="legend" style="margin-top:10px"><span><i style="background:var(--brand)"></i>Pemasukan</span><span><i style="background:#fda4af"></i>Pengeluaran</span></div>' +
      '<div class="table-wrap" style="margin-top:16px"><table class="rtable"><thead><tr><th>Bulan</th><th class="num">Pemasukan</th><th class="num">Pengeluaran</th><th class="num">Laba</th></tr></thead><tbody>' + rows.filter((r) => r.in || r.out).map((r) => '<tr><td class="td-main" data-label="Bulan">' + r.b + " " + year + '</td><td class="num" data-label="Pemasukan">' + rp(r.in) + '</td><td class="num" data-label="Pengeluaran">' + rp(r.out) + '</td><td class="num" data-label="Laba"><b>' + rp(r.in - r.out) + "</b></td></tr>").join("") + "</tbody></table></div></section>" +
      '<section class="card"><h3>Pengeluaran</h3>' + (exp.length ? '<div class="list">' + exp.map((x) => '<div class="row-item"><div class="grow"><div class="title">' + esc(x.ket) + '</div><div class="small muted">' + esc(x.kat) + " · " + Kit.date(x.tgl) + "</div></div><b>" + rp(x.jumlah) + '</b><button class="btn btn-ghost btn-sm btn-icon" data-out="' + x.id + '" aria-label="Ubah">' + I("edit", "ico-sm") + '</button><button class="btn btn-ghost btn-sm btn-icon" data-delout="' + x.id + '" aria-label="Hapus">' + I("trash", "ico-sm") + "</button></div>").join("") + "</div>" : '<p class="muted">Belum ada pengeluaran tahun ini.</p>') + "</section></div>";
    $("#k-year").onchange = (e) => { year = Number(e.target.value); render(); };
  }
  function vPenghuni() {
    const list = aktif().filter((p) => !pQ || (p.nama + p.wa).toLowerCase().includes(pQ.toLowerCase())).sort((a, b) => ((kamarById(a.kamarId) || {}).no || "").localeCompare((kamarById(b.kamarId) || {}).no || "", "id", { numeric: true }));
    const past = S.penghuni.filter((p) => p.keluar);
    view().innerHTML = '<div class="view-head"><div><h2>Penghuni</h2><p>' + aktif().length + " aktif · " + past.length + ' pernah tinggal</p></div><input type="search" id="p-q" style="max-width:280px" placeholder="Cari nama atau nomor" value="' + esc(pQ) + '" aria-label="Cari penghuni"></div>' +
      (list.length ? '<div class="table-wrap"><table class="rtable"><thead><tr><th>Nama</th><th>Kamar</th><th>WhatsApp</th><th>Kontrak sampai</th><th class="num">Deposit</th><th></th></tr></thead><tbody>' + list.map((p) => { const k = kamarById(p.kamarId), dl = days(today(), p.kontrak); return '<tr><td class="td-main" data-label="Nama">' + esc(p.nama) + '</td><td data-label="Kamar">' + esc(k ? k.no : "-") + '</td><td data-label="WhatsApp">0' + esc(String(p.wa).replace(/^62/, "")) + '</td><td data-label="Kontrak">' + Kit.date(p.kontrak) + (dl <= 30 ? ' <span class="badge warn">' + (dl < 0 ? "lewat" : dl + " hr") + "</span>" : "") + '</td><td class="num" data-label="Deposit">' + rp(p.deposit || 0) + '</td><td data-label="Aksi"><div class="btn-row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn-ghost btn-sm" data-editp="' + p.id + '">Ubah</button><button class="btn btn-ghost btn-sm" data-outp="' + p.id + '">Keluar</button></div></td></tr>'; }).join("") + "</tbody></table></div>"
        : '<div class="empty">' + I("users") + '<p>Belum ada penghuni.</p><button class="btn btn-primary" data-act="add-p">Tambah penghuni</button></div>') +
      (past.length ? '<details style="margin-top:20px"><summary style="cursor:pointer;font-weight:700">Riwayat penghuni (' + past.length + ")</summary><div class=\"list\" style=\"margin-top:10px\">" + past.map((p) => '<div class="row-item"><div class="grow"><div class="title">' + esc(p.nama) + '</div><div class="small muted">Keluar ' + Kit.date(p.keluar) + " · deposit kembali " + rp(p.depositKembali || 0) + "</div></div></div>").join("") + "</div></details>" : "");
    let tm; $("#p-q").oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { pQ = e.target.value; render(); const q = $("#p-q"); q.focus(); q.setSelectionRange(pQ.length, pQ.length); }, 250); };
  }
  function vPengaturan() {
    view().innerHTML = '<div class="split"><form id="cf" class="card"><h3>Profil kos</h3>' + kosFields() + '<button class="btn btn-primary">Simpan</button></form>' +
      '<div class="stack"><section class="card"><h3>Paket</h3><p style="font-size:1.4rem;font-weight:800;margin:0">' + esc(planText()) + '</p><p class="muted small">' + S.kamar.length + " kamar · Pro " + rp(proPrice()) + "/bulan</p>" +
      '<div class="stack" style="gap:10px">' + (S.plan.trialUsed ? "" : '<button class="btn btn-soft btn-block" data-act="trial">' + I("gift") + " Coba Pro " + TRIAL + " hari</button>") + (S.plan.tier !== "pro" ? '<button class="btn btn-primary btn-block" data-act="buy">' + I("crown") + " Langganan Pro</button>" : "") + '<button class="btn btn-ghost btn-block" data-act="juragan">' + I("users") + " Juragan " + rp(P.juragan.harga) + "/bulan</button></div></section>" +
      '<section class="card"><h3>Data</h3><div class="stack" style="gap:10px"><button class="btn btn-ghost btn-block" data-act="backup">' + I("download") + ' Unduh cadangan</button><label class="btn btn-ghost btn-block">' + I("upload") + ' Pulihkan cadangan<input type="file" accept="application/json" id="restore" class="sr-only"></label><button class="btn btn-danger btn-block" data-act="reset">' + I("trash") + " Hapus semua data</button></div></section></div></div>";
    const f = $("#cf");
    Kit.fill(f, Object.assign({}, S.kos, { wa: "0" + String(S.kos.wa).replace(/^62/, ""), denda: S.kos.denda || null }));
    Kit.form(f, (d) => { d.norek = $("#k-norek").value; d.denda = d.denda || 0; Object.assign(S.kos, d); save(); Kit.toast("Profil kos disimpan"); render(); });
    $("#restore").onchange = (e) => { const file = e.target.files[0]; if (!file) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (d.v !== 2 || !d.kos) throw 0; S = d; save(); Kit.toast("Data dipulihkan"); render(); } catch (err) { Kit.toast("File cadangan tidak valid"); } }; r.readAsText(file); };
  }

  /* ---------- Aksi ---------- */
  function onClick(e) {
    const g = (sel) => e.target.closest(sel);
    let b;
    if (g("[data-upgrade]")) return upgrade("sidebar", "Kelola kos tanpa batas dengan Pro");
    if ((b = g("[data-kamar]"))) return kamarDetail(kamarById(b.dataset.kamar));
    if ((b = g("[data-gen]"))) { const n = generate(b.dataset.gen); periode = b.dataset.gen; Kit.toast(n ? n + " tagihan dibuat" : "Semua penghuni sudah punya tagihan periode ini"); location.hash = "tagihan"; return render(); }
    if ((b = g("[data-pay]"))) return payModal(S.tagihan.find((t) => t.id === b.dataset.pay));
    if ((b = g("[data-remind]"))) { const t = S.tagihan.find((x) => x.id === b.dataset.remind); waTo(orgById(t.penghuniId).wa, waTagih(t)); Kit.track("SendReminder"); return; }
    if ((b = g("[data-receipt]"))) { const t = S.tagihan.find((x) => x.id === b.dataset.receipt); return waTo(orgById(t.penghuniId).wa, waKuitansi(t)); }
    if ((b = g("[data-ft]"))) { fTag = b.dataset.ft; return render(); }
    if ((b = g("[data-renew]"))) return penghuniModal(orgById(b.dataset.renew));
    if ((b = g("[data-editp]"))) return penghuniModal(orgById(b.dataset.editp));
    if ((b = g("[data-outp]"))) return checkoutModal(orgById(b.dataset.outp));
    if ((b = g("[data-out]"))) return keluarModal(S.keluar.find((x) => x.id === b.dataset.out));
    if ((b = g("[data-delout]"))) { if (confirm("Hapus pengeluaran ini?")) { S.keluar = S.keluar.filter((x) => x.id !== b.dataset.delout); save(); render(); } return; }
    if (!(b = g("[data-act]"))) return;
    switch (b.dataset.act) {
      case "add-kamar": kamarModal(); break;
      case "add-p": penghuniModal(); break;
      case "add-out": keluarModal(); break;
      case "trial": startTrial(); break;
      case "buy": buyPro(); break;
      case "juragan": Kit.openWa("Halo KelolaKos, saya tertarik paket Juragan (" + rp(P.juragan.harga) + "/bulan) untuk " + S.kos.nama + ".", "InitiateCheckout", { plan: "Juragan", value: P.juragan.harga, currency: "IDR" }); break;
      case "mass": {
        if (!isPro()) { upgrade("mass", "Tagih semua penunggak sekaligus dengan Pro"); break; }
        const list = S.tagihan.filter((t) => t.periode === periode && st(t).sisa > 0);
        if (!list.length) { Kit.toast("Tidak ada tagihan yang perlu ditagih"); break; }
        Kit.modal("<h3>Tagih " + list.length + ' penghuni</h3><p class="muted">Ketuk satu per satu. Tombol yang sudah diketuk berubah warna.</p><div class="list">' + list.map((t) => { const p = orgById(t.penghuniId); return '<div class="row-item"><div class="grow"><div class="title">' + esc(p.nama) + '</div><div class="small muted">Sisa ' + rp(st(t).sisa) + '</div></div><button class="btn btn-wa btn-sm" data-m="' + t.id + '">' + I("send", "ico-sm") + " Kirim</button></div>"; }).join("") + '</div><div class="modal-actions"><button class="btn btn-ghost" data-close>Selesai</button></div>', (m) => {
          m.addEventListener("click", (ev) => { const x = ev.target.closest("[data-m]"); if (!x) return; const t = S.tagihan.find((y) => y.id === x.dataset.m); waTo(orgById(t.penghuniId).wa, waTagih(t)); x.className = "btn btn-ghost btn-sm"; x.textContent = "Terkirim"; });
        });
        break;
      }
      case "csv": {
        if (!isPro()) { upgrade("csv", "Unduh laporan CSV tersedia di Pro"); break; }
        const rows = [["Periode", "Penghuni", "Kamar", "Sewa", "Denda", "Dibayar", "Sisa", "Status"]].concat(S.tagihan.filter((t) => t.periode.startsWith(String(year))).map((t) => { const x = st(t); return [t.periode, (orgById(t.penghuniId) || {}).nama, (kamarById(t.kamarId) || {}).no, t.jumlah, x.d, x.bayar, x.sisa, ST[x.s][0]]; }))
          .concat([[], ["Tanggal", "Kategori", "Keterangan", "Pengeluaran"]]).concat(S.keluar.filter((x) => x.tgl.startsWith(String(year))).map((x) => [x.tgl, x.kat, x.ket, x.jumlah]));
        Kit.download("kelolakos-" + year + ".csv", "﻿" + rows.map((r) => r.map((c) => '"' + String(c == null ? "" : c).replace(/"/g, '""') + '"').join(",")).join("\n"), "text/csv;charset=utf-8");
        break;
      }
      case "backup": Kit.download("kelolakos-cadangan-" + today() + ".json", JSON.stringify(S, null, 1), "application/json"); break;
      case "reset": if (confirm("Hapus semua data kos di browser ini?")) { db.clear(); S = blank(); start(); } break;
    }
  }

  let navReady = false;
  function start() {
    if (!S.kos) return setup();
    $("#setup").classList.add("hidden"); $("#shell").classList.remove("hidden");
    if (!navReady) {
      navReady = true;
      $("#shell").addEventListener("click", onClick);
      $("#btn-add").onclick = () => penghuniModal();
      Kit.nav(Object.keys(TITLES), (v) => { current = v; render(); });
    } else render();
  }
  document.addEventListener("DOMContentLoaded", start);
})();
