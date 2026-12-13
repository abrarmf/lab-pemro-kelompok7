/* Tampilin: rencana digital UMKM yang dipandu.
   Alur: profil usaha → 11 pertanyaan sudah/belum → skor → satu "langkah berikutnya" yang jelas,
   lengkap dengan panduan dan teks siap tempel. Data di localStorage "tampilin_v2". */
(function () {
  const C = window.CONFIG || {};
  const L = Object.assign({ setup: { nama: "Setup Google Maps", harga: 99000, satuan: "sekali" }, tampil: { nama: "Paket Tampil", harga: 249000, satuan: "bulan" }, laris: { nama: "Paket Laris", harga: 499000, satuan: "bulan" } }, C.layanan || {});
  const { $, $$, esc, rp } = Kit;
  const I = Kit.icon;
  const db = Kit.store("tampilin_v2");
  let S = db.get(null) || { usaha: null, done: {}, quizDone: false, posted: {}, metrik: [], warna: "#db2777", reviewLink: "" };
  const save = () => db.set(S);

  const KAT = {
    kuliner: { label: "Kuliner", frasa: "tempat makan", tag: "kuliner", kata: "rasa", gmaps: "Restoran / Warung makan" },
    minuman: { label: "Minuman & kopi", frasa: "kedai minuman", tag: "kopi", kata: "racikan", gmaps: "Kedai kopi / Kedai minuman" },
    kue: { label: "Kue & camilan", frasa: "usaha kue dan camilan", tag: "kue", kata: "resep", gmaps: "Toko kue" },
    fashion: { label: "Fashion", frasa: "toko fashion", tag: "fashion", kata: "gaya", gmaps: "Toko pakaian" },
    kecantikan: { label: "Kecantikan", frasa: "usaha kecantikan", tag: "beauty", kata: "perawatan", gmaps: "Salon kecantikan" },
    jasa: { label: "Jasa", frasa: "penyedia jasa", tag: "jasa", kata: "layanan", gmaps: "sesuai jenis jasa" },
    kerajinan: { label: "Kerajinan", frasa: "usaha kerajinan tangan", tag: "handmade", kata: "karya", gmaps: "Toko kerajinan" },
    toko: { label: "Toko kelontong", frasa: "toko kebutuhan sehari-hari", tag: "toko", kata: "harga", gmaps: "Toko kelontong" }
  };
  const HARI = ["Setiap hari", "Senin–Jumat", "Senin–Sabtu", "Selasa–Minggu"];

  const lowerFirst = (s) => String(s || "").charAt(0).toLowerCase() + String(s || "").slice(1);
  const joinId = (a) => (a.length < 2 ? a.join("") : a.length === 2 ? a.join(" dan ") : a.slice(0, -1).join(", ") + ", dan " + a[a.length - 1]);
  const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const produk = (u) => String(u.produk || "").split(",").map((x) => x.trim()).filter(Boolean);
  const lokasi = (u) => [u.kecamatan, u.kota].filter(Boolean).join(", ");
  const jam = (u) => u.hari ? u.hari + " " + u.buka.replace(":", ".") + "–" + u.tutup.replace(":", ".") : "";
  const waLocal = (u) => "0" + String(u.wa || "").replace(/^62/, "");
  const mapsUrl = (u) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([u.nama, u.alamat, u.kota].filter(Boolean).join(" "));

  /* ---------- Teks siap pakai ---------- */
  function texts(u) {
    const k = KAT[u.kategori], p = produk(u), lok = lokasi(u), j = jam(u);
    const gbp = (u.nama + " adalah " + k.frasa + (lok ? " di " + lok : "") + ". " + (u.keunggulan ? u.keunggulan.replace(/\.$/, "") + ". " : "") +
      (p.length ? "Kami menyediakan " + lowerFirst(joinId(p)) + (u.harga ? " dengan harga mulai " + rp(u.harga) : "") + ". " : "") +
      (j ? "Buka " + lowerFirst(j) + ". " : "") + "Pesan atau tanya lewat WhatsApp " + waLocal(u) + ".").slice(0, 750);
    const bios = [
      (p[0] || k.label) + " di " + (u.kecamatan || u.kota) + "\n" + (u.keunggulan || "Dibuat dengan sepenuh hati") + "\n" + (j ? j + "\n" : "") + "Pesan via WhatsApp di link bawah",
      u.nama + " · " + u.kota + "\n" + (p.slice(0, 3).join(" · ") || k.label) + "\n" + (u.harga ? "Mulai " + rp(u.harga) + "\n" : "") + "Lokasi & pesan: link di bawah",
      (u.keunggulan || k.label + " pilihan warga " + u.kota) + "\n" + (lok || u.kota) + "\nChat untuk pesan dan info stok"
    ].map((b) => b.slice(0, 150));
    const sapa = "Halo, terima kasih sudah menghubungi " + u.nama + "!\nSilakan tulis pesanan atau pertanyaanmu, kami balas secepatnya." + (j ? "\nJam buka: " + j + "." : "");
    const tutup = "Terima kasih sudah menghubungi " + u.nama + ". Saat ini kami sedang tutup" + (j ? " (jam buka: " + j + ")" : "") + ". Pesanmu akan kami balas begitu buka.";
    const mintaUlasan = "Halo Kak, terima kasih sudah belanja di " + u.nama + "! Kalau berkenan, boleh bantu beri ulasan singkat di Google? Ulasan Kakak sangat membantu usaha kecil seperti kami.\n" + (S.reviewLink || "[tempel tautan ulasan Google di sini]") + "\nTerima kasih banyak!";
    const info = "Nama: " + u.nama + "\nKategori Google: " + k.gmaps + "\nAlamat: " + (u.alamat || "-") + (lok ? ", " + lok : "") + "\nJam buka: " + (j || "-") + "\nTelepon/WhatsApp: " + waLocal(u);
    return { gbp, bios, sapa, tutup, mintaUlasan, info };
  }

  /* ---------- Daftar langkah, urut dari dampak terbesar ---------- */
  const TASKS = [
    { k: "maps", ch: "Google Maps", w: 15, t: "Daftarkan usaha di Google Maps", q: "Apakah usahamu sudah muncul di Google Maps?", why: "Sebagian besar pembeli mencari \"" + "dekat saya" + "\" di Google. Tanpa profil, usahamu tidak ikut muncul.",
      steps: ["Buka business.google.com dan masuk dengan akun Gmail usaha.", "Tulis nama usaha dan pilih kategori yang paling sesuai.", "Tandai lokasi di peta, atau pilih \"area layanan\" kalau usaha rumahan.", "Isi nomor WhatsApp, lalu selesaikan verifikasi (telepon, SMS, atau video)."],
      text: (u, t) => [{ label: "Deskripsi bisnis (tempel di Google)", text: t.gbp, note: t.gbp.length + "/750 karakter" }], svc: "setup" },
    { k: "info", ch: "Google Maps", w: 10, t: "Lengkapi jam buka, alamat, dan nomor", q: "Jam buka, alamat, dan nomor WA di profil Google sudah lengkap?", why: "Pembeli sering batal datang kalau jam buka tidak jelas atau nomor tidak bisa dihubungi.",
      steps: ["Buka profil di aplikasi Google Maps, ketuk Edit profil.", "Salin data di samping ke kolom yang sesuai.", "Tambahkan jam khusus saat libur atau Ramadan."],
      text: (u, t) => [{ label: "Data profil", text: t.info }], svc: "setup" },
    { k: "foto", ch: "Google Maps", w: 10, t: "Unggah minimal 10 foto", q: "Sudah ada minimal 10 foto produk atau tempat di Google Maps?", why: "Profil dengan banyak foto terlihat lebih meyakinkan dan lebih sering diklik.",
      steps: ["Foto di siang hari dekat jendela, tanpa flash.", "Ambil 4 foto produk unggulan, 2 foto tampak depan, 2 foto suasana, 2 foto tim atau proses.", "Unggah lewat Edit profil > Foto."], svc: "setup" },
    { k: "ulasan", ch: "Google Maps", w: 10, t: "Kumpulkan 10 ulasan pertama", q: "Sudah punya minimal 10 ulasan di Google?", why: "Ulasan adalah alasan utama orang memilih satu usaha dibanding yang lain.",
      steps: ["Di profil Google, ketuk Minta ulasan lalu salin tautannya.", "Tempel tautan itu di menu Ulasan Tampilin agar ikut masuk ke pesan.", "Kirim pesan di samping ke 15 pelanggan tetap."],
      text: (u, t) => [{ label: "Pesan minta ulasan", text: t.mintaUlasan }], tool: "ulasan", svc: "tampil" },
    { k: "sosmed", ch: "Media sosial", w: 10, t: "Buat akun Instagram atau TikTok khusus usaha", q: "Sudah punya akun Instagram atau TikTok khusus usaha (bukan akun pribadi)?", why: "Akun terpisah terlihat lebih profesional dan bisa diubah menjadi akun bisnis dengan statistik.",
      steps: ["Buat akun baru dengan nama usaha, contoh @" + "namausaha.kota" + ".", "Ubah ke Akun profesional > Bisnis.", "Pasang foto profil logo atau produk unggulan."], svc: "tampil" },
    { k: "bio", ch: "Media sosial", w: 5, t: "Pasang bio yang menjual", q: "Bio media sosialmu sudah berisi lokasi, jam buka, dan cara pesan?", why: "Bio adalah hal pertama yang dibaca calon pembeli. Bio yang jelas mengurangi pertanyaan berulang.",
      steps: ["Pilih salah satu bio di samping.", "Tempel di Edit profil > Bio.", "Pasang tautan halaman link usaha di kolom Tautan."],
      text: (u, t) => t.bios.map((b, i) => ({ label: "Bio pilihan " + (i + 1), text: b, note: b.length + "/150 karakter" })) },
    { k: "posting", ch: "Media sosial", w: 10, t: "Posting 2 kali seminggu", q: "Sudah rutin posting minimal 2 kali seminggu?", why: "Akun yang aktif lebih dipercaya dan lebih sering muncul di beranda calon pembeli.",
      steps: ["Buka menu Konten untuk kalender 30 hari.", "Pilih 2 hari tetap setiap minggu, misalnya Senin dan Jumat.", "Tandai konten yang sudah diposting supaya terpantau."], tool: "konten", svc: "tampil" },
    { k: "waBiz", ch: "WhatsApp", w: 10, t: "Pakai WhatsApp Business dan katalog", q: "Sudah memakai WhatsApp Business dengan katalog produk?", why: "Katalog membuat pembeli tidak perlu bertanya harga satu per satu, dan pesan otomatis menjaga pembeli tetap terlayani.",
      steps: ["Pasang aplikasi WhatsApp Business dengan nomor usaha.", "Isi Alat bisnis > Katalog dengan foto dan harga.", "Atur Pesan sambutan dan Pesan di luar jam kerja dengan teks di samping."],
      text: (u, t) => [{ label: "Pesan sambutan", text: t.sapa }, { label: "Pesan di luar jam kerja", text: t.tutup }] },
    { k: "linkbio", ch: "WhatsApp", w: 5, t: "Buat halaman link usaha", q: "Sudah punya satu halaman link yang berisi semua kontak usaha?", why: "Satu tautan untuk bio dan profil Google: tombol WhatsApp, lokasi, Instagram, dan daftar produk.",
      steps: ["Buka menu Halaman link.", "Pilih warna, lalu unduh halamannya.", "Unggah ke hosting gratis atau minta dipasang tim."], tool: "link" },
    { k: "balas", ch: "Google Maps", w: 5, t: "Balas semua ulasan", q: "Kamu rutin membalas ulasan pelanggan di Google?", why: "Balasan menunjukkan usaha yang aktif dan peduli, termasuk saat ada keluhan.",
      steps: ["Buka menu Ulasan, pilih jumlah bintang.", "Salin balasan yang disiapkan, sesuaikan sedikit.", "Balas ulasan baru paling lambat 2 hari."], tool: "ulasan", svc: "tampil" },
    { k: "market", ch: "Penjualan", w: 10, t: "Buka toko di marketplace atau aplikasi pesan antar", q: "Usahamu sudah ada di marketplace atau GoFood/GrabFood/ShopeeFood?", why: "Menjangkau pembeli yang belum mengenal usahamu dan sudah terbiasa belanja di aplikasi.",
      steps: ["Kuliner: daftar GoFood, GrabFood, atau ShopeeFood. Produk lain: Shopee atau Tokopedia.", "Siapkan KTP, foto produk, dan rekening.", "Pakai deskripsi Google sebagai deskripsi toko."], svc: "laris" }
  ];
  const score = () => TASKS.reduce((a, t) => a + (S.done[t.k] ? t.w : 0), 0);
  const level = (s) => s >= 80 ? ["Sudah tampil dengan baik", "ok"] : s >= 50 ? ["Mulai terlihat", "warn"] : ["Belum mudah ditemukan", "bad"];
  const nextTask = () => TASKS.find((t) => !S.done[t.k]);

  function orderSvc(key, ctx) {
    /* Pemesanan dibayar lewat halaman QRIS (bayar.html). Konteks langkah dan skor ikut jadi catatan untuk tim. */
    const catatan = (ctx ? "Untuk langkah \"" + ctx + "\". " : "") + "Kota " + S.usaha.kota + ", skor digital " + score() + "/100.";
    Kit.track("ClickCTA", { cta: "bayar-" + key, plan: L[key].nama });
    location.href = "bayar.html?plan=" + encodeURIComponent(key) + "&catatan=" + encodeURIComponent(catatan.slice(0, 200));
  }

  /* ---------- Onboarding: profil lalu kuis ---------- */
  function profilForm(id) {
    return '<form id="' + id + '" class="card">' +
      '<div class="field-row"><div class="field"><label for="u-nama">Nama usaha</label><input id="u-nama" name="nama" required minlength="3" maxlength="40" placeholder="Bakso Pak Darmo"></div>' +
      '<div class="field"><label for="u-kategori">Jenis usaha</label><select id="u-kategori" name="kategori" required><option value="">Pilih jenis usaha</option>' + Object.keys(KAT).map((k) => '<option value="' + k + '">' + KAT[k].label + "</option>").join("") + "</select></div></div>" +
      '<div class="field-row"><div class="field"><label for="u-kota">Kota/kabupaten</label><input id="u-kota" name="kota" data-type="name" required minlength="3" maxlength="30" placeholder="Semarang"></div>' +
      '<div class="field"><label for="u-kecamatan">Kecamatan atau daerah</label><input id="u-kecamatan" name="kecamatan" data-type="name" maxlength="30" placeholder="Tembalang"></div></div>' +
      '<div class="field"><label for="u-alamat">Alamat usaha</label><input id="u-alamat" name="alamat" required minlength="10" maxlength="120" placeholder="Jl. Banjarsari No. 12"><span class="hint">Usaha rumahan tetap isi alamat; di Google bisa disembunyikan.</span></div>' +
      '<div class="field"><label for="u-produk">Produk unggulan</label><input id="u-produk" name="produk" required maxlength="160" placeholder="Bakso urat, mie ayam, es teh jumbo"><span class="hint">1–5 produk, pisahkan dengan koma.</span></div>' +
      '<div class="field"><label for="u-keunggulan">Keunggulan dalam satu kalimat</label><input id="u-keunggulan" name="keunggulan" required minlength="10" maxlength="100" placeholder="Kuah kaldu sapi asli tanpa pengawet"></div>' +
      '<div class="field-row three"><div class="field"><label for="u-hari">Hari buka</label><select id="u-hari" name="hari" required>' + HARI.map((h) => "<option>" + h + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="u-buka">Jam buka</label><input id="u-buka" name="buka" type="time" required value="09:00"></div>' +
      '<div class="field"><label for="u-tutup">Jam tutup</label><input id="u-tutup" name="tutup" type="time" required value="21:00"></div></div>' +
      '<div class="field-row three"><div class="field"><label for="u-harga">Harga mulai</label><div class="input-group"><span class="addon">Rp</span><input id="u-harga" name="harga" data-type="money" required min="500" max="10000000" placeholder="15.000"></div></div>' +
      '<div class="field"><label for="u-wa">WhatsApp usaha</label><input id="u-wa" name="wa" data-type="phone" required placeholder="0812xxxxxxxx"></div>' +
      '<div class="field"><label for="u-ig">Instagram</label><div class="input-group"><span class="addon">@</span><input id="u-ig" name="ig" data-type="ig" maxlength="31" placeholder="opsional"></div></div></div>' +
      '<button class="btn btn-primary btn-lg" type="submit">Simpan</button></form>';
  }
  function extraCheck(f, d) {
    const p = String(d.produk).split(",").map((x) => x.trim()).filter(Boolean);
    const el = $("#u-produk", f);
    if (p.length > 5) { Kit.showError(el, "Maksimal 5 produk."); el.focus(); return false; }
    if (p.some((x) => x.length < 3)) { Kit.showError(el, "Setiap nama produk minimal 3 huruf."); el.focus(); return false; }
    if (d.buka === d.tutup) { Kit.showError($("#u-tutup", f), "Jam tutup harus berbeda dari jam buka."); return false; }
    d.produk = p.join(", ");
    return true;
  }
  let qi = 0;
  function onboarding(step) {
    const el = $("#onb");
    $("#shell").classList.add("hidden"); el.classList.remove("hidden");
    const head = '<a class="logo" href="./" style="margin-bottom:20px"><span class="logo-mark">' + I("sparkle") + '</span>Tampilin</a><ol class="steps"><li class="' + (step === "profil" ? "on" : "done") + '">Profil usaha</li><li class="' + (step === "kuis" ? "on" : "") + '">Cek cepat</li><li>Rencana</li></ol>';
    if (step === "profil") {
      el.innerHTML = head + '<h1 style="font-size:clamp(1.8rem,5vw,2.6rem)">Ceritakan usahamu</h1><p class="muted">Data ini dipakai untuk menulis teks profil, bio, dan caption. Tersimpan di perangkatmu saja.</p>' + profilForm("pf");
      const f = $("#pf");
      if (S.usaha) Kit.fill(f, Object.assign({}, S.usaha, { wa: waLocal(S.usaha) }));
      f.querySelector("button[type=submit]").innerHTML = "Lanjut ke cek cepat " + I("arrowRight");
      Kit.form(f, (d) => { if (!extraCheck(f, d)) return; S.usaha = d; save(); Kit.track("CompleteRegistration"); qi = 0; onboarding("kuis"); });
      return;
    }
    const t = TASKS[qi];
    el.innerHTML = head + '<div class="quiz"><div class="small muted" style="font-weight:700">Pertanyaan ' + (qi + 1) + " dari " + TASKS.length + '</div><div class="bar" style="margin-top:8px"><span style="width:' + (qi / TASKS.length * 100) + '%"></span></div>' +
      '<span class="sticker cyan" style="margin-top:20px">' + esc(t.ch) + '</span><p class="q">' + esc(t.q) + '</p><p class="muted">' + esc(t.why) + "</p>" +
      '<div class="answers"><button class="btn btn-ghost" data-a="0">' + I("x") + ' Belum</button><button class="btn btn-primary" data-a="1">' + I("check") + " Sudah</button></div>" +
      (qi ? '<button class="btn btn-ghost btn-sm" style="margin-top:20px;box-shadow:none;border:0" data-back>' + I("arrowLeft", "ico-sm") + " Kembali</button>" : "") + "</div>";
    el.onclick = (e) => {
      const a = e.target.closest("[data-a]");
      if (e.target.closest("[data-back]")) { qi--; onboarding("kuis"); return; }
      if (!a) return;
      S.done[t.k] = a.dataset.a === "1"; save();
      if (qi < TASKS.length - 1) { qi++; onboarding("kuis"); return; }
      S.quizDone = true; save(); el.onclick = null;
      Kit.track("ScoreChecked", { score: score() });
      location.hash = "rencana"; start();
    };
  }

  /* ---------- Tampilan ---------- */
  const view = () => $("#view");
  const TITLES = { rencana: "Rencana", konten: "Kalender konten", ulasan: "Ulasan Google", link: "Halaman link", pantau: "Pantau hasil", profil: "Profil usaha", paket: "Dibantu tim" };
  let current = "rencana", openTask = null;

  function render() {
    $("#title").textContent = TITLES[current];
    $("#sub").textContent = S.usaha.nama + " · skor " + score() + "/100";
    $("#side-foot").innerHTML = '<div class="plan-card"><b>Sibuk jualan?</b><span class="muted">Serahkan ke tim mulai ' + rp(L.setup.harga) + '.</span><button class="btn btn-primary btn-sm btn-block" style="margin-top:10px" data-view="paket">Lihat paket</button></div>';
    ({ rencana: vRencana, konten: vKonten, ulasan: vUlasan, link: vLink, pantau: vPantau, profil: vProfil, paket: vPaket })[current]();
    Kit.hydrateIcons(view());
  }
  function copyBlock(b) {
    return '<div class="stack" style="gap:8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>' + esc(b.label) + '</b><button class="btn btn-soft btn-sm" data-copy="' + esc(b.text) + '">' + I("copy", "ico-sm") + " Salin</button></div>" +
      '<div class="output">' + esc(b.text) + "</div>" + (b.note ? '<div class="small muted">' + esc(b.note) + "</div>" : "") + "</div>";
  }
  function taskDetail(t, primary) {
    const tx = t.text ? t.text(S.usaha, texts(S.usaha)) : [];
    return '<div class="next-card"><div class="nc-head"><div><span class="small" style="font-weight:800">' + (primary ? "LANGKAH BERIKUTNYA · " : "") + esc(t.ch.toUpperCase()) + '</span><h2 style="margin:2px 0 0;font-size:clamp(1.25rem,2.6vw,1.6rem)">' + esc(t.t) + '</h2></div><span class="sticker pink">+' + t.w + " poin</span></div>" +
      '<div class="nc-body"><div class="stack" style="gap:12px"><p style="margin:0">' + esc(t.why) + '</p><b>Caranya:</b><ol>' + t.steps.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol>" +
      (t.tool ? '<button class="btn btn-ghost" data-view="' + t.tool + '">' + I("arrowRight") + " Buka alat " + esc(TITLES[t.tool]) + "</button>" : "") + "</div>" +
      '<div class="stack" style="gap:16px">' + (tx.length ? tx.map(copyBlock).join("") : '<div class="output">Tidak ada teks yang perlu disalin untuk langkah ini. Ikuti langkah di samping, lalu tandai selesai.</div>') + "</div>" +
      '<div class="nc-full btn-row stack-m"><button class="btn btn-primary btn-lg" data-done="' + t.k + '">' + I("check") + (S.done[t.k] ? " Tandai belum" : " Tandai selesai") + "</button>" +
      (t.svc ? '<button class="btn btn-ghost btn-lg" data-svc="' + t.svc + '" data-ctx="' + esc(t.t) + '">' + I("users") + " Minta dikerjakan tim · " + rp(L[t.svc].harga) + "</button>" : "") + "</div></div></div>";
  }
  function vRencana() {
    const s = score(), lv = level(s), nx = nextTask(), doneN = TASKS.filter((t) => S.done[t.k]).length;
    const shown = openTask ? TASKS.find((t) => t.k === openTask) : nx;
    const groups = {};
    TASKS.forEach((t) => { (groups[t.ch] = groups[t.ch] || []).push(t); });
    view().innerHTML = '<div class="home-grid"><aside class="card center stack score-card" style="gap:12px"><div class="ring" style="--v:' + s + '"><div><div><b>' + s + '</b><div class="small muted">dari 100</div></div></div></div>' +
      '<span class="badge ' + lv[1] + '" style="justify-self:center">' + lv[0] + '</span><div class="small muted">' + doneN + " dari " + TASKS.length + " langkah selesai</div>" +
      '<div class="bar"><span style="width:' + (doneN / TASKS.length * 100) + '%"></span></div><button class="btn btn-ghost btn-sm" data-act="redo">' + I("refresh", "ico-sm") + " Ulangi cek cepat</button></aside>" +
      '<div class="stack">' + (shown ? taskDetail(shown, !openTask) : '<div class="next-card"><div class="nc-head"><h2 style="margin:0">Semua langkah selesai!</h2><span class="sticker">100/100</span></div><div class="nc-body"><p style="margin:0">Pertahankan dengan posting rutin, membalas ulasan, dan mencatat hasil setiap minggu.</p><div class="btn-row"><button class="btn btn-primary" data-view="pantau">Catat hasil minggu ini</button><button class="btn btn-ghost" data-svc="laris" data-ctx="Naik level dengan iklan">Naik level dengan iklan</button></div></div></div>') +
      (openTask ? '<button class="btn btn-ghost btn-sm" data-act="close-task" style="justify-self:start">' + I("arrowLeft", "ico-sm") + " Kembali ke langkah berikutnya</button>" : "") +
      '<h3 style="margin:8px 0 0">Semua langkah</h3><div class="task-groups">' + Object.keys(groups).map((g) => '<section class="stack" style="gap:10px"><b>' + esc(g) + "</b>" + groups[g].map((t) => '<button class="task-row' + (S.done[t.k] ? " done" : "") + '" data-open="' + t.k + '" style="font:inherit;text-align:left;width:100%">' + I(S.done[t.k] ? "check" : "chevron") + '<span class="grow t-title" style="flex:1">' + esc(t.t) + '</span><span class="t-w">+' + t.w + "</span></button>").join("") + "</section>").join("") + "</div></div></div>";
  }

  function calendar() {
    const u = S.usaha, p = produk(u), k = KAT[u.kategori];
    const tags = ["#" + slug(u.nama), "#" + k.tag + slug(u.kota), "#umkm" + slug(u.kota), u.kecamatan ? "#" + slug(u.kecamatan) : ""].filter((x) => x.length > 1).join(" ");
    const TEMA = [
      ["Produk unggulan", (x) => "Foto close-up " + x + " dengan cahaya alami.", (x) => "Kenalan dulu sama " + x + " dari " + u.nama + ". " + u.keunggulan.replace(/\.$/, "") + ". Mau coba? Pesan lewat WhatsApp, link di bio."],
      ["Di balik layar", (x) => "Video 15 detik proses menyiapkan " + x + ".", (x) => "Begini proses kami menyiapkan " + x + " setiap hari. Dikerjakan dengan teliti supaya kamu puas."],
      ["Testimoni", () => "Tangkapan layar ulasan pelanggan (minta izin dulu).", () => "Terima kasih untuk pelanggan setia " + u.nama + "! Ulasan seperti ini bikin kami semangat. Sudah pernah coba? Ceritakan di komentar."],
      ["Tips", () => "Carousel 3–5 slide tips seputar " + k.kata + ".", () => "Tips hari ini dari " + u.nama + ". Simpan postingan ini dan bagikan ke teman yang butuh."],
      ["Promo", (x) => "Desain harga " + x + " atau promo akhir pekan.", (x) => "Akhir pekan bareng " + x + "! Mulai " + rp(u.harga) + " saja. Chat WhatsApp " + waLocal(u) + " untuk pesan."],
      ["Interaksi", () => "Polling di Story.", (x) => "Kalau harus pilih satu, kamu tim " + x + " atau yang lain? Jawab di komentar ya."],
      ["Cerita usaha", () => "Foto pemilik atau tim dengan cerita singkat.", () => "Cerita di balik " + u.nama + ": dimulai dari " + u.kota + " dengan satu tujuan, melayani pelanggan sebaik mungkin. Terima kasih sudah tumbuh bersama kami."]
    ];
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const out = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const tm = TEMA[(d.getDay() + 6) % 7];
      const x = p.length ? p[i % p.length] : k.label.toLowerCase();
      out.push({ tgl: Kit.isoDate(d), tema: tm[0], ide: tm[1](x), cap: tm[2](x) + "\n\n" + tags });
    }
    return out;
  }
  let calFilter = "semua";
  function vKonten() {
    const rows = calendar();
    const shownRows = rows.filter((r) => calFilter === "semua" || (calFilter === "belum" ? !S.posted[r.tgl] : S.posted[r.tgl]));
    const postedN = rows.filter((r) => S.posted[r.tgl]).length;
    view().innerHTML = '<div class="view-head"><div><h2>Kalender konten 30 hari</h2><p>' + postedN + " dari 30 sudah diposting. Target minimal 2 kali seminggu.</p></div><div class=\"btn-row\"><button class=\"btn btn-soft\" data-act=\"promo\">" + I("megaphone") + ' Caption promo</button><button class="btn btn-ghost" data-act="csv">' + I("download") + " CSV</button></div></div>" +
      '<div class="seg" role="group" aria-label="Saring" style="margin-bottom:16px">' + [["semua", "Semua"], ["belum", "Belum"], ["sudah", "Sudah diposting"]].map((x) => '<button data-cf="' + x[0] + '" aria-pressed="' + (calFilter === x[0]) + '">' + x[1] + "</button>").join("") + "</div>" +
      '<div class="cal">' + shownRows.map((r) => '<article class="card' + (S.posted[r.tgl] ? " posted" : "") + '"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>' + Kit.date(r.tgl, { weekday: "short", day: "numeric", month: "short" }) + '</b><span class="badge">' + esc(r.tema) + '</span></div><div class="small"><b>Ide:</b> ' + esc(r.ide) + '</div><div class="cap">' + esc(r.cap) + '</div><div class="btn-row"><button class="btn btn-soft btn-sm" data-copy="' + esc(r.cap) + '">' + I("copy", "ico-sm") + ' Salin</button><label class="choice" style="min-height:36px;padding:4px 10px;border-width:2px"><input type="checkbox" data-post="' + r.tgl + '"' + (S.posted[r.tgl] ? " checked" : "") + "> Sudah diposting</label></div></article>").join("") + "</div>";
    view().onchange = (e) => {
      const d = e.target.dataset.post; if (!d) return;
      S.posted[d] = e.target.checked; save();
      e.target.closest(".card").classList.toggle("posted", e.target.checked);
      const wk = Object.keys(S.posted).filter((k) => S.posted[k] && (Date.now() - new Date(k)) / 864e5 < 28).length;
      if (wk >= 8 && !S.done.posting) { S.done.posting = true; save(); Kit.toast("Langkah \"Posting 2 kali seminggu\" otomatis selesai!"); }
    };
  }
  function promoModal() {
    Kit.modal('<h3>Caption promo instan</h3><form id="pm"><div class="field"><label for="pr-prod">Produk</label><select id="pr-prod" name="prod" required>' + produk(S.usaha).map((p) => "<option>" + esc(p) + "</option>").join("") + "</select></div>" +
      '<div class="field-row"><div class="field"><label for="pr-normal">Harga normal</label><div class="input-group"><span class="addon">Rp</span><input id="pr-normal" name="normal" data-type="money" required min="500" max="10000000"></div></div>' +
      '<div class="field"><label for="pr-promo">Harga promo</label><div class="input-group"><span class="addon">Rp</span><input id="pr-promo" name="promo" data-type="money" required min="100" max="10000000"></div></div></div>' +
      '<div class="field"><label for="pr-end">Berlaku sampai</label><input id="pr-end" name="end" type="date" data-type="date" required data-min-date="today" data-max-date="today+60"></div>' +
      '<div class="output hidden" id="pr-out"></div><div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Tutup</button><button class="btn btn-primary">Buat caption</button></div></form>', (m) => {
      const f = $("#pm", m);
      Kit.form(f, (d) => {
        if (d.promo >= d.normal) { Kit.showError($("#pr-promo", f), "Harga promo harus lebih murah dari harga normal."); return; }
        const pct = Math.round((1 - d.promo / d.normal) * 100);
        const cap = "PROMO " + d.prod.toUpperCase() + " HEMAT " + pct + "%!\n\nDari " + rp(d.normal) + " jadi " + rp(d.promo) + " saja, hanya sampai " + Kit.date(d.end, { weekday: "long", day: "numeric", month: "long" }) + ".\n\n" + S.usaha.keunggulan.replace(/\.$/, "") + ".\nPesan sekarang lewat WhatsApp " + waLocal(S.usaha) + (lokasi(S.usaha) ? " atau datang ke " + lokasi(S.usaha) : "") + ".\n\n#promo" + slug(S.usaha.kota) + " #" + slug(S.usaha.nama);
        const o = $("#pr-out", m); o.textContent = cap; o.classList.remove("hidden");
        Kit.copy(cap); Kit.track("MakePromo");
      });
    });
  }

  function vUlasan() {
    view().innerHTML = '<div class="split even"><section class="card"><h3>Balas ulasan</h3><form id="rf">' +
      '<fieldset class="field" style="border:0;padding:0" data-group-min="1" data-group-msg="Pilih jumlah bintang."><legend class="label" style="font-weight:700">Bintang dari pelanggan</legend><div class="stars">' + [1, 2, 3, 4, 5].map((n) => '<label data-star="' + n + '"><input type="radio" name="bintang" value="' + n + '" aria-label="' + n + ' bintang">' + I("star") + "</label>").join("") + "</div></fieldset>" +
      '<div class="field"><label for="r-nama">Nama pelanggan</label><input id="r-nama" name="nama" data-type="name" required maxlength="40" placeholder="Rina"></div>' +
      '<div class="field"><label for="r-poin">Hal yang disebut pelanggan</label><input id="r-poin" name="poin" maxlength="80" placeholder="Opsional, contoh: kuahnya gurih / pesanan lama"></div>' +
      '<button class="btn btn-primary">Buat balasan</button></form><div id="r-out" style="margin-top:16px"></div></section>' +
      '<section class="card"><h3>Minta ulasan</h3><form id="lf"><div class="field"><label for="l-link">Tautan ulasan Google</label><input id="l-link" name="link" data-type="url" required data-hosts="g.page,maps.app.goo.gl,google.com,goo.gl" placeholder="https://g.page/r/..."><span class="hint">Dari profil Google: Minta ulasan > Salin tautan.</span></div><button class="btn btn-soft">Simpan tautan</button></form>' +
      '<div style="margin-top:16px">' + copyBlock({ label: "Pesan untuk pelanggan", text: texts(S.usaha).mintaUlasan }) + "</div></section></div>";
    const rf = $("#rf");
    const paint = () => { const v = Number(($("input[name=bintang]:checked", rf) || {}).value || 0); $$("[data-star]", rf).forEach((l) => l.classList.toggle("on", Number(l.dataset.star) <= v)); };
    rf.addEventListener("change", paint);
    Kit.form(rf, (d) => {
      const n = Number(d.bintang), u = S.usaha, poin = d.poin ? lowerFirst(d.poin) : "";
      let t;
      if (n >= 4) t = "Terima kasih banyak, Kak " + d.nama + ", atas ulasan bintang " + n + "-nya! " + (poin ? "Senang sekali Kakak suka " + poin + ". " : "Senang sekali Kakak puas. ") + "Ditunggu kedatangannya lagi di " + u.nama + "!";
      else if (n === 3) t = "Terima kasih, Kak " + d.nama + ", sudah mampir ke " + u.nama + ". " + (poin ? "Masukan soal " + poin + " kami catat untuk perbaikan. " : "Kami ingin tahu apa yang bisa kami tingkatkan. ") + "Semoga kunjungan berikutnya lebih memuaskan.";
      else t = "Kak " + d.nama + ", kami mohon maaf atas pengalaman yang kurang menyenangkan" + (poin ? " terkait " + poin : "") + ". Masukan ini sangat berarti. Boleh hubungi kami di WhatsApp " + waLocal(u) + " supaya bisa kami bantu selesaikan? Terima kasih sudah memberi tahu kami.";
      $("#r-out").innerHTML = copyBlock({ label: "Balasan siap salin", text: t });
      Kit.hydrateIcons($("#r-out"));
      Kit.track("ReplyReview", { stars: n });
    });
    const lf = $("#lf");
    if (S.reviewLink) Kit.fill(lf, { link: S.reviewLink });
    Kit.form(lf, (d) => { S.reviewLink = d.link; save(); Kit.toast("Tautan ulasan disimpan"); render(); });
  }

  function linkPage(u, warna) {
    const p = produk(u);
    const btn = (href, label, primary) => href ? '<a class="b' + (primary ? " p" : "") + '" href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(label) + "</a>" : "";
    return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(u.nama) + "</title>" +
      '<meta name="description" content="' + esc(texts(u).gbp.slice(0, 150)) + '">' +
      "<style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#fffbf5;color:#111;display:flex;justify-content:center;padding:32px 16px}" +
      ".w{width:100%;max-width:440px;text-align:center}.a{width:88px;height:88px;border-radius:50%;background:" + warna + ";color:#fff;font-size:2.2rem;font-weight:800;display:grid;place-items:center;margin:0 auto 12px;border:2px solid #111;box-shadow:3px 3px 0 #111}" +
      "h1{font-size:1.5rem;margin:0 0 4px}.m{color:#444;font-size:.95rem;margin:2px 0}.b{display:block;padding:14px;margin:12px 0;border-radius:14px;border:2px solid #111;background:#fff;color:#111;text-decoration:none;font-weight:800;box-shadow:3px 3px 0 #111}" +
      ".b.p{background:" + warna + ";color:#fff}.l{background:#fff;border:2px solid #111;border-radius:14px;padding:6px 16px;margin-top:18px;text-align:left}" +
      ".r{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px dashed #ccc}.r:last-child{border:0}.f{color:#777;font-size:.8rem;margin-top:24px}</style></head><body><div class=\"w\">" +
      '<div class="a">' + esc(u.nama.trim().charAt(0).toUpperCase()) + "</div><h1>" + esc(u.nama) + "</h1>" +
      '<p class="m">' + esc(u.keunggulan) + "</p>" + (lokasi(u) ? '<p class="m">' + esc(lokasi(u)) + "</p>" : "") + '<p class="m">' + esc(jam(u)) + "</p>" +
      btn(Kit.waLink("Halo " + u.nama + ", saya mau pesan/tanya:", u.wa), "Pesan lewat WhatsApp", true) + btn(mapsUrl(u), "Lihat lokasi di Google Maps") + btn(u.ig ? "https://instagram.com/" + u.ig : "", "Instagram @" + u.ig) + btn(S.reviewLink, "Beri ulasan di Google") +
      (p.length ? '<div class="l">' + p.map((x, i) => '<div class="r"><span>' + esc(x) + "</span><span>" + (i === 0 ? "mulai " + esc(rp(u.harga)) : "") + "</span></div>").join("") + "</div>" : "") +
      '<p class="f">Dibuat dengan Tampilin</p></div></body></html>';
  }
  function vLink() {
    const u = S.usaha;
    view().innerHTML = '<div class="split even"><section class="card stack" style="gap:12px"><h3 style="margin:0">Satu tautan untuk semua kontak</h3><p class="muted" style="margin:0">Berisi tombol WhatsApp, lokasi Maps, Instagram, ulasan, dan produk. Pasang di bio Instagram dan profil Google.</p>' +
      '<div class="field" style="margin:0"><label for="warna">Warna utama</label><input id="warna" type="color" value="' + esc(S.warna) + '" style="height:52px;padding:4px;max-width:120px"></div>' +
      '<div class="btn-row stack-m"><button class="btn btn-primary" data-act="dl">' + I("download") + ' Unduh halaman</button><button class="btn btn-ghost" data-svc="setup" data-ctx="Pasang halaman link online">' + I("users") + " Minta dipasang online</button></div>" +
      '<p class="small muted" style="margin:0">File bisa diunggah ke hosting gratis seperti GitHub Pages atau Netlify Drop.</p></section>' +
      '<iframe class="preview-frame" title="Pratinjau halaman link" id="pv"></iframe></div>';
    const refresh = () => { $("#pv").srcdoc = linkPage(u, S.warna); };
    refresh();
    $("#warna").oninput = (e) => { S.warna = e.target.value; save(); refresh(); };
  }

  function vPantau() {
    const rows = S.metrik.slice().sort((a, b) => a.tgl.localeCompare(b.tgl));
    const last = rows[rows.length - 1], prev = rows[rows.length - 2];
    const delta = (k) => last && prev && prev[k] ? Math.round((last[k] - prev[k]) / prev[k] * 100) : null;
    const kp = (ic, label, k, fmt) => '<div class="kpi"><div class="k-label">' + I(ic, "ico-sm") + " " + label + '</div><div class="k-val">' + (last ? (fmt ? fmt(last[k]) : Kit.num(last[k])) : "-") + '</div><div class="k-sub">' + (delta(k) == null ? "minggu ini" : (delta(k) >= 0 ? "+" : "") + delta(k) + "% dari minggu lalu") + "</div></div>";
    const max = Math.max(1, ...rows.map((r) => r.pesanan));
    view().innerHTML = '<div class="stack"><div class="kpis">' + kp("eye", "Dilihat di Google", "lihat") + kp("chat", "Chat & telepon", "chat") + kp("receipt", "Pesanan dari online", "pesanan") + kp("wallet", "Omzet dari online", "omzet", rp) + "</div>" +
      '<div class="split"><section class="card"><h3>Pesanan dari online per minggu</h3>' + (rows.length ? '<div class="chart">' + rows.slice(-8).map((r) => '<div class="col"><b>' + r.pesanan + '</b><span class="b" style="height:' + Math.max(4, r.pesanan / max * 130) + 'px"></span><span>' + Kit.date(r.tgl, { day: "numeric", month: "short" }) + "</span></div>").join("") + "</div>" : '<div class="empty">' + I("chart") + "<p>Catat angka minggu ini untuk mulai melihat perkembangan.</p></div>") + "</section>" +
      '<section class="card"><h3>Catat minggu ini</h3><form id="mf"><div class="field"><label for="m-tgl">Minggu yang berakhir</label><input id="m-tgl" name="tgl" type="date" data-type="date" required data-max-date="today" value="' + Kit.isoDate() + '"></div>' +
      '<div class="field-row"><div class="field"><label for="m-lihat">Dilihat di Google</label><input id="m-lihat" name="lihat" data-type="int" required min="0" max="1000000"><span class="hint">Profil Google > Performa.</span></div><div class="field"><label for="m-chat">Chat & telepon</label><input id="m-chat" name="chat" data-type="int" required min="0" max="100000"></div></div>' +
      '<div class="field-row"><div class="field"><label for="m-pesanan">Pesanan dari online</label><input id="m-pesanan" name="pesanan" data-type="int" required min="0" max="100000"></div><div class="field"><label for="m-omzet">Omzet dari online</label><div class="input-group"><span class="addon">Rp</span><input id="m-omzet" name="omzet" data-type="money" required min="0" max="1000000000"></div></div></div>' +
      '<button class="btn btn-primary btn-block">Simpan</button></form></section></div>' +
      (rows.length ? '<div class="table-wrap"><table class="rtable"><thead><tr><th>Minggu</th><th class="num">Dilihat</th><th class="num">Chat</th><th class="num">Pesanan</th><th class="num">Omzet</th><th></th></tr></thead><tbody>' + rows.slice().reverse().map((r) => '<tr><td class="td-main" data-label="Minggu">' + Kit.date(r.tgl) + '</td><td class="num" data-label="Dilihat">' + Kit.num(r.lihat) + '</td><td class="num" data-label="Chat">' + Kit.num(r.chat) + '</td><td class="num" data-label="Pesanan">' + Kit.num(r.pesanan) + '</td><td class="num" data-label="Omzet">' + rp(r.omzet) + '</td><td data-label="Hapus"><button class="btn btn-ghost btn-sm btn-icon" data-delm="' + r.tgl + '" aria-label="Hapus">' + I("trash", "ico-sm") + "</button></td></tr>").join("") + "</tbody></table></div>" : "") + "</div>";
    Kit.form($("#mf"), (d) => {
      if (d.pesanan > d.chat && d.chat > 0) { Kit.showError($("#m-pesanan"), "Pesanan lebih banyak dari chat. Periksa lagi angkanya."); return; }
      S.metrik = S.metrik.filter((r) => r.tgl !== d.tgl).concat([d]); save(); Kit.toast("Tersimpan"); Kit.track("LogMetrics"); render();
    });
  }

  function vProfil() {
    view().innerHTML = '<div style="max-width:860px">' + profilForm("pf2") + "</div>";
    const f = $("#pf2");
    Kit.fill(f, Object.assign({}, S.usaha, { wa: waLocal(S.usaha) }));
    Kit.form(f, (d) => { if (!extraCheck(f, d)) return; S.usaha = d; save(); Kit.toast("Profil disimpan, semua teks diperbarui"); render(); });
  }
  function vPaket() {
    const items = [["setup", "pin", ["Daftar dan bantu verifikasi Google Maps", "Deskripsi, jam buka, kategori", "Unggah 10 foto pertama", "QR minta ulasan siap cetak"]],
      ["tampil", "insta", ["12 konten Instagram per bulan", "Balas ulasan Google", "Perbarui foto dan promo di Maps", "Laporan bulanan"]],
      ["laris", "megaphone", ["Semua isi Paket Tampil", "Setup dan kelola iklan Meta", "Toko di marketplace", "Laporan mingguan"]]];
    view().innerHTML = '<div class="view-head"><div><h2>Serahkan ke tim Tampilin</h2><p>Kamu fokus jualan, kami yang mengurus tampilannya. Bayar instan pakai QRIS.</p></div></div><div class="plans">' +
      items.map((x, i) => '<div class="card plan' + (i === 1 ? " featured" : "") + '">' + I(x[1], "ico-lg") + "<h3 style=\"margin-top:10px\">" + esc(L[x[0]].nama) + '</h3><div class="price">' + rp(L[x[0]].harga) + "<small>/" + esc(L[x[0]].satuan) + '</small></div><ul class="check-list">' + x[2].map((li) => "<li>" + I("check") + esc(li) + "</li>").join("") + '</ul><button class="btn ' + (i === 1 ? "btn-primary" : "btn-ghost") + ' btn-block" data-svc="' + x[0] + '">Pesan dan bayar QRIS</button></div>').join("") + "</div>";
  }

  /* ---------- Aksi ---------- */
  function onClick(e) {
    const cp = e.target.closest("[data-copy]");
    if (cp) { Kit.copy(cp.getAttribute("data-copy")); Kit.track("CopyText"); return; }
    const sv = e.target.closest("[data-svc]");
    if (sv) { orderSvc(sv.dataset.svc, sv.dataset.ctx); return; }
    const dn = e.target.closest("[data-done]");
    if (dn) {
      const k = dn.dataset.done; S.done[k] = !S.done[k]; save();
      if (S.done[k]) { Kit.toast("Mantap! Skor naik jadi " + score()); Kit.track("CompleteTask", { task: k }); }
      openTask = null; render(); window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }
    const op = e.target.closest("[data-open]");
    if (op) { openTask = op.dataset.open; render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const cf = e.target.closest("[data-cf]");
    if (cf) { calFilter = cf.dataset.cf; render(); return; }
    const dm = e.target.closest("[data-delm]");
    if (dm) { S.metrik = S.metrik.filter((r) => r.tgl !== dm.dataset.delm); save(); render(); return; }
    const a = e.target.closest("[data-act]");
    if (!a) return;
    if (a.dataset.act === "redo") { qi = 0; onboarding("kuis"); }
    if (a.dataset.act === "close-task") { openTask = null; render(); }
    if (a.dataset.act === "promo") promoModal();
    if (a.dataset.act === "dl") { Kit.download("link-" + slug(S.usaha.nama) + ".html", linkPage(S.usaha, S.warna), "text/html;charset=utf-8"); Kit.track("DownloadLinkPage"); if (!S.done.linkbio) { S.done.linkbio = true; save(); Kit.toast("Langkah halaman link selesai"); } }
    if (a.dataset.act === "csv") {
      const csv = [["Tanggal", "Tema", "Ide", "Caption"]].concat(calendar().map((r) => [r.tgl, r.tema, r.ide, r.cap])).map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
      Kit.download("kalender-" + slug(S.usaha.nama) + ".csv", "﻿" + csv, "text/csv;charset=utf-8"); Kit.track("DownloadCalendar");
    }
  }

  let navReady = false;
  function start() {
    if (!S.usaha) return onboarding("profil");
    if (!S.quizDone) { qi = 0; return onboarding("kuis"); }
    $("#onb").classList.add("hidden"); $("#shell").classList.remove("hidden");
    if (!navReady) {
      navReady = true;
      $("#shell").addEventListener("click", onClick);
      Kit.nav(Object.keys(TITLES), (v) => { current = v; if (v !== "rencana") openTask = null; render(); });
    } else render();
  }
  document.addEventListener("DOMContentLoaded", start);
})();
