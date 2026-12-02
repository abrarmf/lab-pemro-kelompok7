/* Responin: dasbor peneliti dan responden (data di localStorage "responin_v2").
   Responden: profil → survei yang cocok → isi (dengan uji perhatian) → masukkan kode → poin.
   Peneliti: pasang survei dengan kriteria → bayar poin atau paket (kalkulator) → pantau target. */
(function () {
  const C = window.CONFIG || {};
  const { $, $$, esc, rp } = Kit;
  const I = Kit.icon;
  const db = Kit.store("responin_v2");
  let S = db.get(null) || { profile: null, poin: 0, history: [], done: {}, mine: [] };
  const save = () => db.set(S);
  const YEAR = new Date().getFullYear();

  const PROV = ["Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Kepulauan Riau", "Jambi", "Sumatera Selatan", "Bangka Belitung", "Bengkulu", "Lampung", "DKI Jakarta", "Jawa Barat", "Banten", "Jawa Tengah", "DI Yogyakarta", "Jawa Timur", "Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur", "Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara", "Sulawesi Utara", "Gorontalo", "Sulawesi Tengah", "Sulawesi Barat", "Sulawesi Selatan", "Sulawesi Tenggara", "Maluku", "Maluku Utara", "Papua", "Papua Barat", "Papua Barat Daya", "Papua Tengah", "Papua Pegunungan", "Papua Selatan"];
  const STATUS = ["Mahasiswa", "Pelajar SMA/SMK", "Karyawan swasta", "ASN/PNS", "Wirausaha", "Belum bekerja"];
  const RUMPUN = ["Ekonomi & Bisnis", "Teknik", "Kesehatan", "Sosial & Politik", "Hukum", "Pendidikan", "MIPA", "Humaniora", "Pertanian", "Seni & Desain", "Lainnya"];
  const GENDER = { "": "Semua", L: "Laki-laki", P: "Perempuan" };
  const LINK_HOSTS = "docs.google.com,forms.gle,forms.office.com,typeform.com,surveymonkey.com";

  const SEED = [
    { id: "s1", judul: "Pengaruh Social Commerce terhadap Minat Beli Gen Z", peneliti: "Nadia · Manajemen", menit: 7, k: { usia: [18, 26], gender: "", prov: [], status: [], rumpun: [] }, sisa: 3 },
    { id: "s2", judul: "Kebiasaan Tidur dan Prestasi Akademik Mahasiswa Tingkat Akhir", peneliti: "Raka · Psikologi", menit: 5, k: { usia: [20, 26], gender: "", prov: [], status: ["Mahasiswa"], rumpun: [] }, sisa: 5 },
    { id: "s3", judul: "Persepsi Pengguna terhadap Fitur Paylater di E-Commerce", peneliti: "Sinta · Akuntansi", menit: 9, k: { usia: [18, 35], gender: "", prov: ["Jawa Tengah"], status: [], rumpun: [] }, sisa: 2 },
    { id: "s4", judul: "Preferensi Transportasi Umum Warga Semarang", peneliti: "Bima · Teknik Sipil", menit: 4, k: { usia: [17, 60], gender: "", prov: ["Jawa Tengah"], status: [], rumpun: [] }, sisa: 6 },
    { id: "s5", judul: "Literasi Keuangan dan Perilaku Menabung Mahasiswa Rantau", peneliti: "Dewi · Ekonomi Pembangunan", menit: 12, k: { usia: [18, 25], gender: "", prov: [], status: ["Mahasiswa"], rumpun: ["Ekonomi & Bisnis"] }, sisa: 4 },
    { id: "s6", judul: "Kepuasan Karyawan terhadap Sistem Kerja Hybrid", peneliti: "Yoga · Administrasi Bisnis", menit: 8, k: { usia: [22, 45], gender: "", prov: [], status: ["Karyawan swasta"], rumpun: [] }, sisa: 7 },
    { id: "s7", judul: "Penggunaan AI Generatif dalam Pengerjaan Tugas Kuliah", peneliti: "Fikri · Bisnis Digital", menit: 6, k: { usia: [18, 30], gender: "", prov: [], status: ["Mahasiswa"], rumpun: [] }, sisa: 3 },
    { id: "s8", judul: "Minat Perempuan Muda terhadap Produk Skincare Lokal", peneliti: "Alya · Manajemen", menit: 6, k: { usia: [18, 30], gender: "P", prov: [], status: [], rumpun: [] }, sisa: 6 }
  ];
  const QUEST = ["Saya sering menggunakan aplikasi ini dalam satu minggu terakhir.", "Fitur yang tersedia memudahkan kebutuhan saya.", "Untuk memastikan Anda membaca, pilih jawaban \"Setuju\" pada pertanyaan ini.", "Saya akan merekomendasikan pengalaman ini kepada teman."];
  const ATTN = 2, LIKERT = ["Sangat tidak setuju", "Tidak setuju", "Netral", "Setuju", "Sangat setuju"];

  const reward = (m) => (m <= 5 ? 1 : m <= 10 ? 2 : 3);
  const passed = () => Object.values(S.done).filter((d) => d.lulus).length;
  function level() {
    const n = passed();
    if (n >= 15) return { nama: "Emas", bonus: 1, next: null, n };
    if (n >= 5) return { nama: "Perak", bonus: 0, next: 15, n };
    return { nama: "Perunggu", bonus: 0, next: 5, n };
  }
  function eligible(k, p) {
    if (!p) return "Lengkapi profil";
    if (p.usia < k.usia[0] || p.usia > k.usia[1]) return "Usia " + k.usia[0] + "–" + k.usia[1];
    if (k.gender && k.gender !== p.gender) return "Khusus " + GENDER[k.gender].toLowerCase();
    if (k.prov.length && !k.prov.includes(p.prov)) return "Domisili " + k.prov.join(", ");
    if (k.status.length && !k.status.includes(p.status)) return "Khusus " + k.status.join(", ").toLowerCase();
    if (k.rumpun.length && !k.rumpun.includes(p.rumpun)) return "Rumpun " + k.rumpun.join(", ");
    return "";
  }
  function chips(k) {
    const c = ["Usia " + k.usia[0] + "–" + k.usia[1]];
    if (k.gender) c.push(GENDER[k.gender]);
    k.prov.forEach((x) => c.push(x)); k.status.forEach((x) => c.push(x)); k.rumpun.forEach((x) => c.push(x));
    return '<div class="chips">' + c.map((x) => '<span class="chip">' + esc(x) + "</span>").join("") + "</div>";
  }
  function addPoin(d, note) { S.poin += d; S.history.unshift({ at: new Date().toISOString(), d, note }); save(); }
  const allSurveys = () => SEED.concat(S.mine.filter((m) => m.status === "aktif" && m.publik).map((m) => ({ id: m.id, judul: m.judul, peneliti: "Kamu", menit: m.menit, k: m.k, sisa: 0, own: true })));

  /* ---------- Profil ---------- */
  function profilForm(id) {
    return '<form id="' + id + '" class="card crop">' +
      '<div class="field-row"><div class="field"><label for="p-nama">Nama lengkap</label><input id="p-nama" name="nama" data-type="name" required maxlength="50" autocomplete="name"></div>' +
      '<div class="field"><label for="p-wa">WhatsApp</label><input id="p-wa" name="wa" data-type="phone" required placeholder="0812xxxxxxxx"><span class="hint">Untuk konfirmasi survei berbayar.</span></div></div>' +
      '<div class="field-row three"><div class="field"><label for="p-usia">Usia</label><div class="input-group"><input id="p-usia" name="usia" data-type="int" required min="15" max="70"><span class="addon">tahun</span></div></div>' +
      '<div class="field"><label for="p-gender">Jenis kelamin</label><select id="p-gender" name="gender" required><option value="">Pilih</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>' +
      '<div class="field"><label for="p-status">Status</label><select id="p-status" name="status" required><option value="">Pilih status</option>' + STATUS.map((s) => "<option>" + s + "</option>").join("") + "</select></div></div>" +
      '<div class="field-row"><div class="field"><label for="p-prov">Provinsi domisili</label><select id="p-prov" name="prov" required><option value="">Pilih provinsi</option>' + PROV.map((s) => "<option>" + s + "</option>").join("") + '</select></div>' +
      '<div class="field"><label for="p-kota">Kota/kabupaten</label><input id="p-kota" name="kota" data-type="name" required minlength="3" maxlength="40"></div></div>' +
      '<div id="p-mhs"><div class="field-row three"><div class="field"><label for="p-kampus">Kampus</label><input id="p-kampus" name="kampus" required minlength="3" maxlength="60" placeholder="Universitas Diponegoro"></div>' +
      '<div class="field"><label for="p-rumpun">Rumpun ilmu</label><select id="p-rumpun" name="rumpun" required><option value="">Pilih rumpun</option>' + RUMPUN.map((s) => "<option>" + s + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="p-angkatan">Angkatan</label><input id="p-angkatan" name="angkatan" data-type="int" required min="2010" max="' + YEAR + '" placeholder="2023"></div></div></div>' +
      '<label class="choice" style="margin-bottom:16px"><input type="checkbox" name="setuju" id="p-setuju" required> Saya akan mengisi survei dengan jujur dan sesuai kondisi saya.</label>' +
      '<button class="btn btn-primary btn-lg">Simpan profil</button></form>';
  }
  function bindProfil(f, onSave) {
    const sync = () => $("#p-mhs", f).classList.toggle("hidden", $("#p-status", f).value !== "Mahasiswa");
    $("#p-status", f).addEventListener("change", sync);
    if (S.profile) Kit.fill(f, Object.assign({}, S.profile, { wa: "0" + String(S.profile.wa).replace(/^62/, ""), setuju: true }));
    sync();
    Kit.form(f, (d) => {
      if (d.status !== "Mahasiswa") { d.kampus = ""; d.rumpun = ""; d.angkatan = null; }
      delete d.setuju;
      onSave(d);
    });
  }
  function onboarding() {
    $("#shell").classList.add("hidden");
    const el = $("#onb"); el.classList.remove("hidden");
    el.innerHTML = '<a class="logo" href="./" style="margin-bottom:24px"><span class="logo-mark">R</span>Responin</a><span class="eyebrow">Langkah 1 dari 1</span><h1 style="font-size:clamp(2rem,5vw,2.8rem)">Profil responden</h1><p class="muted">Profil dipakai untuk mencocokkan kriteria survei. Setelah tersimpan, kamu mendapat <b>' + (C.poinAwal || 5) + " poin</b> untuk memasang survei pertama.</p>" + profilForm("pf");
    bindProfil($("#pf"), (d) => { S.profile = d; addPoin(C.poinAwal || 5, "Bonus pengguna baru"); Kit.track("CompleteRegistration"); el.classList.add("hidden"); start(); });
  }

  /* ---------- Isi survei (simulasi kuesioner + uji perhatian) ---------- */
  function fillModal(sv) {
    let step = 0; const ans = [];
    const code = "RSP-" + String(Math.abs([...sv.id + S.profile.nama].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 9000 + 1000);
    Kit.modal('<div id="fm"></div>', (m, close) => {
      const draw = () => {
        const box = $("#fm", m);
        if (step < QUEST.length) {
          box.innerHTML = '<div class="fig">' + esc(sv.judul) + '</div><div class="bar" style="margin:10px 0 16px"><span style="width:' + (step / QUEST.length * 100) + '%"></span></div><h3 style="font-family:var(--font-head);font-size:1.35rem;font-weight:600">' + (step + 1) + ". " + esc(QUEST[step]) + '</h3><form id="qf"><fieldset data-group-min="1" data-group-msg="Pilih salah satu jawaban." style="border:0;padding:0;margin:0"><legend class="sr-only">Jawaban</legend><div class="stack" style="gap:8px">' +
            LIKERT.map((l, i) => '<label class="choice"><input type="radio" name="a" value="' + i + '"> ' + l + "</label>").join("") + '</div></fieldset><div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">' + (step === QUEST.length - 1 ? "Selesai" : "Lanjut") + "</button></div></form>";
          Kit.form($("#qf", m), (d) => { ans[step] = Number(d.a); step++; draw(); });
        } else {
          const lulus = ans[ATTN] === 3;
          box.innerHTML = lulus
            ? '<span class="badge ok">Terima kasih</span><h3 style="margin-top:12px">Kuesioner selesai</h3><p class="muted">Di survei sungguhan, kode ini muncul di halaman terakhir formulir peneliti. Ketik ulang kode untuk mengklaim poin.</p><div class="qbox center"><div class="fig">Kode penyelesaian</div><div class="mono" style="font-size:1.6rem;font-weight:600;letter-spacing:.1em">' + code + '</div></div>' +
              '<form id="cf" style="margin-top:16px"><div class="field"><label for="c-code">Masukkan kode</label><input id="c-code" required data-pattern="^' + code + '$" data-pattern-msg="Kode tidak cocok. Periksa lagi huruf dan angkanya." autocomplete="off" style="text-transform:uppercase"></div><div class="modal-actions"><button class="btn btn-primary">Klaim ' + (reward(sv.menit) + level().bonus) + " poin</button></div></form>"
            : '<span class="badge bad">Tidak lolos uji perhatian</span><h3 style="margin-top:12px">Poin tidak diberikan</h3><p class="muted">Pertanyaan nomor 3 meminta jawaban "Setuju". Responin menjaga kualitas data peneliti, jadi survei ini tidak bisa diulang.</p><div class="modal-actions"><button class="btn btn-primary" data-close>Mengerti</button></div>';
          if (!lulus) { S.done[sv.id] = { at: new Date().toISOString(), lulus: false }; save(); render(); return; }
          const cf = $("#cf", m);
          $("#c-code", m).addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase(); });
          Kit.form(cf, () => {
            const pts = reward(sv.menit) + level().bonus;
            S.done[sv.id] = { at: new Date().toISOString(), lulus: true };
            addPoin(pts, "Mengisi: " + sv.judul);
            Kit.track("CompleteSurvey", { minutes: sv.menit });
            close(); Kit.toast("+" + pts + " poin masuk ke saldomu"); render();
          });
        }
      };
      draw();
    });
  }

  /* ---------- Tampilan ---------- */
  const view = () => $("#view");
  const TITLES = { beranda: "Beranda", survei: "Isi survei", pasang: "Pasang survei", surveiku: "Surveiku", poin: "Poin & level", profil: "Profil" };
  let current = "beranda", feedMode = "cocok";
  function render() {
    const lv = level();
    $("#title").textContent = TITLES[current];
    $("#sub").textContent = S.profile.nama + " · level " + lv.nama;
    $("#poin-pill").innerHTML = I("coins", "ico-sm") + " " + Kit.num(S.poin) + " poin";
    const open = allSurveys().filter((s) => !s.own && !S.done[s.id] && !eligible(s.k, S.profile)).length;
    $("#dot-survei").textContent = open; $("#dot-survei").classList.toggle("hidden", !open);
    $("#side-foot").innerHTML = '<div class="plan-card"><b>Butuh cepat?</b><span class="muted">Paket mulai ' + rp(RHarga.hitung({ target: (C.paket || [{ responden: 50 }])[0].responden }).total) + '.</span><button class="btn btn-accent btn-sm btn-block" style="margin-top:10px" data-view="pasang">Pasang survei</button></div>';
    ({ beranda: vBeranda, survei: vSurvei, pasang: vPasang, surveiku: vSurveiku, poin: vPoin, profil: vProfil })[current]();
    Kit.hydrateIcons(view());
  }
  function surveyCard(s) {
    const why = eligible(s.k, S.profile), d = S.done[s.id];
    return '<article class="card survey crop"><div class="fig">' + esc(s.peneliti) + '</div><h3>' + esc(s.judul) + '</h3><div class="meta"><span>' + I("clock", "ico-sm") + " " + s.menit + ' menit</span><span>' + I("coins", "ico-sm") + " +" + (reward(s.menit) + level().bonus) + " poin</span>" + (s.sisa ? "<span>" + I("calendar", "ico-sm") + " tutup " + s.sisa + " hari lagi</span>" : "") + "</div>" + chips(s.k) +
      (d ? '<span class="badge ' + (d.lulus ? "ok" : "bad") + '" style="justify-self:start">' + (d.lulus ? "Sudah diisi" : "Tidak lolos uji perhatian") + "</span>" : why ? '<span class="badge mute" style="justify-self:start">' + I("lock", "ico-sm") + " " + esc(why) + "</span>" : '<button class="btn btn-primary" data-fill="' + s.id + '">Isi survei</button>') + "</article>";
  }
  function vBeranda() {
    const lv = level(), list = allSurveys().filter((s) => !s.own && !S.done[s.id] && !eligible(s.k, S.profile));
    const mine = S.mine.slice(0, 3);
    view().innerHTML = '<div class="stack"><section class="blueprint wallet crop"><div><div class="fig" style="color:#cbd5e1">Saldo poin</div><div class="big">' + Kit.num(S.poin) + '</div><div class="small" style="color:#cbd5e1;margin-top:6px">Cukup untuk ' + Kit.num(Math.floor(S.poin)) + " responden survei ≤5 menit</div></div>" +
      '<div class="stack" style="gap:8px;min-width:220px"><span class="lv" style="color:#fde68a">' + I("crown", "ico-sm") + " Level " + lv.nama + "</span>" + (lv.next ? '<div class="small" style="color:#cbd5e1">' + lv.n + " / " + lv.next + ' survei menuju level berikutnya</div><div class="bar" style="background:rgba(255,255,255,.15);border-color:transparent"><span style="width:' + (lv.n / lv.next * 100) + '%;background:#fbbf24"></span></div>' : '<div class="small" style="color:#cbd5e1">Bonus +1 poin di setiap survei</div>') + "</div></section>" +
      '<div class="split even"><section class="stack" style="gap:12px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Cocok untukmu</h3><button class="btn btn-ghost btn-sm" data-view="survei">Lihat semua</button></div>' + (list.length ? list.slice(0, 2).map(surveyCard).join("") : '<div class="empty">' + I("clipboard") + "<p>Semua survei yang cocok sudah kamu isi.</p></div>") + "</section>" +
      '<section class="stack" style="gap:12px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Surveiku</h3><button class="btn btn-primary btn-sm" data-view="pasang">' + I("plus", "ico-sm") + " Pasang</button></div>" +
      (mine.length ? mine.map((m) => '<div class="row-item" style="display:grid;gap:6px">' + stBadge(m).replace('class="badge', 'style="justify-self:start" class="badge') + '<div class="title">' + esc(m.judul) + '</div><div class="small muted">' + Kit.num(m.masuk || 0) + " / " + Kit.num(m.target) + ' responden</div><div class="bar"><span style="width:' + Math.min(100, (m.masuk || 0) / m.target * 100) + '%"></span></div></div>').join("") : '<div class="empty">' + I("file") + "<p>Belum ada survei yang kamu pasang.</p></div>") + "</section></div></div>";
  }
  function vSurvei() {
    const all = allSurveys().filter((s) => !s.own);
    const list = feedMode === "cocok" ? all.filter((s) => !eligible(s.k, S.profile) && !S.done[s.id]) : all;
    view().innerHTML = '<div class="view-head"><div><h2>Survei tersedia</h2><p>Isi dengan jujur. Setiap survei memuat satu pertanyaan penguji perhatian.</p></div><div class="seg" role="group" aria-label="Saring survei"><button data-feed="cocok" aria-pressed="' + (feedMode === "cocok") + '">Cocok untukku</button><button data-feed="semua" aria-pressed="' + (feedMode === "semua") + '">Semua</button></div></div>' +
      (list.length ? '<div class="feed">' + list.map(surveyCard).join("") + "</div>" : '<div class="empty">' + I("clipboard") + "<p>Belum ada survei baru yang cocok. Cek lagi besok.</p></div>");
  }

  /* ---------- Pasang survei ---------- */
  let wz = 1, draft = {};
  function stBadge(m) { const map = { menunggu: ["Menunggu pembayaran", "warn"], aktif: ["Aktif", "ok"], selesai: ["Selesai", "mute"] }; return '<span class="badge ' + map[m.status][1] + '">' + map[m.status][0] + "</span>"; }
  function filtersOf(k) { return (k.gender ? 1 : 0) + (k.prov.length ? 1 : 0) + (k.status.length ? 1 : 0) + (k.rumpun.length ? 1 : 0); }
  function priceOf(d) {
    const k = d.k || { gender: "", prov: [], status: [], rumpun: [] };
    const kilat = d.deadline ? (new Date(d.deadline) - new Date(Kit.isoDate())) / 864e5 <= 3 : false;
    return RHarga.hitung({ target: d.target || 0, filters: filtersOf(k), kilat });
  }
  function priceBox() {
    const h = priceOf(draft), pts = (draft.target || 0) * reward(draft.menit || 5);
    return '<div class="blueprint price-box crop"><div class="fig" style="color:#cbd5e1">Ringkasan biaya</div><div class="total">' + (draft.target ? rp(h.total) : "—") + '</div><div class="small" style="color:#cbd5e1;margin-bottom:10px">atau ' + (draft.target ? Kit.num(pts) + " poin" : "—") + " (saldo " + Kit.num(S.poin) + ")</div>" +
      '<div class="line"><span>Responden</span><span>' + Kit.num(h.target) + '</span></div><div class="line"><span>Filter kriteria</span><span>' + h.filters + ' kategori</span></div><div class="line"><span>Kilat</span><span>' + (h.kilat ? rp(h.kilat) : "-") + '</span></div><div class="line"><span>Diskon</span><span>' + (h.diskonPct ? h.diskonPct + "%" : "-") + "</span></div></div>";
  }
  function checks(name, items, sel) { return '<div class="choice-grid" style="max-height:230px;overflow:auto;padding:2px">' + items.map((x) => '<label class="choice"><input type="checkbox" name="' + name + '" value="' + esc(x) + '"' + ((sel || []).includes(x) ? " checked" : "") + "> " + esc(x) + "</label>").join("") + "</div>"; }
  function vPasang() {
    const steps = ["Detail", "Kriteria", "Target", "Bayar"];
    let body = "";
    if (wz === 1) body = '<form id="wf" class="card crop"><h3>Detail kuesioner</h3>' +
      '<div class="field"><label for="w-judul">Judul penelitian</label><input id="w-judul" name="judul" required minlength="15" maxlength="150" placeholder="Pengaruh ... terhadap ..."></div>' +
      '<div class="field"><label for="w-link">Link kuesioner</label><input id="w-link" name="link" data-type="url" data-hosts="' + LINK_HOSTS + '" required placeholder="https://forms.gle/..."><span class="hint">Google Form, Microsoft Forms, Typeform, atau SurveyMonkey.</span></div>' +
      '<div class="field-row"><div class="field"><label for="w-menit">Perkiraan durasi</label><div class="input-group"><input id="w-menit" name="menit" data-type="int" required min="1" max="30"><span class="addon">menit</span></div><span class="hint">Maksimal 30 menit.</span></div>' +
      '<div class="field"><label for="w-desk">Pesan untuk responden</label><textarea id="w-desk" name="desk" maxlength="200" style="min-height:46px" placeholder="Opsional"></textarea></div></div>' +
      '<div class="btn-row"><button class="btn btn-primary">Lanjut ' + I("arrowRight") + "</button></div></form>";
    if (wz === 2) body = '<form id="wf" class="card crop"><h3>Kriteria responden</h3>' +
      '<div class="field-row three"><div class="field"><label for="w-umin">Usia minimal</label><input id="w-umin" name="usiaMin" data-type="int" required min="15" max="70" value="17"></div><div class="field"><label for="w-umax">Usia maksimal</label><input id="w-umax" name="usiaMax" data-type="int" required min="15" max="70" value="60" data-gte="#w-umin"></div>' +
      '<div class="field"><label for="w-gender">Jenis kelamin</label><select id="w-gender" name="gender"><option value="">Semua</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div></div>' +
      '<fieldset class="field" style="border:0;padding:0"><legend class="label">Provinsi <span class="hint">(kosongkan = semua)</span></legend>' + checks("prov", PROV) + "</fieldset>" +
      '<fieldset class="field" style="border:0;padding:0"><legend class="label">Status <span class="hint">(kosongkan = semua)</span></legend>' + checks("status", STATUS) + "</fieldset>" +
      '<fieldset class="field" style="border:0;padding:0"><legend class="label">Rumpun ilmu <span class="hint">(khusus mahasiswa, kosongkan = semua)</span></legend>' + checks("rumpun", RUMPUN) + "</fieldset>" +
      '<div class="btn-row"><button type="button" class="btn btn-ghost" data-wz="1">' + I("arrowLeft") + ' Kembali</button><button class="btn btn-primary">Lanjut ' + I("arrowRight") + "</button></div></form>";
    if (wz === 3) body = '<form id="wf" class="card crop"><h3>Target dan tenggat</h3>' +
      '<div class="field-row"><div class="field"><label for="w-target">Jumlah responden</label><div class="input-group"><input id="w-target" name="target" data-type="int" required min="10" max="1000"><span class="addon">orang</span></div><span class="hint">Minimal 10, maksimal 1.000.</span></div>' +
      '<div class="field"><label for="w-deadline">Tenggat</label><input id="w-deadline" name="deadline" type="date" data-type="date" required data-min-date="today+2" data-max-date="today+60"><span class="hint">Tenggat 3 hari atau kurang dikenai biaya kilat.</span></div></div>' +
      '<div class="btn-row"><button type="button" class="btn btn-ghost" data-wz="2">' + I("arrowLeft") + ' Kembali</button><button class="btn btn-primary">Lanjut ' + I("arrowRight") + "</button></div></form>";
    if (wz === 4) {
      const h = priceOf(draft), pts = draft.target * reward(draft.menit), cukup = S.poin >= pts;
      body = '<form id="wf" class="card crop"><h3>Cara bayar</h3><div class="stack" style="gap:10px">' +
        '<label class="choice" style="align-items:flex-start"><input type="radio" name="bayar" value="paket" checked><span><b>Paket berbayar · ' + rp(h.total) + '</b><br><span class="small muted">Tim menyebarkan ke responden yang sesuai dan melaporkan perkembangan lewat WhatsApp.</span></span></label>' +
        '<label class="choice" style="align-items:flex-start' + (cukup ? "" : ";opacity:.6") + '"><input type="radio" name="bayar" value="poin"' + (cukup ? "" : " disabled") + "><span><b>Pakai poin · " + Kit.num(pts) + ' poin</b><br><span class="small muted">' + (cukup ? "Survei langsung tampil untuk responden yang cocok." : "Saldo kurang " + Kit.num(pts - S.poin) + " poin. Isi survei teman untuk menambah poin.") + "</span></span></label></div>" +
        '<div class="qbox" style="margin:16px 0"><b>' + esc(draft.judul) + '</b><div class="small muted" style="margin:4px 0 8px">' + draft.menit + " menit · " + Kit.num(draft.target) + " responden · tenggat " + Kit.date(draft.deadline) + "</div>" + chips(draft.k) + "</div>" +
        '<label class="choice" style="margin-bottom:16px"><input type="checkbox" required name="ok"> Kuesioner saya sudah memuat kode penyelesaian di halaman terakhir dan tidak meminta data sensitif.</label>' +
        '<div class="btn-row"><button type="button" class="btn btn-ghost" data-wz="3">' + I("arrowLeft") + ' Kembali</button><button class="btn btn-accent btn-lg">Kirim survei</button></div></form>';
    }
    view().innerHTML = '<div class="wizard"><ol class="steps">' + steps.map((s, i) => '<li class="' + (i + 1 < wz ? "done" : i + 1 === wz ? "on" : "") + '">' + s + "</li>").join("") + '</ol><div class="wiz-grid"><div>' + body + "</div><aside>" + priceBox() + "</aside></div></div>";
    const f = $("#wf");
    if (wz === 1) Kit.fill(f, draft);
    if (wz === 2 && draft.k) Kit.fill(f, { usiaMin: draft.k.usia[0], usiaMax: draft.k.usia[1], gender: draft.k.gender, prov: draft.k.prov, status: draft.k.status, rumpun: draft.k.rumpun });
    if (wz === 3) Kit.fill(f, { target: draft.target, deadline: draft.deadline });
    const live = () => { if (wz === 3) { const t = Kit.val($("#w-target")); draft.target = Kit.check($("#w-target")) ? 0 : t; draft.deadline = $("#w-deadline").value; } if (wz === 2) { const d = Kit.formData(f); draft.k = { usia: [d.usiaMin || 17, d.usiaMax || 60], gender: d.gender, prov: d.prov, status: d.status, rumpun: d.rumpun }; } $("aside", view()).innerHTML = priceBox(); };
    f.addEventListener("input", live); f.addEventListener("change", live);
    Kit.form(f, (d) => {
      if (wz === 1) { Object.assign(draft, { judul: d.judul, link: d.link, menit: d.menit, desk: d.desk }); wz = 2; }
      else if (wz === 2) { draft.k = { usia: [d.usiaMin, d.usiaMax], gender: d.gender, prov: d.prov, status: d.status, rumpun: d.rumpun }; wz = 3; }
      else if (wz === 3) { draft.target = d.target; draft.deadline = d.deadline; wz = 4; }
      else return submitSurvey(d.bayar);
      render(); window.scrollTo({ top: 0 });
    });
  }
  function submitSurvey(bayar) {
    const h = priceOf(draft), pts = draft.target * reward(draft.menit);
    const m = Object.assign({ id: "m" + Kit.uid(), at: new Date().toISOString(), masuk: 0, harga: h.total, bayar }, draft);
    if (bayar === "poin") {
      if (S.poin < pts) { Kit.toast("Poin tidak cukup"); return; }
      addPoin(-pts, "Pasang survei: " + draft.judul);
      m.status = "aktif"; m.publik = true; m.poin = pts;
      Kit.track("PostSurvey", { method: "poin" });
      Kit.toast("Survei aktif dan tampil untuk responden yang cocok");
    } else {
      m.status = "menunggu";
      waBayar(m);
    }
    S.mine.unshift(m); save(); draft = {}; wz = 1;
    location.hash = "surveiku";
  }
  function waBayar(m) {
    const k = m.k;
    Kit.openWa("Halo Responin, saya ingin memasang survei berbayar.\n\nJudul: " + m.judul + "\nLink: " + m.link + "\nDurasi: " + m.menit + " menit\nTarget: " + m.target + " responden\nTenggat: " + Kit.date(m.deadline) +
      "\nKriteria: usia " + k.usia[0] + "–" + k.usia[1] + (k.gender ? ", " + GENDER[k.gender] : "") + (k.prov.length ? ", " + k.prov.join("/") : "") + (k.status.length ? ", " + k.status.join("/") : "") + (k.rumpun.length ? ", " + k.rumpun.join("/") : "") +
      "\nTotal: " + rp(m.harga) + "\n\nNama: " + S.profile.nama + (S.profile.kampus ? " (" + S.profile.kampus + ")" : ""), "InitiateCheckout", { value: m.harga, currency: "IDR", plan: "Survei " + m.target });
  }
  function vSurveiku() {
    view().innerHTML = '<div class="view-head"><div><h2>Survei yang kamu pasang</h2><p>Perbarui jumlah respon masuk untuk memantau target.</p></div><button class="btn btn-primary" data-view="pasang">' + I("plus") + " Pasang survei</button></div>" +
      (S.mine.length ? '<div class="feed">' + S.mine.map((m) => '<article class="card survey crop"><div style="display:flex;justify-content:space-between;gap:8px">' + stBadge(m) + '<span class="fig">' + (m.bayar === "poin" ? Kit.num(m.poin) + " poin" : rp(m.harga)) + "</span></div><h3>" + esc(m.judul) + '</h3><div class="meta"><span>' + I("clock", "ico-sm") + " " + m.menit + " menit</span><span>" + I("calendar", "ico-sm") + " tenggat " + Kit.date(m.deadline) + "</span></div>" + chips(m.k) +
        '<div><div class="small" style="display:flex;justify-content:space-between"><span>Respon masuk</span><b>' + Kit.num(m.masuk || 0) + " / " + Kit.num(m.target) + '</b></div><div class="bar" style="margin-top:6px"><span style="width:' + Math.min(100, (m.masuk || 0) / m.target * 100) + '%"></span></div></div>' +
        '<div class="btn-row">' + (m.status === "menunggu" ? '<button class="btn btn-wa btn-sm" data-pay="' + m.id + '">' + I("chat", "ico-sm") + " Konfirmasi bayar</button>" : "") + (m.status !== "selesai" ? '<button class="btn btn-ghost btn-sm" data-upd="' + m.id + '">' + I("edit", "ico-sm") + ' Perbarui respon</button><button class="btn btn-ghost btn-sm" data-share="' + m.id + '">' + I("send", "ico-sm") + " Ajak teman</button>" : "") + '<button class="btn btn-ghost btn-sm btn-icon" data-del="' + m.id + '" aria-label="Hapus">' + I("trash", "ico-sm") + "</button></div></article>").join("") + "</div>"
        : '<div class="empty">' + I("file") + "<p>Belum ada survei.</p></div>");
  }
  function vPoin() {
    const lv = level();
    view().innerHTML = '<div class="split"><section class="stack"><div class="kpis three"><div class="kpi"><div class="k-label">Saldo</div><div class="k-val">' + Kit.num(S.poin) + '</div></div><div class="kpi"><div class="k-label">Survei diisi</div><div class="k-val">' + lv.n + '</div></div><div class="kpi"><div class="k-label">Level</div><div class="k-val">' + lv.nama + "</div></div></div>" +
      (S.history.length ? '<div class="table-wrap"><table class="rtable"><thead><tr><th>Tanggal</th><th>Keterangan</th><th class="num">Poin</th></tr></thead><tbody>' + S.history.map((h) => '<tr><td data-label="Tanggal">' + Kit.date(h.at.slice(0, 10)) + '</td><td class="td-main" data-label="Keterangan">' + esc(h.note) + '</td><td class="num" data-label="Poin" style="color:' + (h.d >= 0 ? "var(--ok)" : "var(--bad)") + ';font-weight:700">' + (h.d >= 0 ? "+" : "") + h.d + "</td></tr>").join("") + "</tbody></table></div>" : "") + "</section>" +
      '<aside class="card crop"><h3>Tangga level</h3><div class="stack" style="gap:10px">' + [["Perunggu", "0–4 survei", "Poin standar"], ["Perak", "5–14 survei", "Prioritas survei baru"], ["Emas", "15+ survei", "+1 poin di setiap survei"]].map((x) => '<div class="row-item' + (x[0] === lv.nama ? '" style="border-color:var(--accent);background:#fffbeb' : "") + '"><div class="grow"><div class="title">' + x[0] + '</div><div class="small muted">' + x[1] + " · " + x[2] + "</div></div>" + (x[0] === lv.nama ? '<span class="badge warn">Kamu</span>' : "") + "</div>").join("") + '</div><p class="small muted" style="margin-top:14px">Poin per survei: 1 (≤5 menit), 2 (≤10 menit), 3 (>10 menit).</p></aside></div>';
  }
  function vProfil() {
    view().innerHTML = '<div style="max-width:860px">' + profilForm("pf2") + "</div>";
    bindProfil($("#pf2"), (d) => { S.profile = d; save(); Kit.toast("Profil disimpan"); render(); });
  }

  function onClick(e) {
    const t = (sel) => e.target.closest(sel);
    let b;
    if ((b = t("[data-fill]"))) return fillModal(allSurveys().find((s) => s.id === b.dataset.fill));
    if ((b = t("[data-feed]"))) { feedMode = b.dataset.feed; return render(); }
    if ((b = t("[data-wz]"))) { wz = Number(b.dataset.wz); return render(); }
    const m = (b = t("[data-pay],[data-upd],[data-share],[data-del]")) && S.mine.find((x) => x.id === (b.dataset.pay || b.dataset.upd || b.dataset.share || b.dataset.del));
    if (!m) return;
    if (b.dataset.pay) waBayar(m);
    if (b.dataset.share) Kit.copy("Halo! Aku butuh responden untuk penelitian \"" + m.judul + "\" (" + m.menit + " menit). Bantu isi ya:\n" + m.link + "\nTerima kasih banyak!");
    if (b.dataset.del && confirm("Hapus survei ini dari daftar?")) { S.mine = S.mine.filter((x) => x !== m); save(); render(); }
    if (b.dataset.upd) {
      Kit.modal('<h3>Perbarui respon masuk</h3><form id="uf"><div class="field"><label for="u-masuk">Jumlah respon di formulirmu</label><div class="input-group"><input id="u-masuk" name="masuk" data-type="int" required min="0" max="' + m.target * 2 + '"><span class="addon">dari ' + m.target + '</span></div></div><div class="modal-actions"><button type="button" class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary">Simpan</button></div></form>', (box, close) => {
        const f = $("#uf", box); Kit.fill(f, { masuk: m.masuk || 0 });
        Kit.form(f, (d) => { m.masuk = d.masuk; if (m.masuk >= m.target) { m.status = "selesai"; Kit.toast("Target tercapai!"); } save(); close(); render(); });
      });
    }
  }

  let navReady = false;
  function start() {
    if (!S.profile) return onboarding();
    $("#shell").classList.remove("hidden");
    if (!navReady) { navReady = true; $("#shell").addEventListener("click", onClick); Kit.nav(Object.keys(TITLES), (v) => { current = v; render(); }); }
    else render();
  }
  document.addEventListener("DOMContentLoaded", start);
})();
