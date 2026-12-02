/* BeresKos: aplikasi pelanggan (data di localStorage "bereskos_v2").
   Daftar → jadwal mingguan otomatis → catat berat cucian → tagihan mingguan + tambahan
   → lewati minggu → kumpulkan kamar segedung untuk aktivasi. Konfirmasi tetap lewat WhatsApp tim. */
(function () {
  const C = window.CONFIG || {};
  const T = Object.assign({ setrika: 15000, ekspres: 10000, perKgLebih: 7000 }, C.tambahan || {});
  const DISC = C.diskonEmpatMinggu || 10, BONUS = C.bonusAjak || 5000, MIN = C.minKamar || 5;
  const { $, $$, esc, rp } = Kit;
  const I = Kit.icon;
  const db = Kit.store("bereskos_v2");
  let S = db.get(null) || { m: null, status: "menunggu", skip: [], kg: {}, addon: {}, paid: {}, gedung: [] };
  const save = () => db.set(S);
  const WAKTU = ["Pagi (08.00–11.00)", "Siang (11.00–14.00)", "Sore (15.00–18.00)"];
  const iso = (d) => Kit.isoDate(d);
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const thisMon = () => iso(Beres.mondayOf(new Date()));
  const pk = () => Beres.paketById(S.m.paket);
  const weekIdx = (mon) => Math.round((new Date(mon) - new Date(S.m.mulai)) / (7 * 864e5));

  function nextMondays(n) { const out = []; let m = addDays(thisMon(), 7); for (let i = 0; i < n; i++) { out.push(m); m = addDays(m, 7); } return out; }
  function weeks() {
    const out = [], last = addDays(thisMon(), 7);
    for (let m = S.m.mulai; m <= last && out.length < 52; m = addDays(m, 7)) out.push(m);
    return out;
  }
  function bill(mon) {
    const p = pk(), a = S.addon[mon] || {}, kg = S.kg[mon] || 0;
    const lebih = Math.max(0, Math.ceil(kg - p.kg));
    const items = [["Paket " + p.nama, p.harga]];
    if (a.setrika && p.id !== "plus") items.push(["Setrika", T.setrika]);
    if (a.ekspres) items.push(["Ekspres", T.ekspres]);
    if (lebih) items.push(["Lebih " + lebih + " kg", lebih * T.perKgLebih]);
    if (S.m.undangan && mon === S.m.mulai) items.push(["Potongan kode undangan", -BONUS]);
    return { items, total: items.reduce((s, x) => s + x[1], 0), lebih };
  }
  const unpaid = () => weeks().filter((w) => !S.skip.includes(w) && !S.paid[w] && w <= thisMon());

  /* ---------- Pendaftaran ---------- */
  function onboarding() {
    $("#shell").classList.add("hidden");
    const el = $("#onb"); el.classList.remove("hidden");
    const q = new URLSearchParams(location.search);
    const pkg = Beres.paket(), sel = q.get("paket") || "reguler";
    el.innerHTML = '<a class="logo" href="./" style="margin-bottom:24px"><span class="logo-mark">' + I("sparkle") + '</span>BeresKos</a><h1 style="font-size:clamp(2rem,5vw,2.8rem)">Atur langgananmu</h1><p class="muted">Layanan di ' + esc(C.area || "") + ". Tim akan mengonfirmasi lewat WhatsApp sebelum jadwal pertama.</p>" +
      '<form id="jf" class="card"><fieldset style="border:0;padding:0;margin:0 0 16px"><legend class="label" style="font-weight:800;margin-bottom:8px">Pilih paket</legend><div class="plan-pick">' +
      pkg.map((p) => '<label class="choice"><input type="radio" name="paket" value="' + p.id + '"' + (p.id === sel ? " checked" : "") + "><b>" + esc(p.nama) + "</b><span>" + rp(p.harga) + '/minggu</span><span class="small muted">' + p.kg + " kg · bersih " + esc(p.bersih.toLowerCase()) + "</span></label>").join("") + "</div></fieldset>" +
      '<div class="field-row"><div class="field"><label for="j-nama">Nama</label><input id="j-nama" name="nama" data-type="name" required maxlength="50" autocomplete="name"></div><div class="field"><label for="j-wa">WhatsApp</label><input id="j-wa" name="wa" data-type="phone" required placeholder="0812xxxxxxxx"></div></div>' +
      '<div class="field-row"><div class="field"><label for="j-kos">Nama kos/gedung</label><input id="j-kos" name="kos" required minlength="3" maxlength="40" placeholder="Kos Melati"></div><div class="field"><label for="j-kamar">Nomor kamar</label><input id="j-kamar" name="kamar" required maxlength="6" data-pattern="^[A-Za-z0-9-]{1,6}$" data-pattern-msg="Huruf, angka, atau tanda hubung, maks. 6." placeholder="A3"></div></div>' +
      '<div class="field"><label for="j-alamat">Alamat kos</label><input id="j-alamat" name="alamat" required minlength="10" maxlength="120" placeholder="Jl. Banjarsari No. 21, Tembalang"></div>' +
      '<div class="field-row three"><div class="field"><label for="j-mulai">Mulai minggu</label><select id="j-mulai" name="mulai" required>' + nextMondays(4).map((m) => '<option value="' + m + '">Senin, ' + Kit.date(m, { day: "numeric", month: "long" }) + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="j-waktu">Waktu bersih kamar</label><select id="j-waktu" name="waktu">' + WAKTU.map((w) => "<option>" + w + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="j-kode">Kode undangan</label><input id="j-kode" name="undangan" maxlength="7" data-pattern="^BK-[A-Z0-9]{4}$" data-pattern-msg="Format kode BK-XXXX." placeholder="opsional" style="text-transform:uppercase"><span class="hint">Potongan ' + rp(BONUS) + " minggu pertama.</span></div></div>" +
      '<label class="choice" style="margin-bottom:16px"><input type="checkbox" name="setuju" required> Saya setuju cucian ditimbang saat dijemput dan kelebihan berat ditagih ' + rp(T.perKgLebih) + "/kg.</label>" +
      '<button class="btn btn-primary btn-lg">Kirim permintaan langganan</button></form>';
    const f = $("#jf");
    $("#j-kode").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase(); });
    Kit.form(f, (d) => {
      delete d.setuju;
      d.kamar = d.kamar.toUpperCase();
      d.kode = "BK-" + Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, "X").padEnd(4, "7");
      S.m = d; S.status = "menunggu"; S.gedung = [{ kamar: d.kamar, nama: d.nama }]; save();
      requestWa();
      Kit.track("CompleteRegistration", { plan: d.paket, value: pk().harga, currency: "IDR" });
      el.classList.add("hidden"); start();
    });
  }
  function requestWa() {
    const m = S.m, p = pk();
    Kit.openWa("Halo BeresKos, saya ingin berlangganan.\n\nPaket: " + p.nama + " (" + rp(p.harga) + "/minggu)\nNama: " + m.nama + "\nKos: " + m.kos + ", kamar " + m.kamar + "\nAlamat: " + m.alamat + "\nMulai: Senin, " + Kit.date(m.mulai) + "\nWaktu bersih: " + m.waktu + (m.undangan ? "\nKode undangan: " + m.undangan : ""), "InitiateCheckout", { plan: p.nama, value: p.harga, currency: "IDR" });
  }

  /* ---------- Tampilan ---------- */
  const view = () => $("#view");
  const TITLES = { jadwal: "Jadwal", cucian: "Cucian", tagihan: "Tagihan", gedung: "Gedung kos", akun: "Akun & paket" };
  let current = "jadwal";
  function render() {
    $("#title").textContent = TITLES[current];
    $("#sub").textContent = S.m.kos + " · kamar " + S.m.kamar + " · paket " + pk().nama;
    const pill = $("#status-pill");
    pill.className = "badge " + (S.status === "aktif" ? "ok" : "warn"); pill.textContent = S.status === "aktif" ? "Aktif" : "Menunggu konfirmasi";
    const n = unpaid().length; $("#dot-tagihan").textContent = n; $("#dot-tagihan").classList.toggle("hidden", !n);
    $("#side-foot").innerHTML = '<div class="plan-card"><b>Ajak teman sekos</b><span class="muted">Kode kamu <b class="mono">' + esc(S.m.kode) + "</b>. Teman hemat " + rp(BONUS) + '.</span><button class="btn btn-primary btn-sm btn-block" style="margin-top:10px" data-act="invite">' + I("send", "ico-sm") + " Bagikan kode</button></div>";
    ({ jadwal: vJadwal, cucian: vCucian, tagihan: vTagihan, gedung: vGedung, akun: vAkun })[current]();
    Kit.hydrateIcons(view());
  }
  function nextActivity() {
    const now = new Date(); now.setHours(0, 0, 0, 0);
    for (let i = 0; i < 21; i++) {
      const d = new Date(now); d.setDate(now.getDate() + i);
      const mon = iso(Beres.mondayOf(d));
      if (mon < S.m.mulai || S.skip.includes(mon)) continue;
      const k = Beres.kegiatan(d.getDay(), weekIdx(mon), pk());
      if (k) return { d, k, i };
    }
    return null;
  }
  function vJadwal() {
    const nx = nextActivity(), mon = thisMon();
    const started = mon >= S.m.mulai;
    const upcoming = [0, 1, 2, 3].map((i) => addDays(started ? mon : S.m.mulai, i * 7));
    view().innerHTML = '<div class="stack">' + (S.status !== "aktif" ? '<div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;border-color:var(--accent)">' + I("clock") + '<div style="flex:1;min-width:200px"><b>Menunggu konfirmasi tim</b><div class="small muted">Gedungmu aktif setelah ' + MIN + " kamar ikut (" + S.gedung.length + '/' + MIN + ').</div></div><button class="btn btn-wa btn-sm" data-act="resend">' + I("chat", "ico-sm") + ' Kirim ulang</button><button class="btn btn-ghost btn-sm" data-act="confirmed">Sudah dikonfirmasi</button></div>' : "") +
      (nx ? '<section class="next-up"><div><div class="small muted">Berikutnya</div><div class="big">' + esc(nx.k.text) + '</div><div class="muted">' + (nx.i === 0 ? "Hari ini" : nx.i === 1 ? "Besok" : Beres.HARI[nx.d.getDay()] + ", " + Kit.date(iso(nx.d), { day: "numeric", month: "long" })) + (nx.k.ico === "broom" ? " · " + esc(S.m.waktu) : "") + "</div></div>" + I(nx.k.ico, "ico-lg") + "</section>" : "") +
      '<div class="split even"><section class="card"><h3>Minggu ' + (started ? "ini" : "pertama") + '</h3><div class="week">' + Beres.weekHtml(started ? new Date().getDay() : -1, weekIdx(started ? mon : S.m.mulai), pk()) + "</div>" +
      '<div class="timeline" style="margin-top:16px">' + [C.jadwal.jemput, C.jadwal.antar, C.jadwal.bersih].map((d) => { const k = Beres.kegiatan(d, weekIdx(started ? mon : S.m.mulai), pk()); if (!k) return ""; return '<div class="tl">' + I(k.ico) + "<div><b>" + Beres.HARI[d] + "</b><div class=\"small muted\">" + esc(k.text) + (k.ico === "broom" ? " · " + esc(S.m.waktu) : "") + "</div></div></div>"; }).join("") + "</div></section>" +
      '<section class="card"><h3>Empat minggu ke depan</h3><div class="list">' + upcoming.map((w) => { const sk = S.skip.includes(w); return '<div class="row-item"><div class="grow"><div class="title">Minggu ' + Kit.date(w, { day: "numeric", month: "short" }) + "–" + Kit.date(addDays(w, 6), { day: "numeric", month: "short" }) + '</div><div class="small muted">' + (sk ? "Dilewati, tidak ditagih" : rp(bill(w).total)) + "</div></div>" +
        (w <= mon && started ? '<span class="badge mute">Berjalan</span>' : '<button class="btn ' + (sk ? "btn-soft" : "btn-ghost") + ' btn-sm" data-skip="' + w + '">' + (sk ? "Batalkan" : I("skip", "ico-sm") + " Lewati") + "</button>") + "</div>"; }).join("") + "</div></section></div></div>";
  }
  function vCucian() {
    const ws = weeks().filter((w) => w <= thisMon()).slice(-8), p = pk();
    const max = Math.max(p.kg * 1.5, ...ws.map((w) => S.kg[w] || 0));
    const cur = thisMon(), a = S.addon[addDays(cur, 7)] || {};
    view().innerHTML = '<div class="split"><section class="card"><h3>Berat cucian per minggu</h3><p class="small muted">Garis putus-putus = kuota ' + p.kg + " kg paket " + esc(p.nama) + ".</p>" +
      (ws.length ? '<div class="kgbars"><span class="q" style="bottom:' + (p.kg / max * 100) + '%"></span>' + ws.map((w) => { const kg = S.kg[w] || 0; return '<div class="col"><b>' + (kg ? String(kg).replace(".", ",") : "-") + '</b><span class="b' + (kg > p.kg ? " over" : "") + '" style="height:' + (kg / max * 100) + '%"></span>' + Kit.date(w, { day: "numeric", month: "short" }) + "</div>"; }).join("") + "</div>" : '<div class="empty">' + I("shirt") + "<p>Data muncul setelah minggu pertama dimulai.</p></div>") +
      '<form id="kf" style="margin-top:20px"><div class="field-row"><div class="field"><label for="c-week">Minggu</label><select id="c-week" name="week">' + (ws.length ? ws.slice().reverse().map((w) => '<option value="' + w + '">' + Kit.date(w, { day: "numeric", month: "long" }) + "</option>").join("") : '<option value="">Belum ada</option>') + "</select></div>" +
      '<div class="field"><label for="c-kg">Berat dari nota</label><div class="input-group"><input id="c-kg" name="kg" data-type="dec" required min="0.5" max="20" placeholder="4,5"><span class="addon">kg</span></div><span class="hint">0,5 sampai 20 kg.</span></div></div><button class="btn btn-primary"' + (ws.length ? "" : " disabled") + ">Simpan berat</button></form></section>" +
      '<section class="card"><h3>Tambahan minggu depan</h3><p class="small muted">Untuk minggu ' + Kit.date(addDays(cur, 7), { day: "numeric", month: "long" }) + ". Ubah paling lambat Minggu malam.</p>" +
      '<form id="af"><div class="stack" style="gap:10px">' + (p.id === "plus" ? '<div class="row-item">' + I("check") + '<div class="grow">Setrika sudah termasuk paket Plus</div></div>' : '<label class="choice"><input type="checkbox" name="setrika"' + (a.setrika ? " checked" : "") + "> Setrika · " + rp(T.setrika) + "</label>") +
      '<label class="choice"><input type="checkbox" name="ekspres"' + (a.ekspres ? " checked" : "") + "> Ekspres, antar Selasa · " + rp(T.ekspres) + "</label></div>" +
      '<button class="btn btn-soft btn-block" style="margin-top:14px">Simpan tambahan</button></form></section></div>';
    const kf = $("#kf");
    Kit.form(kf, (d) => { if (!d.week) return; S.kg[d.week] = Math.round(d.kg * 10) / 10; save(); const b = bill(d.week); Kit.toast(b.lebih ? "Lebih " + b.lebih + " kg, tambahan " + rp(b.lebih * T.perKgLebih) : "Masih dalam kuota"); render(); });
    $("#af").addEventListener("submit", (e) => {
      e.preventDefault();
      const w = addDays(cur, 7), d = { setrika: $("#af [name=setrika]") ? $("#af [name=setrika]").checked : false, ekspres: $("#af [name=ekspres]").checked };
      S.addon[w] = d; save();
      if (d.setrika || d.ekspres) Kit.openWa("Halo BeresKos, untuk minggu " + Kit.date(w) + " saya tambah: " + [d.setrika ? "setrika" : "", d.ekspres ? "ekspres" : ""].filter(Boolean).join(" dan ") + ".\nKamar " + S.m.kamar + ", " + S.m.kos + ".", "AddOn", { value: (d.setrika ? T.setrika : 0) + (d.ekspres ? T.ekspres : 0), currency: "IDR" });
      Kit.toast("Tambahan disimpan"); render();
    });
  }
  function vTagihan() {
    const ws = weeks().slice().reverse(), up = unpaid();
    const four = Math.round(pk().harga * 4 * (100 - DISC) / 100);
    view().innerHTML = '<div class="stack"><div class="kpis three">' +
      '<div class="kpi"><div class="k-label">' + I("alert", "ico-sm") + ' Belum dibayar</div><div class="k-val">' + rp(up.reduce((s, w) => s + bill(w).total, 0)) + '</div><div class="k-sub">' + up.length + " minggu</div></div>" +
      '<div class="kpi"><div class="k-label">' + I("receipt", "ico-sm") + ' Minggu depan</div><div class="k-val">' + rp(bill(addDays(thisMon(), 7)).total) + "</div></div>" +
      '<div class="kpi"><div class="k-label">' + I("gift", "ico-sm") + " Bayar 4 minggu</div><div class=\"k-val\">" + rp(four) + '</div><div class="k-sub">hemat ' + DISC + "%</div></div></div>" +
      '<div class="btn-row"><button class="btn btn-primary" data-act="pay4">' + I("wallet") + " Bayar 4 minggu " + rp(four) + "</button>" + (up.length ? '<button class="btn btn-wa" data-act="payall">' + I("chat") + " Konfirmasi bayar " + up.length + " minggu</button>" : "") + "</div>" +
      '<div class="table-wrap"><table class="rtable"><thead><tr><th>Minggu</th><th>Rincian</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>' +
      ws.map((w) => { const b = bill(w), sk = S.skip.includes(w); return '<tr><td class="td-main" data-label="Minggu">' + Kit.date(w, { day: "numeric", month: "short", year: "numeric" }) + '</td><td data-label="Rincian">' + (sk ? "Dilewati" : b.items.map((x) => esc(x[0])).join(", ")) + '</td><td class="num" data-label="Total">' + (sk ? "-" : rp(b.total)) + '</td><td data-label="Status">' + (sk ? '<span class="badge mute">Dilewati</span>' : S.paid[w] ? '<span class="badge ok">Lunas</span>' : w > thisMon() ? '<span class="badge">Akan datang</span>' : '<span class="badge warn">Belum bayar</span>') + "</td></tr>"; }).join("") + "</tbody></table></div></div>";
  }
  function vGedung() {
    const n = S.gedung.length, ok = n >= MIN;
    view().innerHTML = '<div class="split"><section class="card"><h3>Kamar yang ikut di ' + esc(S.m.kos) + '</h3><p class="small muted">Layanan gedung aktif setelah ' + MIN + " kamar ikut. Catat teman yang sudah daftar dengan kode kamu.</p>" +
      '<div style="display:flex;justify-content:space-between;font-weight:800"><span>' + n + " dari " + MIN + ' kamar</span><span>' + Math.min(100, Math.round(n / MIN * 100)) + '%</span></div><div class="bar" style="margin:8px 0 16px;height:14px"><span style="width:' + Math.min(100, n / MIN * 100) + '%"></span></div>' +
      '<div class="list">' + S.gedung.map((g, i) => '<div class="row-item"><span class="badge">' + esc(g.kamar) + '</span><div class="grow"><div class="title">' + esc(g.nama) + "</div></div>" + (i ? '<button class="btn btn-ghost btn-sm btn-icon" data-delg="' + i + '" aria-label="Hapus">' + I("trash", "ico-sm") + "</button>" : '<span class="small muted">Kamu</span>') + "</div>").join("") + "</div>" +
      '<form id="gf" class="field-row" style="margin-top:16px;align-items:end"><div class="field"><label for="g-kamar">Kamar teman</label><input id="g-kamar" name="kamar" required maxlength="6" data-pattern="^[A-Za-z0-9-]{1,6}$" data-pattern-msg="Huruf, angka, atau tanda hubung."></div><div class="field"><label for="g-nama">Nama teman</label><input id="g-nama" name="nama" data-type="name" required maxlength="40"></div><button class="btn btn-soft" style="margin-bottom:16px">' + I("plus") + " Tambah</button></form>" +
      (ok ? '<button class="btn btn-primary btn-block" data-act="activate">' + I("check") + " Ajukan aktivasi gedung</button>" : "") + "</section>" +
      '<section class="card"><h3>Ajak teman</h3><div class="center" style="padding:18px;border-radius:var(--radius-sm);background:var(--brand-soft)"><div class="small muted">Kode undangan kamu</div><div class="mono" style="font-size:2rem;font-weight:900;letter-spacing:.08em;color:var(--brand-ink)">' + esc(S.m.kode) + '</div><div class="small">Teman hemat ' + rp(BONUS) + " di minggu pertama.</div></div>" +
      '<div class="btn-row" style="margin-top:14px"><button class="btn btn-primary" data-act="invite">' + I("copy") + ' Salin ajakan</button><a class="btn btn-wa" target="_blank" rel="noopener" href="' + esc("https://wa.me/?text=" + encodeURIComponent(inviteText())) + '">' + I("chat") + " Kirim ke grup</a></div></section></div>";
    Kit.form($("#gf"), (d) => {
      d.kamar = d.kamar.toUpperCase();
      if (S.gedung.some((g) => g.kamar === d.kamar)) { Kit.showError($("#g-kamar"), "Kamar " + d.kamar + " sudah tercatat."); return; }
      S.gedung.push(d); save(); render();
    });
  }
  function inviteText() { return "Aku langganan BeresKos: cucian dijemput Senin, diantar Rabu, kamar dibersihkan Sabtu, mulai " + rp(Math.min(...Beres.paket().map((p) => p.harga))) + "/minggu. Gedung kita aktif kalau " + MIN + " kamar ikut. Pakai kodeku " + S.m.kode + " biar hemat " + rp(BONUS) + ":\n" + location.href.replace(/app\.html.*$/, ""); }
  function vAkun() {
    view().innerHTML = '<div class="split"><form id="pf" class="card"><h3>Ganti paket</h3><div class="plan-pick">' + Beres.paket().map((p) => '<label class="choice"><input type="radio" name="paket" value="' + p.id + '"' + (p.id === S.m.paket ? " checked" : "") + "><b>" + esc(p.nama) + "</b><span>" + rp(p.harga) + '/minggu</span><span class="small muted">' + p.kg + " kg · " + esc(p.bersih.toLowerCase()) + "</span></label>").join("") + '</div><div class="field" style="margin-top:16px"><label for="a-waktu">Waktu bersih kamar</label><select id="a-waktu" name="waktu">' + WAKTU.map((w) => "<option" + (w === S.m.waktu ? " selected" : "") + ">" + w + "</option>").join("") + '</select></div><button class="btn btn-primary">Simpan perubahan</button><p class="small muted" style="margin-top:10px">Perubahan berlaku mulai minggu depan dan dikonfirmasi tim.</p></form>' +
      '<section class="card"><h3>Data langganan</h3><div class="list"><div class="row-item"><span class="muted">Nama</span><b>' + esc(S.m.nama) + '</b></div><div class="row-item"><span class="muted">WhatsApp</span><b>0' + esc(String(S.m.wa).replace(/^62/, "")) + '</b></div><div class="row-item"><span class="muted">Alamat</span><b style="text-align:right">' + esc(S.m.alamat) + '</b></div><div class="row-item"><span class="muted">Mulai</span><b>' + Kit.date(S.m.mulai) + '</b></div></div><button class="btn btn-danger btn-block" style="margin-top:16px" data-act="stop">Berhenti langganan</button></section></div>';
    Kit.form($("#pf"), (d) => {
      const old = pk().nama; S.m.paket = d.paket; S.m.waktu = d.waktu; save();
      Kit.openWa("Halo BeresKos, saya ingin mengubah langganan mulai minggu depan.\nPaket: " + old + " → " + pk().nama + "\nWaktu bersih: " + d.waktu + "\nKamar " + S.m.kamar + ", " + S.m.kos, pk().harga > Beres.paket().find((p) => p.nama === old).harga ? "InitiateCheckout" : "Contact", { plan: pk().nama, value: pk().harga, currency: "IDR" });
      Kit.toast("Perubahan dikirim ke tim"); render();
    });
  }

  function onClick(e) {
    const g = (s) => e.target.closest(s);
    let b;
    if ((b = g("[data-skip]"))) {
      const w = b.dataset.skip;
      if (S.skip.includes(w)) S.skip = S.skip.filter((x) => x !== w);
      else {
        const month = w.slice(0, 7);
        if (S.skip.filter((x) => x.slice(0, 7) === month).length >= 2) { Kit.toast("Maksimal lewati 2 minggu per bulan"); return; }
        S.skip.push(w);
        Kit.openWa("Halo BeresKos, saya ingin melewati minggu " + Kit.date(w) + " (kamar " + S.m.kamar + ", " + S.m.kos + ").", "SkipWeek");
      }
      save(); return render();
    }
    if ((b = g("[data-delg]"))) { S.gedung.splice(Number(b.dataset.delg), 1); save(); return render(); }
    if (!(b = g("[data-act]"))) return;
    const up = unpaid();
    switch (b.dataset.act) {
      case "resend": requestWa(); break;
      case "confirmed": if (confirm("Tim sudah mengonfirmasi langgananmu lewat WhatsApp?")) { S.status = "aktif"; save(); render(); } break;
      case "invite": Kit.copy(inviteText()); Kit.track("ShareInvite"); break;
      case "activate": Kit.openWa("Halo BeresKos, gedung " + S.m.kos + " (" + S.m.alamat + ") sudah " + S.gedung.length + " kamar:\n" + S.gedung.map((x) => "- " + x.kamar + " " + x.nama).join("\n") + "\nMohon diaktifkan.", "Lead", { rooms: S.gedung.length }); break;
      case "pay4": { const v = Math.round(pk().harga * 4 * (100 - DISC) / 100); Kit.openWa("Halo BeresKos, saya ingin bayar 4 minggu sekaligus paket " + pk().nama + " (" + rp(v) + ", hemat " + DISC + "%). Kamar " + S.m.kamar + ", " + S.m.kos + ".", "Purchase", { value: v, currency: "IDR" }); break; }
      case "payall": {
        const v = up.reduce((s, w) => s + bill(w).total, 0);
        Kit.openWa("Halo BeresKos, saya sudah transfer " + rp(v) + " untuk " + up.length + " minggu (" + up.map((w) => Kit.date(w, { day: "numeric", month: "short" })).join(", ") + "). Kamar " + S.m.kamar + ", " + S.m.kos + ". Bukti transfer saya kirim di chat ini.", "Purchase", { value: v, currency: "IDR" });
        up.forEach((w) => { S.paid[w] = true; }); save(); render(); break;
      }
      case "stop": if (confirm("Kirim permintaan berhenti langganan ke tim?")) { Kit.openWa("Halo BeresKos, saya ingin berhenti langganan mulai minggu depan. Kamar " + S.m.kamar + ", " + S.m.kos + ".", "Cancel"); } break;
    }
  }

  let navReady = false;
  function start() {
    if (!S.m) return onboarding();
    $("#shell").classList.remove("hidden");
    if (!navReady) { navReady = true; $("#shell").addEventListener("click", onClick); Kit.nav(Object.keys(TITLES), (v) => { current = v; render(); }); }
    else render();
  }
  document.addEventListener("DOMContentLoaded", start);
})();
