/* PesanDulu: dasbor penjual.
   Data tersimpan di browser (localStorage "pesandulu_v2").
   Alur: toko → menu → batch PO (kuota, tanggal tutup/kirim, DP) → link pesanan → impor pesanan dari chat
   → catat pembayaran → daftar masak dan antar → data pelanggan. */
(function () {
  const C = window.CONFIG || {};
  const P = Object.assign({ gratis: { pesananPerBulan: 30, batchAktif: 1, menu: 8 }, pro: { nama: "Pro", harga: 29000 }, bisnis: { nama: "Bisnis", harga: 79000 } }, C.paket || {});
  const TRIAL = C.trialHari || 14;
  const db = Kit.store("pesandulu_v2");
  const { $, $$, esc, rp } = Kit;
  const I = Kit.icon;
  const SATUAN = ["porsi", "box", "pcs", "pack", "loyang", "toples", "cup", "kg", "liter"];
  const BANK = ["BCA", "BRI", "BNI", "Mandiri", "BSI", "SeaBank", "Bank Jago", "DANA", "OVO", "GoPay", "ShopeePay", "Lainnya"];
  const STATUS = { baru: "Baru", konfirmasi: "Dikonfirmasi", proses: "Dimasak", kirim: "Dikirim", selesai: "Selesai", batal: "Batal" };
  const METODE = ["Transfer bank", "QRIS", "E-wallet", "Tunai"];
  const today = () => Kit.isoDate();

  let S = db.get(null);
  const blank = () => ({ v: 2, toko: null, ongkir: [], menu: [], batch: [], pesanan: [], plan: { tier: "gratis", trialEnd: null, trialUsed: false }, cooked: {} });
  if (!S || S.v !== 2) S = blank();
  const save = () => db.set(S);

  /* ---------- Hitungan ---------- */
  const menuById = (id) => S.menu.find((m) => m.id === id);
  const batchById = (id) => S.batch.find((b) => b.id === id);
  const short = (o) => o.id.slice(-5).toUpperCase();
  function totals(o) {
    const sub = o.items.reduce((a, it) => a + it.qty * it.harga, 0);
    const total = sub + (Number(o.ongkir) || 0);
    const dibayar = Number(o.dibayar) || 0;
    const sisa = Math.max(0, total - dibayar);
    const pay = dibayar <= 0 ? "belum" : dibayar >= total ? "lunas" : "dp";
    return { sub, total, dibayar, sisa, pay, porsi: o.items.reduce((a, it) => a + it.qty, 0) };
  }
  const PAY = { belum: ["Belum bayar", "bad"], dp: ["Baru DP", "warn"], lunas: ["Lunas", "ok"] };
  function bStatus(b) { if (b.selesai) return "selesai"; return b.tutup < today() ? "tutup" : "buka"; }
  const B_LABEL = { buka: ["Buka", "ok"], tutup: ["Ditutup", "warn"], selesai: ["Selesai", "mute"] };
  function batchStats(bid) {
    const os = S.pesanan.filter((o) => o.batch === bid && o.status !== "batal");
    const per = {};
    let porsi = 0, omzet = 0, masuk = 0, modal = 0;
    os.forEach((o) => {
      const t = totals(o);
      porsi += t.porsi; omzet += t.total; masuk += Math.min(t.dibayar, t.total);
      o.items.forEach((it) => {
        per[it.menu] = per[it.menu] || { nama: it.nama, qty: 0, satuan: it.satuan || "porsi" };
        per[it.menu].qty += it.qty;
        const m = menuById(it.menu);
        if (m && m.modal) modal += it.qty * m.modal;
      });
    });
    return { os, per, porsi, omzet, masuk, piutang: omzet - masuk, modal, laba: S.menu.some((m) => m.modal) ? omzet - modal - os.reduce((a, o) => a + (Number(o.ongkir) || 0), 0) : null };
  }
  function ordersThisMonth() {
    const ym = today().slice(0, 7);
    return S.pesanan.filter((o) => o.at.slice(0, 7) === ym && o.status !== "batal").length;
  }
  function daysLeft(d) { return Math.round((new Date(d + "T00:00:00") - new Date(today() + "T00:00:00")) / 864e5); }
  const activeBatches = () => S.batch.filter((b) => bStatus(b) === "buka");

  /* ---------- Paket ---------- */
  function isPro() {
    const p = S.plan;
    if (p.tier === "pro" || p.tier === "bisnis") return true;
    return p.tier === "trial" && p.trialEnd >= today();
  }
  function planText() {
    const p = S.plan;
    if (p.tier === "trial" && p.trialEnd >= today()) return "Uji coba Pro, sisa " + (daysLeft(p.trialEnd) + 1) + " hari";
    if (p.tier === "pro") return "Paket Pro";
    if (p.tier === "bisnis") return "Paket Bisnis";
    return "Paket Gratis";
  }
  function upgrade(feature, why) {
    Kit.track("ViewUpgrade", { feature });
    Kit.modal(
      '<span class="badge">' + I("crown", "ico-sm") + " Pro</span><h3 style=\"margin-top:12px\">" + esc(why) + "</h3>" +
      '<p class="muted">Paket Pro membuka batch dan pesanan tanpa batas, kabar batch ke pelanggan, unduh rekap CSV, dan laba kotor per batch.</p>' +
      '<p style="font-family:var(--font-head);font-size:1.8rem;font-weight:800;margin:0">' + rp(P.pro.harga) + '<small class="muted" style="font-size:.9rem">/bulan</small></p>' +
      '<div class="modal-actions"><button class="btn btn-ghost" data-close>Nanti saja</button>' +
      (S.plan.trialUsed ? "" : '<button class="btn btn-soft" data-trial>' + I("gift") + " Coba gratis " + TRIAL + " hari</button>") +
      '<button class="btn btn-primary" data-buy>' + I("wallet") + " Bayar Pro</button></div>",
      (m, close) => {
        const t = m.querySelector("[data-trial]");
        if (t) t.addEventListener("click", () => { startTrial(); close(); });
        m.querySelector("[data-buy]").addEventListener("click", () => {
          close();
          location.href = "bayar.html?plan=pro";
        });
      }
    );
    return false;
  }
  function startTrial() {
    const d = new Date(); d.setDate(d.getDate() + TRIAL - 1);
    S.plan = { tier: "trial", trialEnd: Kit.isoDate(d), trialUsed: true };
    save();
    Kit.track("StartTrial", { plan: "Pro" });
    Kit.toast("Uji coba Pro aktif sampai " + Kit.date(S.plan.trialEnd));
    render();
  }
  function canAddOrders(n) {
    if (isPro()) return true;
    if (ordersThisMonth() + n > P.gratis.pesananPerBulan) return upgrade("limit-pesanan", "Batas " + P.gratis.pesananPerBulan + " pesanan per bulan di paket Gratis sudah tercapai");
    return true;
  }

  /* ---------- Pesan WhatsApp ---------- */
  function itemLines(o) { return o.items.map((it) => "- " + it.qty + " " + (it.satuan || "porsi") + " " + it.nama + " @" + rp(it.harga) + " = " + rp(it.qty * it.harga)).join("\n"); }
  function payLine() { const t = S.toko; return t.bank && t.norek ? "Pembayaran ke " + t.bank + " " + t.norek + " a.n. " + t.atasnama + "." : ""; }
  function notaText(o) {
    const t = totals(o), b = batchById(o.batch);
    return "Halo " + o.nama + ", terima kasih sudah pesan di " + S.toko.nama + ".\n\n" +
      "Pesanan #" + short(o) + (b ? " (" + b.nama + ", " + (o.metode === "ambil" ? "ambil" : "kirim") + " " + Kit.date(b.kirim) + ")" : "") + ":\n" + itemLines(o) +
      (o.ongkir ? "\nOngkir " + (o.area || "") + ": " + rp(o.ongkir) : "") +
      "\nTotal: " + rp(t.total) + "\nSudah dibayar: " + rp(t.dibayar) + "\nSisa: " + rp(t.sisa) +
      (t.sisa > 0 && payLine() ? "\n\n" + payLine() : "") + (t.pay === "lunas" ? "\n\nStatus: LUNAS. Terima kasih!" : "");
  }
  function tagihText(o) {
    const t = totals(o), b = batchById(o.batch);
    return "Halo " + o.nama + ", ini pengingat dari " + S.toko.nama + " untuk pesanan #" + short(o) + (b ? " (" + b.nama + ")" : "") + ".\n\n" +
      "Sisa pembayaran: " + rp(t.sisa) + (b ? "\nMohon diselesaikan sebelum " + Kit.date(b.kirim) + "." : "") + (payLine() ? "\n\n" + payLine() : "") + "\n\nKirim bukti transfer di chat ini ya. Terima kasih!";
  }
  function promoText(b) {
    const items = b.menu.map(menuById).filter((m) => m && m.aktif !== false);
    return "OPEN PO " + b.nama.toUpperCase() + "\n" + S.toko.nama + (S.toko.kota ? " · " + S.toko.kota : "") + "\n\n" +
      items.map((m) => "• " + m.nama + " " + rp(m.harga) + "/" + m.satuan).join("\n") +
      "\n\nTutup: " + Kit.date(b.tutup, { weekday: "long", day: "numeric", month: "long" }) +
      "\nKirim: " + Kit.date(b.kirim, { weekday: "long", day: "numeric", month: "long" }) +
      (b.kuota ? "\nKuota terbatas " + b.kuota + " porsi" : "") + (b.dp ? "\nDP " + b.dp + "%" : "") +
      "\n\nPesan lewat link ini:\n" + batchLink(b);
  }
  const waTo = (num, text) => window.open(Kit.waLink(text, num), "_blank", "noopener");

  function batchLink(b) {
    const t = S.toko;
    const payload = {
      v: 2,
      t: { i: t.id || "", n: t.nama, w: t.wa, k: t.kota || "", am: t.ambil ? (t.alamatAmbil || "-") : "" },
      b: { i: b.id, n: b.nama, tu: b.tutup, k: b.kirim, dp: b.dp || 0, q: b.kuota || 0 },
      m: b.menu.map(menuById).filter((m) => m && m.aktif !== false).map((m) => [m.id, m.nama, m.harga, m.satuan]),
      o: S.ongkir.map((x) => [x.area, x.biaya]),
      r: t.bank && t.norek ? [t.bank, t.norek, t.atasnama] : null
    };
    /* Dibuat dari path halaman ini, bukan nama file literal "app.html": sejumlah hosting statis
       (misalnya Cloudflare Pages) otomatis mengubah "app.html" menjadi "/app" di address bar,
       jadi mencari teks "app.html" di URL tidak selalu berhasil. */
    const dir = location.origin + location.pathname.replace(/[^/]*$/, "");
    return dir + "order.html#" + Kit.encode(payload);
  }

  /* ---------- Data contoh ---------- */
  function sample() {
    const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return Kit.isoDate(x); };
    S = blank();
    S.toko = { id: Kit.uid(), secret: Kit.uid() + Kit.uid(), nama: "Dapur Bu Rini", wa: "6281234567890", kota: "Semarang", ambil: true, alamatAmbil: "Jl. Banjarsari No. 12, Tembalang", bank: "BCA", norek: "1234567890", atasnama: "Rini Astuti" };
    S.ongkir = [{ id: Kit.uid(), area: "Tembalang", biaya: 5000 }, { id: Kit.uid(), area: "Banyumanik", biaya: 10000 }, { id: Kit.uid(), area: "Semarang Tengah", biaya: 15000 }];
    const m = [["Nasi bakar ayam", 22000, "porsi", 13000], ["Risol mayo", 4000, "pcs", 2200], ["Lemper ayam", 3500, "pcs", 1800], ["Es teh jumbo", 6000, "cup", 2000]];
    S.menu = m.map((x) => ({ id: Kit.uid(), nama: x[0], harga: x[1], satuan: x[2], modal: x[3], aktif: true }));
    const b = { id: Kit.uid(), nama: "PO Jumat Berkah", tutup: d(2), kirim: d(4), kuota: 220, dp: 50, menu: S.menu.map((x) => x.id) };
    S.batch = [b];
    const ppl = [["Salsa Nabila", "6281311112222", "Tembalang", [[0, 3], [1, 10]], 1], ["Dimas Pratama", "6285722223333", "Banyumanik", [[0, 5], [3, 5]], .5], ["Ayu Lestari", "6281933334444", "Tembalang", [[1, 25], [2, 20]], 0], ["Kantor Kelurahan", "6282144445555", "Semarang Tengah", [[0, 20], [3, 20]], .5], ["Rizky Hidayat", "6287855556666", "", [[2, 10]], 1]];
    S.pesanan = ppl.map((p, i) => {
      const items = p[3].map((q) => ({ menu: S.menu[q[0]].id, nama: S.menu[q[0]].nama, harga: S.menu[q[0]].harga, satuan: S.menu[q[0]].satuan, qty: q[1] }));
      const ong = S.ongkir.find((o) => o.area === p[2]);
      const o = { id: Kit.uid() + i, kode: "", batch: b.id, nama: p[0], wa: p[1], metode: p[2] ? "antar" : "ambil", area: p[2], ongkir: ong ? ong.biaya : 0, alamat: p[2] ? "Jl. Contoh No. " + (i + 3) + ", " + p[2] : "", items, dibayar: 0, metodeBayar: "Transfer bank", status: i < 2 ? "konfirmasi" : "baru", catatan: i === 2 ? "Risol dipisah per 5" : "", at: new Date().toISOString(), sumber: "contoh" };
      o.dibayar = Math.round(totals(o).total * p[4]);
      return o;
    });
    save();
  }

  /* ---------- Pengaturan awal ---------- */
  let setupStep = 1, setupMenu = [];
  function renderSetup() {
    const el = $("#setup");
    const steps = '<ol class="steps"><li class="' + (setupStep > 1 ? "done" : "on") + '">Toko</li><li class="' + (setupStep > 2 ? "done" : setupStep === 2 ? "on" : "") + '">Menu</li><li class="' + (setupStep === 3 ? "on" : "") + '">Batch PO</li></ol>';
    let body = "";
    if (setupStep === 1) {
      body = '<h1 style="font-size:2rem">Siapkan tokomu</h1><p class="muted">Tiga langkah singkat, lalu link pesanan siap dibagikan.</p>' +
        '<form id="sf" class="card">' +
        '<div class="field"><label for="s-nama">Nama toko</label><input id="s-nama" name="nama" required minlength="3" maxlength="40" placeholder="Contoh: Dapur Bu Rini" autocomplete="organization"></div>' +
        '<div class="field-row"><div class="field"><label for="s-wa">WhatsApp penerima pesanan</label><input id="s-wa" name="wa" data-type="phone" required placeholder="0812xxxxxxxx"><span class="hint">Pesanan pelanggan dikirim ke nomor ini.</span></div>' +
        '<div class="field"><label for="s-kota">Kota</label><input id="s-kota" name="kota" data-type="name" required minlength="3" maxlength="30" placeholder="Semarang"></div></div>' +
        '<div class="btn-row stack-m"><button class="btn btn-primary btn-lg" type="submit">Lanjut ' + I("arrowRight") + '</button><button class="btn btn-ghost btn-lg" type="button" id="s-sample">Coba dengan data contoh</button></div></form>';
    } else if (setupStep === 2) {
      body = '<h1 style="font-size:2rem">Menu yang dijual</h1><p class="muted">Tambahkan minimal satu menu. Modal per porsi boleh dikosongkan, gunanya untuk menghitung laba.</p>' +
        '<form id="sf" class="card">' + menuFields({}) + '<button class="btn btn-soft" type="submit">' + I("plus") + " Tambah ke daftar</button></form>" +
        '<div class="list" style="margin:16px 0">' + (setupMenu.length ? setupMenu.map((m, i) => '<div class="row-item"><div class="grow"><div class="title">' + esc(m.nama) + '</div><div class="small muted">' + rp(m.harga) + " / " + esc(m.satuan) + '</div></div><button class="btn btn-ghost btn-sm btn-icon" data-rm="' + i + '" aria-label="Hapus ' + esc(m.nama) + '">' + I("trash") + "</button></div>").join("") : '<div class="empty">Belum ada menu.</div>') + "</div>" +
        '<div class="btn-row stack-m"><button class="btn btn-primary btn-lg" id="s-next"' + (setupMenu.length ? "" : " disabled") + ">Lanjut " + I("arrowRight") + '</button><button class="btn btn-ghost btn-lg" id="s-back">Kembali</button></div>';
    } else {
      body = '<h1 style="font-size:2rem">Buka batch PO pertama</h1><p class="muted">Batch adalah satu putaran pre-order dengan tanggal tutup, tanggal kirim, dan kuota.</p>' +
        '<form id="sf" class="card">' + batchFields({ menu: S.menu.map((m) => m.id) }) + '<button class="btn btn-primary btn-lg" type="submit">Buat batch dan link pesanan</button></form>';
    }
    el.innerHTML = '<a class="logo" href="./" style="margin-bottom:24px"><span class="logo-mark">' + I("utensils") + "</span>PesanDulu</a>" + steps + body;
    const f = $("#sf");
    if (setupStep === 1) {
      if (S.toko) Kit.fill(f, S.toko);
      Kit.form(f, (d) => {
        const prev = S.toko || {};
        /* id ikut di link pesanan (publik), secret cuma dipakai dasbor sendiri buat ambil
           data lewat API -- lihat functions/api/orders.js */
        S.toko = Object.assign({ id: prev.id || Kit.uid(), secret: prev.secret || (Kit.uid() + Kit.uid()) }, prev, d);
        save(); setupStep = 2; renderSetup();
      });
      $("#s-sample").onclick = () => { sample(); Kit.track("UseSample"); boot(); };
    } else if (setupStep === 2) {
      Kit.form(f, (d) => { if (!modalOk(f, d)) return; setupMenu.push(Object.assign({ id: Kit.uid(), aktif: true }, d)); renderSetup(); $("#m-nama").focus(); });
      el.onclick = (e) => {
        const rm = e.target.closest("[data-rm]");
        if (rm) { setupMenu.splice(Number(rm.dataset.rm), 1); renderSetup(); }
        if (e.target.closest("#s-next")) { S.menu = setupMenu; save(); setupStep = 3; renderSetup(); }
        if (e.target.closest("#s-back")) { setupStep = 1; renderSetup(); }
      };
    } else {
      el.onclick = null;
      Kit.form(f, (d) => {
        d.dp = Number(d.dp);
        S.batch.push(Object.assign({ id: Kit.uid() }, d));
        save();
        Kit.track("CompleteRegistration", { method: "setup" });
        location.hash = "batch";
        boot();
      });
    }
  }

  /* ---------- Potongan form ---------- */
  function menuFields(m) {
    return '<div class="field"><label for="m-nama">Nama menu</label><input id="m-nama" name="nama" required minlength="3" maxlength="40" value="' + esc(m.nama || "") + '" placeholder="Contoh: Nasi bakar ayam"></div>' +
      '<div class="field-row three"><div class="field"><label for="m-harga">Harga jual</label><div class="input-group"><span class="addon">Rp</span><input id="m-harga" name="harga" data-type="money" required min="500" max="10000000" placeholder="22.000"></div></div>' +
      '<div class="field"><label for="m-satuan">Satuan</label><select id="m-satuan" name="satuan" required>' + SATUAN.map((s) => "<option" + (m.satuan === s ? " selected" : "") + ">" + s + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="m-modal">Modal per satuan</label><div class="input-group"><span class="addon">Rp</span><input id="m-modal" name="modal" data-type="money" min="0" max="10000000" data-label="Modal" placeholder="opsional"></div><span class="hint">Tidak boleh melebihi harga jual.</span></div></div>';
  }
  function batchFields(b) {
    const menus = S.menu.filter((m) => m.aktif !== false);
    return '<div class="field"><label for="b-nama">Nama batch</label><input id="b-nama" name="nama" required minlength="3" maxlength="40" placeholder="Contoh: PO Jumat Berkah"></div>' +
      '<div class="field-row"><div class="field"><label for="b-tutup">Tanggal tutup PO</label><input id="b-tutup" name="tutup" type="date" data-type="date" required data-min-date="' + (b.id ? "" : "today") + '"></div>' +
      '<div class="field"><label for="b-kirim">Tanggal kirim</label><input id="b-kirim" name="kirim" type="date" data-type="date" required data-gte="#b-tutup"></div></div>' +
      '<div class="field-row"><div class="field"><label for="b-kuota">Kuota total</label><div class="input-group"><input id="b-kuota" name="kuota" data-type="int" required min="1" max="5000" placeholder="200"><span class="addon">porsi</span></div><span class="hint">Jumlah semua item yang sanggup dibuat.</span></div>' +
      '<div class="field"><label for="b-dp">Uang muka (DP)</label><select id="b-dp" name="dp"><option value="0">Tanpa DP, bayar saat terima</option><option value="30">DP 30%</option><option value="50" selected>DP 50%</option><option value="100">Bayar penuh di depan</option></select></div></div>' +
      '<fieldset data-group-min="1" data-group-msg="Pilih minimal satu menu." style="border:0;padding:0;margin:0 0 16px"><legend class="label" style="font-weight:700;margin-bottom:8px">Menu di batch ini</legend><div class="choice-grid">' +
      menus.map((m) => '<label class="choice"><input type="checkbox" name="menu" value="' + m.id + '"' + ((b.menu || []).includes(m.id) ? " checked" : "") + "> " + esc(m.nama) + "</label>").join("") + "</div></fieldset>";
  }
  function modalOk(f, d) {
    if (d.modal != null && d.modal > d.harga) { Kit.showError($("#m-modal", f), "Modal tidak boleh lebih besar dari harga jual."); $("#m-modal", f).focus(); return false; }
    return true;
  }

  /* ---------- Modal: menu ---------- */
  function menuModal(m) {
    if (!m && !isPro() && S.menu.length >= P.gratis.menu) return upgrade("limit-menu", "Paket Gratis memuat " + P.gratis.menu + " menu");
    Kit.modal('<h3>' + (m ? "Ubah menu" : "Tambah menu") + '</h3><form id="mf">' + menuFields(m || {}) +
      '<label class="choice" style="margin-bottom:8px"><input type="checkbox" name="aktif" id="m-aktif"' + (!m || m.aktif !== false ? " checked" : "") + '> Tampilkan di link pesanan</label>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan</button></div></form>', (box, close) => {
      const f = $("#mf", box);
      if (m) Kit.fill(f, { nama: m.nama, harga: m.harga, satuan: m.satuan, modal: m.modal || null });
      Kit.form(f, (d) => {
        if (!modalOk(f, d)) return;
        if (m) Object.assign(m, d); else S.menu.push(Object.assign({ id: Kit.uid() }, d));
        save(); close(); Kit.toast("Menu disimpan"); render();
      });
    });
  }

  /* ---------- Modal: batch ---------- */
  function batchModal(b) {
    if (!S.menu.length) { Kit.toast("Tambahkan menu dulu"); location.hash = "menu"; return; }
    if (!b && !isPro() && activeBatches().length >= P.gratis.batchAktif) return upgrade("limit-batch", "Paket Gratis hanya untuk " + P.gratis.batchAktif + " batch aktif");
    Kit.modal("<h3>" + (b ? "Ubah batch" : "Buka batch baru") + '</h3><form id="bf">' + batchFields(b || { menu: S.menu.filter((m) => m.aktif !== false).map((m) => m.id) }) +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan</button></div></form>', (box, close) => {
      const f = $("#bf", box);
      if (b) Kit.fill(f, { nama: b.nama, tutup: b.tutup, kirim: b.kirim, kuota: b.kuota, dp: String(b.dp), menu: b.menu });
      Kit.form(f, (d) => {
        d.dp = Number(d.dp);
        if (b) {
          const used = batchStats(b.id).porsi;
          if (d.kuota < used) { Kit.showError($("#b-kuota", f), "Kuota tidak boleh di bawah porsi yang sudah dipesan (" + used + ")."); return; }
          Object.assign(b, d);
        } else S.batch.push(Object.assign({ id: Kit.uid() }, d));
        save(); close(); Kit.toast("Batch disimpan"); Kit.track("CreateBatch"); render();
      });
    });
  }

  /* ---------- Modal: pesanan manual ---------- */
  function orderModal(o) {
    const open = S.batch.filter((b) => !b.selesai);
    if (!open.length) { Kit.toast("Buka batch PO dulu"); location.hash = "batch"; return; }
    if (!o && !canAddOrders(1)) return;
    const areaOpts = S.ongkir.map((a) => '<option value="' + esc(a.area) + '">' + esc(a.area) + " (+" + rp(a.biaya) + ")</option>").join("");
    Kit.modal("<h3>" + (o ? "Ubah pesanan #" + short(o) : "Tambah pesanan") + '</h3><form id="of">' +
      '<div class="field"><label for="o-batch">Batch</label><select id="o-batch" name="batch" required>' + open.map((b) => '<option value="' + b.id + '">' + esc(b.nama) + " · kirim " + Kit.date(b.kirim) + "</option>").join("") + "</select></div>" +
      '<div class="field-row"><div class="field"><label for="o-nama">Nama pemesan</label><input id="o-nama" name="nama" data-type="name" required maxlength="50" autocomplete="name"></div>' +
      '<div class="field"><label for="o-wa">WhatsApp</label><input id="o-wa" name="wa" data-type="phone" required placeholder="0812xxxxxxxx"></div></div>' +
      '<fieldset id="o-items" style="border:0;padding:0;margin:0 0 16px"><legend class="label" style="font-weight:700;margin-bottom:8px">Item pesanan</legend><div class="list" id="o-list"></div></fieldset>' +
      '<div class="field"><span class="label">Pengambilan</span><div class="seg" role="radiogroup"><label class="choice" style="border:0;min-height:36px;padding:6px 12px"><input type="radio" name="metode" value="antar" checked> Diantar</label><label class="choice" style="border:0;min-height:36px;padding:6px 12px"><input type="radio" name="metode" value="ambil"> Ambil sendiri</label></div></div>' +
      '<div id="o-antar">' + (S.ongkir.length ? '<div class="field"><label for="o-area">Area antar</label><select id="o-area" name="area" required><option value="">Pilih area</option>' + areaOpts + "</select></div>" : "") +
      '<div class="field"><label for="o-alamat">Alamat lengkap</label><textarea id="o-alamat" name="alamat" required minlength="10" maxlength="200" placeholder="Nama jalan, nomor, patokan"></textarea></div></div>' +
      '<div class="field"><label for="o-cat">Catatan</label><input id="o-cat" name="catatan" maxlength="120" placeholder="Opsional, contoh: tanpa sambal"></div>' +
      '<div class="field-row"><div class="field"><label for="o-bayar">Sudah dibayar</label><div class="input-group"><span class="addon">Rp</span><input id="o-bayar" name="dibayar" data-type="money" min="0" placeholder="0"></div></div>' +
      '<div class="field"><label for="o-met">Cara bayar</label><select id="o-met" name="metodeBayar">' + METODE.map((x) => "<option>" + x + "</option>").join("") + "</select></div></div>" +
      '<div class="receipt" style="padding:16px 18px 24px;margin-top:4px"><div class="r-total"><span>TOTAL</span><span id="o-total">Rp0</span></div></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan pesanan</button></div></form>', (box, close) => {
      const f = $("#of", box);
      const qtyOf = {};
      if (o) o.items.forEach((it) => { qtyOf[it.menu] = it.qty; });
      const drawItems = () => {
        const b = batchById($("#o-batch", f).value);
        $("#o-list", f).innerHTML = b.menu.map(menuById).filter(Boolean).map((m) =>
          '<div class="row-item"><div class="grow"><div class="title">' + esc(m.nama) + '</div><div class="small muted">' + rp(m.harga) + " / " + esc(m.satuan) + '</div></div><div class="qty"><button type="button" data-q="-1" data-m="' + m.id + '" aria-label="Kurangi">−</button><input data-type="int" max="999" min="0" data-qty="' + m.id + '" value="' + (qtyOf[m.id] || 0) + '" aria-label="Jumlah ' + esc(m.nama) + '" data-label="Jumlah ' + esc(m.nama) + '"><button type="button" data-q="1" data-m="' + m.id + '" aria-label="Tambah">+</button></div></div>').join("");
        Kit.prepFields(f);
        calc();
      };
      const items = () => $$("[data-qty]", f).map((i) => ({ m: menuById(i.dataset.qty), qty: Number(i.value) || 0 })).filter((x) => x.qty > 0);
      const calc = () => {
        const sub = items().reduce((a, x) => a + x.qty * x.m.harga, 0);
        const ar = $("#o-area", f), antar = $("input[name=metode]:checked", f).value === "antar";
        const og = antar && ar && ar.value ? (S.ongkir.find((a) => a.area === ar.value) || {}).biaya || 0 : 0;
        $("#o-total", f).textContent = rp(sub + og);
        $("#o-bayar", f).max = sub + og;
        return { sub, og };
      };
      const toggleAntar = () => {
        const antar = $("input[name=metode]:checked", f).value === "antar";
        $("#o-antar", f).classList.toggle("hidden", !antar);
        calc();
      };
      f.addEventListener("click", (e) => {
        const b = e.target.closest("[data-q]");
        if (!b) return;
        const inp = $('[data-qty="' + b.dataset.m + '"]', f);
        inp.value = Math.min(999, Math.max(0, (Number(inp.value) || 0) + Number(b.dataset.q)));
        qtyOf[b.dataset.m] = Number(inp.value);
        calc();
      });
      f.addEventListener("input", (e) => { if (e.target.dataset.qty) qtyOf[e.target.dataset.qty] = Number(e.target.value) || 0; calc(); });
      f.addEventListener("change", (e) => { if (e.target.id === "o-batch") drawItems(); if (e.target.name === "metode") toggleAntar(); calc(); });
      if (o) {
        Kit.fill(f, { batch: o.batch, nama: o.nama, wa: "0" + String(o.wa).replace(/^62/, ""), metode: o.metode, area: o.area, alamat: o.alamat, catatan: o.catatan, dibayar: o.dibayar || null, metodeBayar: o.metodeBayar || "Transfer bank" });
      }
      drawItems(); toggleAntar();
      Kit.form(f, (d) => {
        const its = items();
        const box2 = $("#o-items", f);
        $$(".field-error", box2).forEach((x) => x.remove());
        if (!its.length) { box2.insertAdjacentHTML("beforeend", '<div class="field-error">' + I("alert") + "<span>Isi jumlah minimal satu item.</span></div>"); Kit.toast("Pesanan masih kosong"); return; }
        const { sub, og } = calc();
        if ((d.dibayar || 0) > sub + og) { Kit.showError($("#o-bayar", f), "Pembayaran melebihi total " + rp(sub + og) + "."); return; }
        const b = batchById(d.batch);
        const used = batchStats(b.id).porsi - (o && o.batch === b.id ? totals(o).porsi : 0);
        const add = its.reduce((a, x) => a + x.qty, 0);
        if (b.kuota && used + add > b.kuota && !confirm("Kuota batch tinggal " + Math.max(0, b.kuota - used) + " porsi. Tetap simpan pesanan ini?")) return;
        const rec = {
          batch: d.batch, nama: d.nama, wa: d.wa, metode: d.metode, area: d.metode === "antar" ? (d.area || "") : "", ongkir: og,
          alamat: d.metode === "antar" ? d.alamat : "", catatan: d.catatan, dibayar: d.dibayar || 0, metodeBayar: d.metodeBayar,
          items: its.map((x) => ({ menu: x.m.id, nama: x.m.nama, harga: x.m.harga, satuan: x.m.satuan, qty: x.qty }))
        };
        if (o) Object.assign(o, rec);
        else S.pesanan.unshift(Object.assign({ id: Kit.uid(), kode: "", status: "baru", at: new Date().toISOString(), sumber: "manual" }, rec));
        save(); close(); Kit.toast("Pesanan disimpan"); render();
      });
    });
  }

  /* ---------- Modal: pembayaran ---------- */
  function payModal(o) {
    const t = totals(o);
    const b = batchById(o.batch);
    const dpAmt = b && b.dp ? Math.ceil(t.total * b.dp / 100 / 500) * 500 : 0;
    Kit.modal('<h3>Catat pembayaran #' + short(o) + '</h3><p class="muted" style="margin:0 0 12px">' + esc(o.nama) + "</p>" +
      '<div class="receipt" style="padding:16px 18px 24px;margin-bottom:16px"><div class="r-row"><span>Total</span><span class="lead-dots"></span><span>' + rp(t.total) + '</span></div><div class="r-row"><span>Sudah dibayar</span><span class="lead-dots"></span><span>' + rp(t.dibayar) + '</span></div><hr><div class="r-total"><span>SISA</span><span>' + rp(t.sisa) + "</span></div></div>" +
      '<form id="pf"><div class="field"><label for="p-jml">Jumlah diterima</label><div class="input-group"><span class="addon">Rp</span><input id="p-jml" name="jml" data-type="money" required min="1" max="' + t.sisa + '"></div>' +
      '<div class="btn-row" style="margin-top:4px">' + (dpAmt && t.dibayar < dpAmt ? '<button type="button" class="btn btn-soft btn-sm" data-amt="' + (dpAmt - t.dibayar) + '">DP ' + b.dp + "% (" + rp(dpAmt - t.dibayar) + ")</button>" : "") + '<button type="button" class="btn btn-soft btn-sm" data-amt="' + t.sisa + '">Lunasi (' + rp(t.sisa) + ")</button></div></div>" +
      '<div class="field"><label for="p-met">Cara bayar</label><select id="p-met" name="met">' + METODE.map((x) => "<option" + (o.metodeBayar === x ? " selected" : "") + ">" + x + "</option>").join("") + "</select></div>" +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan</button></div></form>', (box, close) => {
      const f = $("#pf", box);
      box.addEventListener("click", (e) => { const a = e.target.closest("[data-amt]"); if (a) { Kit.setVal($("#p-jml", f), Number(a.dataset.amt)); Kit.showError($("#p-jml", f), ""); } });
      Kit.form(f, (d) => {
        o.dibayar = (Number(o.dibayar) || 0) + d.jml;
        o.metodeBayar = d.met;
        (o.log = o.log || []).push({ at: new Date().toISOString(), jml: d.jml, met: d.met });
        save(); close();
        Kit.toast(totals(o).pay === "lunas" ? "Pesanan lunas" : "Pembayaran dicatat");
        render();
      });
    });
    if (t.sisa <= 0) { Kit.toast("Pesanan ini sudah lunas"); }
  }

  /* ---------- Sinkron pesanan online (lewat functions/api/orders.js) ----------
     Alur: pelanggan isi order.html -> dikirim ke API (KV Cloudflare) + WhatsApp.
     Dasbor ambil pesanan baru dari API ini, cocok dipakai lintas-device (HP pelanggan
     beda dengan HP/laptop penjual). Kalau API belum terpasang (misal masih di-hosting
     di GitHub Pages, atau KV belum diikat), ini diam-diam gagal dan alur Impor dari chat
     manual tetap bisa dipakai sebagai cadangan. */
  async function syncOrders(showToast) {
    if (!S.toko || !S.toko.id || !S.toko.secret) return;
    let res;
    try {
      res = await fetch("api/orders?tokoId=" + encodeURIComponent(S.toko.id) + "&secret=" + encodeURIComponent(S.toko.secret));
    } catch (e) {
      if (showToast) Kit.toast("Sinkron gagal, cek koneksi internet");
      return;
    }
    if (!res.ok) {
      if (showToast) Kit.toast(res.status === 404 ? "Fitur sinkron online belum aktif di hosting ini" : "Sinkron gagal (" + res.status + ")");
      return;
    }
    let data;
    try { data = await res.json(); } catch (e) { return; }
    const existing = new Set(S.pesanan.map((o) => o.remoteId).filter(Boolean));
    let added = 0;
    (data.orders || []).forEach((r) => {
      if (existing.has(r.id)) return;
      const b = batchById(r.batch);
      if (!b) return;
      const items = (r.items || []).map(([menuId, qty]) => {
        const m = menuById(menuId);
        return m && qty > 0 ? { menu: m.id, nama: m.nama, harga: m.harga, satuan: m.satuan, qty: Math.min(999, Math.floor(qty)) } : null;
      }).filter(Boolean);
      if (!items.length) return;
      const ong = r.metode === "antar" ? (S.ongkir.find((a) => a.area === r.area) || {}).biaya || 0 : 0;
      S.pesanan.unshift({
        id: Kit.uid(), remoteId: r.id, kode: r.kode || "", batch: r.batch,
        nama: String(r.nama || "Tanpa nama").slice(0, 50), wa: Kit.normPhone(r.wa || ""),
        metode: r.metode === "ambil" ? "ambil" : "antar", area: r.area || "", ongkir: ong,
        alamat: String(r.alamat || "").slice(0, 200), catatan: String(r.catatan || "").slice(0, 120),
        items, dibayar: 0, metodeBayar: "Transfer bank", status: "baru",
        at: r.at || new Date().toISOString(), sumber: "online"
      });
      added++;
    });
    if (added) { save(); Kit.toast(added + " pesanan baru masuk otomatis"); render(); }
    else if (showToast) Kit.toast("Tidak ada pesanan baru");
  }

  /* ---------- Modal: impor dari chat ---------- */
  function importModal() {
    Kit.modal('<h3>Impor pesanan dari chat</h3><p class="muted">Salin pesan WhatsApp dari pelanggan yang berisi <b>Kode pesanan PD2.…</b>, lalu tempel di sini. Bisa beberapa pesan sekaligus.</p>' +
      '<form id="if"><div class="field"><label for="i-text">Isi chat</label><textarea id="i-text" required minlength="10" style="min-height:160px" data-counter="off" placeholder="Tempel chat pesanan di sini"></textarea></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Impor</button></div></form>', (box, close) => {
      const f = $("#if", box);
      Kit.form(f, () => {
        const txt = $("#i-text", f).value;
        const codes = [...new Set((txt.match(/PD2\.[A-Za-z0-9_-]+/g) || []))];
        if (!codes.length) { Kit.showError($("#i-text", f), "Kode pesanan tidak ditemukan. Pastikan teks memuat PD2.…"); return; }
        let added = 0, dup = 0, bad = 0;
        const fresh = codes.filter((c) => !S.pesanan.some((o) => o.kode === c));
        dup = codes.length - fresh.length;
        if (fresh.length && !canAddOrders(fresh.length)) return;
        fresh.forEach((code) => {
          const d = Kit.decode(code.slice(4));
          const b = d && batchById(d.b);
          if (!d || !b || !Array.isArray(d.it)) { bad++; return; }
          const items = d.it.map((x) => { const m = menuById(x[0]); return m && x[1] > 0 ? { menu: m.id, nama: m.nama, harga: m.harga, satuan: m.satuan, qty: Math.min(999, Math.floor(x[1])) } : null; }).filter(Boolean);
          if (!items.length) { bad++; return; }
          const ong = d.m === "antar" ? (S.ongkir.find((a) => a.area === d.ar) || {}).biaya || 0 : 0;
          S.pesanan.unshift({ id: Kit.uid(), kode: code, batch: b.id, nama: String(d.n || "Tanpa nama").slice(0, 50), wa: Kit.normPhone(d.w || ""), metode: d.m === "ambil" ? "ambil" : "antar", area: d.ar || "", ongkir: ong, alamat: String(d.a || "").slice(0, 200), catatan: String(d.c || "").slice(0, 120), items, dibayar: 0, metodeBayar: "Transfer bank", status: "baru", at: d.t ? new Date(d.t).toISOString() : new Date().toISOString(), sumber: "link" });
          added++;
        });
        save(); close();
        Kit.toast(added + " pesanan diimpor" + (dup ? ", " + dup + " sudah ada" : "") + (bad ? ", " + bad + " tidak cocok dengan batch/menu" : ""), 4200);
        if (added) Kit.track("ImportOrders", { n: added });
        location.hash = "pesanan"; render();
      });
    });
  }

  /* ---------- Tampilan ---------- */
  const view = () => $("#view");
  let current = "ringkasan";
  const TITLES = { ringkasan: "Ringkasan", pesanan: "Pesanan", batch: "Batch PO", produksi: "Produksi & antar", menu: "Menu", pelanggan: "Pelanggan", toko: "Toko & paket" };
  let fBatch = "", fPay = "semua", fQ = "";

  function render() {
    $("#title").textContent = TITLES[current];
    $("#store-name").textContent = S.toko ? S.toko.nama + " · " + planText() : "";
    const unpaid = S.pesanan.filter((o) => o.status !== "batal" && totals(o).sisa > 0 && batchById(o.batch) && bStatus(batchById(o.batch)) !== "selesai").length;
    const dot = $("#dot-pesanan"); dot.textContent = unpaid; dot.classList.toggle("hidden", !unpaid);
    renderPlanCard();
    ({ ringkasan: vRingkasan, pesanan: vPesanan, batch: vBatch, produksi: vProduksi, menu: vMenu, pelanggan: vPelanggan, toko: vToko })[current]();
    Kit.hydrateIcons(view());
  }
  function renderPlanCard() {
    const n = ordersThisMonth();
    $("#plan-card").innerHTML = '<div class="plan-card"><b>' + esc(planText()) + "</b>" +
      (isPro() ? '<span class="muted">Semua fitur terbuka.</span>' : '<span class="muted">' + n + " / " + P.gratis.pesananPerBulan + ' pesanan bulan ini</span><div class="bar" style="margin:8px 0"><span style="width:' + Math.min(100, n / P.gratis.pesananPerBulan * 100) + '%"></span></div><button class="btn btn-primary btn-sm btn-block" data-upgrade>' + I("crown", "ico-sm") + " Upgrade ke Pro</button>") + "</div>";
  }

  function vRingkasan() {
    if (!S.batch.length) {
      view().innerHTML = '<div class="empty">' + I("calendar") + '<h3>Belum ada batch PO</h3><p>Buka batch untuk mendapatkan link pesanan.</p><button class="btn btn-primary" data-act="new-batch">Buka batch PO</button></div>';
      view().onclick = onCommon; return;
    }
    const act = activeBatches().sort((a, b) => a.kirim.localeCompare(b.kirim))[0] || S.batch.slice().sort((a, b) => b.kirim.localeCompare(a.kirim))[0];
    const st = batchStats(act.id);
    const dl = daysLeft(act.tutup);
    const pct = act.kuota ? Math.min(100, st.porsi / act.kuota * 100) : 0;
    const top = Object.values(st.per).sort((a, b) => b.qty - a.qty);
    const maxQ = top[0] ? top[0].qty : 1;
    const tagih = st.os.filter((o) => totals(o).sisa > 0).sort((a, b) => totals(b).sisa - totals(a).sisa);
    const n = ordersThisMonth();
    view().innerHTML =
      '<div class="stack">' +
      '<section class="batch-hero"><div><span class="badge ' + B_LABEL[bStatus(act)][1] + '">' + B_LABEL[bStatus(act)][0] + '</span><h2 style="color:#fff;margin:10px 0 4px">' + esc(act.nama) + '</h2><p class="muted" style="margin:0">' +
      (bStatus(act) === "buka" ? (dl === 0 ? "Tutup hari ini" : "Tutup " + dl + " hari lagi") + " · " : "") + "Kirim " + Kit.date(act.kirim, { weekday: "long", day: "numeric", month: "long" }) + "</p>" +
      '<div class="btn-row" style="margin-top:14px"><button class="btn btn-primary btn-sm" data-act="copy-link" data-id="' + act.id + '">' + I("link", "ico-sm") + ' Salin link</button><button class="btn btn-sm" style="background:#44403c;color:#fff" data-act="promo" data-id="' + act.id + '">' + I("megaphone", "ico-sm") + " Teks promosi</button></div></div>" +
      '<div><div class="small muted">Kuota terpakai</div><div class="count">' + st.porsi + ' <span style="font-size:1rem;color:#d6d3d1">/ ' + (act.kuota || "∞") + '</span></div><div class="bar" style="margin-top:10px"><span style="width:' + pct + '%"></span></div>' +
      (pct >= 85 ? '<p class="small" style="color:#fdba74;margin:8px 0 0">Kuota hampir penuh.</p>' : "") + "</div></section>" +
      '<div class="kpis">' +
      kpi("receipt", "Pesanan", st.os.length, "di batch ini") + kpi("chart", "Omzet", rp(st.omzet), "termasuk ongkir") +
      kpi("wallet", "Sudah masuk", rp(st.masuk), st.omzet ? Math.round(st.masuk / st.omzet * 100) + "% dari omzet" : "") +
      kpi("alert", "Belum dibayar", rp(st.piutang), tagih.length + " pesanan") + "</div>" +
      (st.laba != null ? '<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><div class="small muted">Perkiraan laba kotor batch</div><div style="font-family:var(--font-head);font-size:1.6rem;font-weight:800">' + (isPro() ? rp(st.laba) : "Rp•••••") + "</div></div>" + (isPro() ? '<span class="small muted">Omzet menu dikurangi modal</span>' : '<button class="btn btn-soft btn-sm" data-upgrade>' + I("lock", "ico-sm") + " Lihat di Pro</button>") + "</div>" : "") +
      '<div class="split even">' +
      '<section class="card"><h3>Menu terlaris</h3>' + (top.length ? '<div class="stack" style="gap:12px">' + top.map((x) => '<div class="menu-bar"><span>' + esc(x.nama) + '</span><div class="bar"><span style="width:' + (x.qty / maxQ * 100) + '%"></span></div><b>' + x.qty + "</b></div>").join("") + "</div>" : '<p class="muted">Belum ada pesanan.</p>') + "</section>" +
      '<section class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0">Perlu ditagih</h3><button class="btn btn-ghost btn-sm" data-view="pesanan" data-pay="belum">Semua</button></div>' +
      (tagih.length ? '<div class="list" style="margin-top:12px">' + tagih.slice(0, 5).map((o) => '<div class="row-item"><div class="grow"><div class="title">' + esc(o.nama) + '</div><div class="small muted">Sisa <b class="pay-pill">' + rp(totals(o).sisa) + '</b></div></div><button class="btn btn-wa btn-sm" data-act="tagih" data-id="' + o.id + '">' + I("chat", "ico-sm") + " Tagih</button></div>").join("") + "</div>" : '<p class="muted" style="margin-top:12px">Semua pesanan sudah lunas.</p>') + "</section></div>" +
      (!isPro() ? '<div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="grow" style="flex:1;min-width:200px"><b>' + n + " dari " + P.gratis.pesananPerBulan + ' pesanan gratis bulan ini terpakai</b><div class="bar" style="margin-top:8px"><span style="width:' + Math.min(100, n / P.gratis.pesananPerBulan * 100) + '%"></span></div></div><button class="btn btn-primary" data-upgrade>Buka tanpa batas</button></div>' : "") +
      "</div>";
    view().onclick = onCommon;
  }
  function kpi(ic, label, val, sub) { return '<div class="kpi"><div class="k-label">' + I(ic, "ico-sm") + " " + label + '</div><div class="k-val">' + val + '</div><div class="k-sub">' + (sub || "") + "</div></div>"; }

  function orderCard(o) {
    const t = totals(o), b = batchById(o.batch);
    return '<article class="card order-card"><div class="oc-top"><div><div style="font-weight:800;font-size:1.05rem">' + esc(o.nama) + '</div><div class="small muted mono">#' + short(o) + " · " + (b ? esc(b.nama) : "-") + '</div></div><span class="badge ' + PAY[t.pay][1] + '">' + PAY[t.pay][0] + "</span></div>" +
      '<div class="oc-items">' + o.items.map((it) => it.qty + "× " + esc(it.nama)).join(", ") + "</div>" +
      '<div class="small">' + (o.metode === "ambil" ? I("store", "ico-sm") + " Ambil sendiri" : I("truck", "ico-sm") + " " + esc(o.area || "Diantar") + (o.alamat ? " · " + esc(o.alamat) : "")) + (o.catatan ? '<br><span class="muted">Catatan: ' + esc(o.catatan) + "</span>" : "") + "</div>" +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;border-top:1.5px dashed var(--line);padding-top:8px"><span class="small muted">Total <b class="pay-pill" style="color:var(--ink)">' + rp(t.total) + "</b></span>" + (t.sisa ? '<span class="small" style="color:var(--bad);font-weight:700">Sisa ' + rp(t.sisa) + "</span>" : "") + "</div>" +
      '<label class="small" style="display:flex;gap:8px;align-items:center"><span class="muted">Status</span><select data-status="' + o.id + '" style="min-height:38px;padding:4px 10px;width:auto">' + Object.keys(STATUS).map((k) => '<option value="' + k + '"' + (o.status === k ? " selected" : "") + ">" + STATUS[k] + "</option>").join("") + "</select></label>" +
      '<div class="oc-actions">' + (t.sisa ? '<button class="btn btn-primary btn-sm" data-act="pay" data-id="' + o.id + '">' + I("wallet", "ico-sm") + " Bayar</button>" : "") +
      '<button class="btn btn-soft btn-sm" data-act="nota" data-id="' + o.id + '">' + I("receipt", "ico-sm") + " Nota</button>" +
      (t.sisa ? '<button class="btn btn-ghost btn-sm" data-act="tagih" data-id="' + o.id + '">' + I("bell", "ico-sm") + " Tagih</button>" : "") +
      '<button class="btn btn-ghost btn-sm btn-icon" data-act="edit-order" data-id="' + o.id + '" aria-label="Ubah pesanan">' + I("edit", "ico-sm") + '</button><button class="btn btn-ghost btn-sm btn-icon" data-act="del-order" data-id="' + o.id + '" aria-label="Hapus pesanan">' + I("trash", "ico-sm") + "</button></div></article>";
  }
  function vPesanan() {
    const list = S.pesanan.filter((o) => (!fBatch || o.batch === fBatch) && (fPay === "semua" || totals(o).pay === fPay) && (!fQ || (o.nama + " " + o.wa + " " + short(o)).toLowerCase().includes(fQ.toLowerCase())));
    view().innerHTML = '<div class="view-head"><div><h2>Pesanan</h2><p>' + list.length + " dari " + S.pesanan.length + ' pesanan</p></div><div class="btn-row"><button class="btn btn-ghost btn-sm" data-act="csv">' + I("download", "ico-sm") + " CSV" + (isPro() ? "" : " (Pro)") + "</button></div></div>" +
      '<div class="card filters"><div class="field" style="margin:0"><label for="f-batch" class="sr-only">Batch</label><select id="f-batch"><option value="">Semua batch</option>' + S.batch.map((b) => '<option value="' + b.id + '"' + (fBatch === b.id ? " selected" : "") + ">" + esc(b.nama) + "</option>").join("") + '</select></div><div class="field" style="margin:0"><label for="f-q" class="sr-only">Cari</label><input id="f-q" type="search" placeholder="Cari nama, nomor, atau kode" value="' + esc(fQ) + '"></div>' +
      '<div class="seg" role="group" aria-label="Status bayar">' + [["semua", "Semua"], ["belum", "Belum"], ["dp", "DP"], ["lunas", "Lunas"]].map((x) => '<button data-fpay="' + x[0] + '" aria-pressed="' + (fPay === x[0]) + '">' + x[1] + "</button>").join("") + "</div></div>" +
      (list.length ? '<div class="orders">' + list.map(orderCard).join("") + "</div>" : '<div class="empty">' + I("receipt") + "<p>Belum ada pesanan yang cocok.</p><button class=\"btn btn-primary\" data-act=\"import\">Impor dari chat</button></div>");
    view().onclick = (e) => {
      const fp = e.target.closest("[data-fpay]");
      if (fp) { fPay = fp.dataset.fpay; vPesanan(); Kit.hydrateIcons(view()); return; }
      onCommon(e);
    };
    view().onchange = (e) => {
      if (e.target.id === "f-batch") { fBatch = e.target.value; vPesanan(); Kit.hydrateIcons(view()); }
      if (e.target.dataset.status) { const o = S.pesanan.find((x) => x.id === e.target.dataset.status); o.status = e.target.value; save(); Kit.toast("Status: " + STATUS[o.status]); }
    };
    let tm;
    $("#f-q").oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { fQ = e.target.value; const pos = e.target.selectionStart; vPesanan(); Kit.hydrateIcons(view()); const q = $("#f-q"); q.focus(); q.setSelectionRange(pos, pos); }, 250); };
  }

  function vBatch() {
    const list = S.batch.slice().sort((a, b) => b.kirim.localeCompare(a.kirim));
    view().innerHTML = '<div class="view-head"><div><h2>Batch PO</h2><p>Satu batch = satu putaran pre-order dengan link sendiri.</p></div><button class="btn btn-primary" data-act="new-batch">' + I("plus") + " Buka batch baru</button></div>" +
      (list.length ? '<div class="grid grid-2">' + list.map((b) => {
        const st = batchStats(b.id), s = bStatus(b);
        return '<article class="card stack" style="gap:12px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div><h3 style="margin:0">' + esc(b.nama) + '</h3><div class="small muted">Tutup ' + Kit.date(b.tutup) + " · Kirim " + Kit.date(b.kirim) + (b.dp ? " · DP " + b.dp + "%" : "") + '</div></div><span class="badge ' + B_LABEL[s][1] + '">' + B_LABEL[s][0] + "</span></div>" +
          '<div><div style="display:flex;justify-content:space-between" class="small"><span>' + st.porsi + " / " + (b.kuota || "∞") + " porsi</span><b>" + rp(st.omzet) + '</b></div><div class="bar" style="margin-top:6px"><span style="width:' + (b.kuota ? Math.min(100, st.porsi / b.kuota * 100) : 0) + '%"></span></div></div>' +
          '<div class="small muted">' + b.menu.map(menuById).filter(Boolean).map((m) => esc(m.nama)).join(" · ") + "</div>" +
          '<div class="btn-row">' + (s === "buka" ? '<button class="btn btn-primary btn-sm" data-act="copy-link" data-id="' + b.id + '">' + I("link", "ico-sm") + ' Salin link</button><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(batchLink(b)) + '">' + I("eye", "ico-sm") + ' Lihat form</a><button class="btn btn-soft btn-sm" data-act="promo" data-id="' + b.id + '">' + I("megaphone", "ico-sm") + " Promosi</button>" : "") +
          (s !== "selesai" ? '<button class="btn btn-ghost btn-sm" data-act="edit-batch" data-id="' + b.id + '">' + I("edit", "ico-sm") + " Ubah</button>" : "") +
          (s === "tutup" ? '<button class="btn btn-ghost btn-sm" data-act="done-batch" data-id="' + b.id + '">' + I("check", "ico-sm") + " Tandai selesai</button>" : "") +
          (!st.os.length ? '<button class="btn btn-ghost btn-sm btn-icon" data-act="del-batch" data-id="' + b.id + '" aria-label="Hapus batch">' + I("trash", "ico-sm") + "</button>" : "") + "</div></article>";
      }).join("") + "</div>" : '<div class="empty">' + I("calendar") + "<p>Belum ada batch.</p></div>");
    view().onclick = onCommon;
  }

  let pBatch = "";
  function vProduksi() {
    if (!S.batch.length) { view().innerHTML = '<div class="empty">' + I("clipboard") + "<p>Belum ada batch.</p></div>"; return; }
    const sorted = S.batch.slice().sort((a, b) => a.kirim.localeCompare(b.kirim));
    if (!pBatch || !batchById(pBatch)) pBatch = (sorted.find((b) => bStatus(b) !== "selesai" && b.kirim >= today()) || sorted[sorted.length - 1]).id;
    const b = batchById(pBatch), st = batchStats(b.id);
    const per = Object.entries(st.per).sort((a, c) => c[1].qty - a[1].qty);
    const notes = st.os.filter((o) => o.catatan);
    const areas = {};
    st.os.forEach((o) => { const k = o.metode === "ambil" ? "Ambil sendiri" : (o.area || "Diantar"); (areas[k] = areas[k] || []).push(o); });
    view().innerHTML = '<div class="view-head"><div><h2>Produksi & antar</h2><p>Kirim ' + Kit.date(b.kirim, { weekday: "long", day: "numeric", month: "long" }) + '</p></div><div class="btn-row no-print"><select id="p-batch" style="width:auto" aria-label="Pilih batch">' + sorted.map((x) => '<option value="' + x.id + '"' + (x.id === pBatch ? " selected" : "") + ">" + esc(x.nama) + "</option>").join("") + '</select><button class="btn btn-ghost" data-act="print">' + I("printer") + " Cetak</button></div></div>" +
      '<div class="split even"><section class="receipt"><div class="r-head">Daftar masak</div><div class="r-sub">' + esc(b.nama) + " · " + st.os.length + " pesanan</div><hr>" +
      (per.length ? per.map(([id, x]) => { const k = b.id + ":" + id, done = !!S.cooked[k]; return '<label class="prod-row' + (done ? " done" : "") + '"><input type="checkbox" data-cook="' + k + '"' + (done ? " checked" : "") + '><span class="grow">' + esc(x.nama) + '</span><span class="qty-big">' + x.qty + '</span><span class="small muted" style="min-width:44px">' + esc(x.satuan) + "</span></label>"; }).join("") : '<p class="muted">Belum ada pesanan.</p>') +
      (notes.length ? "<hr><b>Catatan khusus</b>" + notes.map((o) => '<div class="r-row small"><span>' + esc(o.nama) + '</span><span class="lead-dots"></span><span>' + esc(o.catatan) + "</span></div>").join("") : "") +
      '<div class="barcode"></div></section>' +
      '<section class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px"><h3 style="margin:0">Daftar antar</h3><button class="btn btn-soft btn-sm no-print" data-act="copy-route">' + I("copy", "ico-sm") + " Salin untuk kurir</button></div>" +
      (Object.keys(areas).length ? Object.entries(areas).map(([a, os]) => '<div class="area-block" style="margin-bottom:16px"><h4><span>' + esc(a) + '</span><span class="badge mute">' + os.length + "</span></h4>" + os.map((o) => { const t = totals(o); return '<div class="row-item" style="margin-bottom:8px"><div class="grow"><div class="title">' + esc(o.nama) + ' <span class="small muted mono">#' + short(o) + '</span></div><div class="small muted">' + esc(o.alamat || "-") + "</div><div class=\"small\">" + o.items.map((it) => it.qty + "× " + esc(it.nama)).join(", ") + "</div></div>" + (t.sisa ? '<span class="badge bad">COD ' + rp(t.sisa) + "</span>" : '<span class="badge ok">Lunas</span>') + "</div>"; }).join("") + "</div>").join("") : '<p class="muted">Belum ada pesanan.</p>') + "</section></div>";
    view().onclick = (e) => {
      const a = e.target.closest("[data-act]");
      if (a && a.dataset.act === "print") { window.print(); return; }
      if (a && a.dataset.act === "copy-route") {
        Kit.copy(Object.entries(areas).map(([ar, os]) => "== " + ar + " ==\n" + os.map((o) => "#" + short(o) + " " + o.nama + " (" + "0" + String(o.wa).replace(/^62/, "") + ")\n" + (o.alamat ? o.alamat + "\n" : "") + o.items.map((it) => it.qty + "x " + it.nama).join(", ") + (totals(o).sisa ? "\nTAGIH: " + rp(totals(o).sisa) : "\nLUNAS")).join("\n\n")).join("\n\n"));
        return;
      }
      onCommon(e);
    };
    view().onchange = (e) => {
      if (e.target.id === "p-batch") { pBatch = e.target.value; render(); }
      if (e.target.dataset.cook) { S.cooked[e.target.dataset.cook] = e.target.checked; save(); e.target.closest(".prod-row").classList.toggle("done", e.target.checked); }
    };
  }

  function vMenu() {
    view().innerHTML = '<div class="view-head"><div><h2>Menu</h2><p>' + S.menu.length + (isPro() ? "" : " dari " + P.gratis.menu) + ' menu</p></div><button class="btn btn-primary" data-act="new-menu">' + I("plus") + " Tambah menu</button></div>" +
      (S.menu.length ? '<div class="table-wrap"><table class="rtable"><thead><tr><th>Menu</th><th class="num">Harga</th><th class="num">Modal</th><th class="num">Margin</th><th>Status</th><th></th></tr></thead><tbody>' +
        S.menu.map((m) => '<tr><td class="td-main" data-label="Menu">' + esc(m.nama) + ' <span class="small muted">/ ' + esc(m.satuan) + '</span></td><td class="num" data-label="Harga">' + rp(m.harga) + '</td><td class="num" data-label="Modal">' + (m.modal ? rp(m.modal) : "-") + '</td><td class="num" data-label="Margin">' + (m.modal ? Math.round((m.harga - m.modal) / m.harga * 100) + "%" : "-") + '</td><td data-label="Status"><span class="badge ' + (m.aktif !== false ? "ok" : "mute") + '">' + (m.aktif !== false ? "Dijual" : "Disembunyikan") + '</span></td><td data-label="Aksi"><div class="btn-row" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" data-act="edit-menu" data-id="' + m.id + '">Ubah</button><button class="btn btn-ghost btn-sm btn-icon" data-act="del-menu" data-id="' + m.id + '" aria-label="Hapus menu">' + I("trash", "ico-sm") + "</button></div></td></tr>").join("") + "</tbody></table></div>"
        : '<div class="empty">' + I("utensils") + "<p>Belum ada menu.</p></div>");
    view().onclick = onCommon;
  }

  let cQ = "";
  function vPelanggan() {
    const map = {};
    S.pesanan.filter((o) => o.status !== "batal" && o.wa).forEach((o) => {
      const c = map[o.wa] = map[o.wa] || { wa: o.wa, nama: o.nama, n: 0, belanja: 0, last: "" };
      c.n++; c.belanja += totals(o).total; if (o.at > c.last) { c.last = o.at; c.nama = o.nama; }
    });
    const list = Object.values(map).filter((c) => !cQ || (c.nama + c.wa).toLowerCase().includes(cQ.toLowerCase())).sort((a, b) => b.belanja - a.belanja);
    const act = activeBatches()[0];
    view().innerHTML = '<div class="view-head"><div><h2>Pelanggan</h2><p>' + Object.keys(map).length + " pelanggan · " + Object.values(map).filter((c) => c.n >= 3).length + ' pelanggan setia (3+ pesanan)</p></div><input type="search" id="c-q" style="max-width:280px" placeholder="Cari pelanggan" value="' + esc(cQ) + '" aria-label="Cari pelanggan"></div>' +
      (act ? '<div class="card" style="margin-bottom:16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>Kabari pelanggan tentang ' + esc(act.nama) + '</b><div class="small muted">Kirim teks promosi ke tiap pelanggan lewat WhatsApp.</div></div>' + (isPro() ? "" : '<span class="badge">' + I("crown", "ico-sm") + " Pro</span>") + "</div>" : "") +
      (list.length ? '<div class="table-wrap"><table class="rtable"><thead><tr><th>Pelanggan</th><th class="num">Pesanan</th><th class="num">Total belanja</th><th>Terakhir</th><th></th></tr></thead><tbody>' +
        list.map((c) => '<tr><td class="td-main" data-label="Pelanggan">' + esc(c.nama) + (c.n >= 3 ? ' <span class="badge ok">Setia</span>' : "") + '<div class="small muted">0' + esc(String(c.wa).replace(/^62/, "")) + '</div></td><td class="num" data-label="Pesanan">' + c.n + '</td><td class="num" data-label="Belanja">' + rp(c.belanja) + '</td><td data-label="Terakhir">' + Kit.date(c.last.slice(0, 10)) + '</td><td data-label="Aksi">' + (act ? '<button class="btn btn-wa btn-sm" data-act="broadcast" data-wa="' + c.wa + '" data-name="' + esc(c.nama) + '">' + I("send", "ico-sm") + " Kabari</button>" : "") + "</td></tr>").join("") + "</tbody></table></div>"
        : '<div class="empty">' + I("users") + "<p>Pelanggan muncul otomatis dari pesanan.</p></div>");
    view().onclick = (e) => {
      const a = e.target.closest('[data-act="broadcast"]');
      if (a) {
        e.preventDefault(); e.stopPropagation();
        if (!isPro()) { upgrade("broadcast", "Kabari pelanggan setiap batch baru dengan paket Pro"); return; }
        waTo(a.dataset.wa, "Halo " + a.dataset.name + "!\n\n" + promoText(act));
        return;
      }
      onCommon(e);
    };
    let tm;
    $("#c-q").oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { cQ = e.target.value; vPelanggan(); Kit.hydrateIcons(view()); const q = $("#c-q"); q.focus(); q.setSelectionRange(cQ.length, cQ.length); }, 250); };
  }

  function vToko() {
    const t = S.toko;
    view().innerHTML = '<div class="view-head"><div><h2>Toko & paket</h2><p>Data ini tampil di form pesanan dan nota.</p></div></div>' +
      '<div class="split">' +
      '<div class="stack"><form id="tf" class="card"><h3>Profil toko</h3>' +
      '<div class="field"><label for="t-nama">Nama toko</label><input id="t-nama" name="nama" required minlength="3" maxlength="40"></div>' +
      '<div class="field-row"><div class="field"><label for="t-wa">WhatsApp penerima pesanan</label><input id="t-wa" name="wa" data-type="phone" required></div><div class="field"><label for="t-kota">Kota</label><input id="t-kota" name="kota" data-type="name" required minlength="3" maxlength="30"></div></div>' +
      '<label class="choice" style="margin-bottom:12px"><input type="checkbox" name="ambil" id="t-ambil"> Pelanggan boleh ambil sendiri</label>' +
      '<div class="field" id="t-ambil-wrap"><label for="t-alamatAmbil">Alamat pengambilan</label><input id="t-alamatAmbil" name="alamatAmbil" minlength="10" maxlength="120" required></div>' +
      '<h3 style="margin-top:8px">Rekening pembayaran</h3><div class="field-row three"><div class="field"><label for="t-bank">Bank / e-wallet</label><select id="t-bank" name="bank"><option value="">Belum diisi</option>' + BANK.map((b) => "<option>" + b + "</option>").join("") + '</select></div>' +
      '<div class="field"><label for="t-norek">Nomor rekening</label><input id="t-norek" name="norek" data-type="int" data-pattern="^\\d{6,20}$" data-pattern-msg="Nomor rekening 6–20 digit angka." maxlength="20"></div>' +
      '<div class="field"><label for="t-atasnama">Atas nama</label><input id="t-atasnama" name="atasnama" data-type="name" maxlength="50"></div></div>' +
      '<button class="btn btn-primary">Simpan profil</button></form>' +
      '<section class="card"><h3>Ongkir per area</h3><p class="muted small">Pelanggan memilih area di form, ongkir otomatis ditambahkan ke total.</p><div class="list" style="margin-bottom:14px">' +
      (S.ongkir.length ? S.ongkir.map((a) => '<div class="row-item"><div class="grow"><div class="title">' + esc(a.area) + '</div></div><b>' + rp(a.biaya) + '</b><button class="btn btn-ghost btn-sm btn-icon" data-act="del-area" data-id="' + a.id + '" aria-label="Hapus area ' + esc(a.area) + '">' + I("trash", "ico-sm") + "</button></div>").join("") : '<p class="muted">Belum ada area. Tanpa area, pelanggan hanya mengisi alamat.</p>') + "</div>" +
      '<form id="af" class="field-row" style="align-items:end"><div class="field"><label for="a-area">Nama area</label><input id="a-area" name="area" required minlength="3" maxlength="30" placeholder="Tembalang"></div><div class="field"><label for="a-biaya">Ongkir</label><div class="input-group"><span class="addon">Rp</span><input id="a-biaya" name="biaya" data-type="money" required min="0" max="200000" placeholder="5.000"></div></div><button class="btn btn-soft" style="margin-bottom:16px">' + I("plus") + " Tambah area</button></form></section></div>" +
      '<div class="stack"><section class="card"><h3>Paket kamu</h3><p style="font-family:var(--font-head);font-size:1.5rem;font-weight:800;margin:0">' + esc(planText()) + "</p>" +
      (isPro() ? '<p class="muted">Semua fitur Pro aktif.</p>' : '<p class="muted">Gratis: ' + P.gratis.batchAktif + " batch aktif, " + P.gratis.pesananPerBulan + " pesanan/bulan, " + P.gratis.menu + " menu.</p>") +
      '<div class="stack" style="gap:10px">' + (S.plan.trialUsed ? "" : '<button class="btn btn-soft btn-block" data-act="trial">' + I("gift") + " Coba Pro gratis " + TRIAL + " hari</button>") +
      '<button class="btn btn-primary btn-block" data-act="buy-pro">' + I("crown") + " Pro " + rp(P.pro.harga) + "/bulan</button>" +
      '<button class="btn btn-ghost btn-block" data-act="buy-bisnis">' + I("users") + " Bisnis " + rp(P.bisnis.harga) + "/bulan (dibantu tim)</button></div></section>" +
      '<section class="card"><h3>Data</h3><p class="muted small">Data tersimpan di browser ini. Unduh cadangan secara berkala.</p><div class="stack" style="gap:10px"><button class="btn btn-ghost btn-block" data-act="backup">' + I("download") + ' Unduh cadangan</button><label class="btn btn-ghost btn-block">' + I("upload") + ' Pulihkan cadangan<input type="file" accept="application/json" id="restore" class="sr-only"></label><button class="btn btn-danger btn-block" data-act="reset">' + I("trash") + " Hapus semua data</button></div></section></div></div>";
    const tf = $("#tf");
    Kit.fill(tf, { nama: t.nama, wa: "0" + String(t.wa).replace(/^62/, ""), kota: t.kota, ambil: !!t.ambil, alamatAmbil: t.alamatAmbil || "", bank: t.bank || "", norek: t.norek || "", atasnama: t.atasnama || "" });
    const syncAmbil = () => $("#t-ambil-wrap").classList.toggle("hidden", !$("#t-ambil").checked);
    $("#t-ambil").onchange = syncAmbil; syncAmbil();
    Kit.form(tf, (d) => {
      if (d.bank && (!d.norek || !d.atasnama)) {
        if (!d.norek) Kit.showError($("#t-norek"), "Isi nomor rekening untuk " + d.bank + ".");
        if (!d.atasnama) Kit.showError($("#t-atasnama"), "Isi nama pemilik rekening.");
        return;
      }
      if (!d.ambil) d.alamatAmbil = "";
      S.toko = Object.assign(S.toko, d, { norek: d.norek == null ? "" : String($("#t-norek").value) });
      save(); Kit.toast("Profil toko disimpan"); render();
    });
    Kit.form($("#af"), (d) => {
      if (S.ongkir.some((a) => a.area.toLowerCase() === d.area.toLowerCase())) { Kit.showError($("#a-area"), "Area ini sudah ada."); return; }
      S.ongkir.push({ id: Kit.uid(), area: d.area, biaya: d.biaya }); save(); render();
    });
    $("#restore").onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      const r = new FileReader();
      r.onload = () => { try { const d = JSON.parse(r.result); if (d.v !== 2 || !d.toko) throw 0; S = d; save(); Kit.toast("Data dipulihkan"); render(); } catch (err) { Kit.toast("File cadangan tidak valid"); } };
      r.readAsText(file);
    };
    view().onclick = onCommon;
  }

  /* ---------- Aksi bersama ---------- */
  function onCommon(e) {
    if (e.target.closest("[data-upgrade]")) { upgrade("cta", "Jualan lebih leluasa dengan paket Pro"); return; }
    const pv = e.target.closest("[data-view][data-pay]");
    if (pv) { fPay = pv.dataset.pay; }
    const a = e.target.closest("[data-act]");
    if (!a) return;
    const id = a.dataset.id;
    const o = id && S.pesanan.find((x) => x.id === id);
    const b = id && batchById(id);
    switch (a.dataset.act) {
      case "new-batch": batchModal(); break;
      case "edit-batch": batchModal(b); break;
      case "done-batch": b.selesai = true; save(); render(); break;
      case "del-batch": if (confirm("Hapus batch " + b.nama + "?")) { S.batch = S.batch.filter((x) => x !== b); save(); render(); } break;
      case "copy-link": Kit.copy(batchLink(b)); Kit.track("CopyOrderLink"); break;
      case "promo": Kit.modal('<h3>Teks promosi</h3><p class="muted">Tempel di status WhatsApp, grup, atau Instagram.</p><textarea id="pr" style="min-height:240px" data-counter="off">' + esc(promoText(b)) + '</textarea><div class="modal-actions"><button class="btn btn-ghost" data-close>Tutup</button><button class="btn btn-primary" id="pr-copy">' + I("copy") + " Salin</button></div>", (m) => { $("#pr-copy", m).onclick = () => Kit.copy($("#pr", m).value); }); break;
      case "new-menu": menuModal(); break;
      case "edit-menu": menuModal(S.menu.find((x) => x.id === id)); break;
      case "del-menu": {
        const used = S.batch.some((x) => x.menu.includes(id) && bStatus(x) !== "selesai");
        if (used) { Kit.toast("Menu dipakai di batch aktif. Sembunyikan saja lewat Ubah."); break; }
        if (confirm("Hapus menu ini?")) { S.menu = S.menu.filter((x) => x.id !== id); save(); render(); }
        break;
      }
      case "pay": payModal(o); break;
      case "nota": waTo(o.wa, notaText(o)); break;
      case "tagih": waTo(o.wa, tagihText(o)); Kit.track("SendReminder"); break;
      case "edit-order": orderModal(o); break;
      case "del-order": if (confirm("Hapus pesanan " + o.nama + "?")) { S.pesanan = S.pesanan.filter((x) => x !== o); save(); render(); } break;
      case "import": importModal(); break;
      case "csv": {
        if (!isPro()) { upgrade("csv", "Unduh rekap CSV tersedia di paket Pro"); break; }
        const rows = [["Kode", "Batch", "Nama", "WhatsApp", "Item", "Metode", "Area", "Alamat", "Subtotal", "Ongkir", "Total", "Dibayar", "Sisa", "Status bayar", "Status", "Tanggal"]];
        S.pesanan.filter((x) => !fBatch || x.batch === fBatch).forEach((x) => { const t = totals(x); rows.push([short(x), (batchById(x.batch) || {}).nama || "", x.nama, x.wa, x.items.map((it) => it.qty + "x " + it.nama).join("; "), x.metode, x.area, x.alamat, t.sub, x.ongkir || 0, t.total, t.dibayar, t.sisa, PAY[t.pay][0], STATUS[x.status], x.at.slice(0, 10)]); });
        Kit.download("pesandulu-rekap.csv", rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n"), "text/csv;charset=utf-8");
        break;
      }
      case "del-area": S.ongkir = S.ongkir.filter((x) => x.id !== id); save(); render(); break;
      case "trial": startTrial(); break;
      case "buy-pro": location.href = "bayar.html?plan=pro"; break;
      case "buy-bisnis": location.href = "bayar.html?plan=bisnis"; break;
      case "backup": Kit.download("pesandulu-cadangan-" + today() + ".json", JSON.stringify(S, null, 1), "application/json"); break;
      case "reset": if (confirm("Hapus semua data toko, menu, batch, dan pesanan di browser ini?")) { db.clear(); S = blank(); setupStep = 1; setupMenu = []; boot(); } break;
    }
  }

  function boot() {
    if (!S.toko || !S.menu.length || !S.batch.length) {
      $("#shell").classList.add("hidden");
      $("#setup").classList.remove("hidden");
      setupStep = !S.toko ? 1 : !S.menu.length ? 2 : 3;
      setupMenu = S.menu.slice();
      renderSetup();
      return;
    }
    $("#setup").classList.add("hidden");
    $("#shell").classList.remove("hidden");
    if (!boot.navReady) {
      boot.navReady = true;
      Kit.nav(Object.keys(TITLES), (v) => { current = v; render(); });
      $("#btn-import").onclick = importModal;
      $("#btn-add").onclick = () => orderModal();
      $("#btn-sync").onclick = () => syncOrders(true);
      $("#plan-card").onclick = (e) => { if (e.target.closest("[data-upgrade]")) upgrade("sidebar", "Jualan lebih leluasa dengan paket Pro"); };
      syncOrders(false); // coba ambil pesanan online begitu dasbor dibuka, diam-diam kalau gagal
    } else render();
  }
  document.addEventListener("DOMContentLoaded", boot);
})();
