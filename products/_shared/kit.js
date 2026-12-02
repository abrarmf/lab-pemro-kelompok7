/* Kit: fungsi bantu bersama untuk kelima produk.
   - Penyimpanan lokal (localStorage) yang aman dari error
   - Format rupiah dan tanggal
   - Tautan WhatsApp dengan sumber kunjungan (UTM) supaya konversi iklan bisa dilacak di Tahap 4-5
   - Pemasangan Meta Pixel dan Google Analytics 4 bila ID-nya diisi di config.js
*/
(function () {
  const cfg = () => window.CONFIG || {};

  const Kit = {
    store(key) {
      return {
        get(fallback) {
          try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
          } catch (e) { return fallback; }
        },
        set(value) {
          try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
        },
        clear() { try { localStorage.removeItem(key); } catch (e) {} }
      };
    },

    uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },

    rp(n) { return "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID"); },

    num(n) { return (Number(n) || 0).toLocaleString("id-ID"); },

    date(d, opts) {
      if (!d) return "-";
      const dt = typeof d === "string" ? new Date(d + (d.length === 10 ? "T00:00:00" : "")) : d;
      if (isNaN(dt)) return "-";
      return dt.toLocaleDateString("id-ID", opts || { day: "numeric", month: "short", year: "numeric" });
    },

    isoDate(d) {
      const dt = d || new Date();
      const p = (x) => String(x).padStart(2, "0");
      return dt.getFullYear() + "-" + p(dt.getMonth() + 1) + "-" + p(dt.getDate());
    },

    esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    },

    $(sel, root) { return (root || document).querySelector(sel); },
    $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); },

    toast(msg, ms) {
      const old = document.querySelector(".toast");
      if (old) old.remove();
      const el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      el.textContent = msg;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), ms || 2600);
    },

    async copy(text) {
      try { await navigator.clipboard.writeText(text); Kit.toast("Tersalin ke clipboard"); }
      catch (e) {
        const ta = document.createElement("textarea");
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); Kit.toast("Tersalin ke clipboard"); } catch (err) { Kit.toast("Gagal menyalin"); }
        ta.remove();
      }
    },

    download(filename, content, type) {
      const blob = new Blob([content], { type: type || "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },

    modal(html, onMount) {
      const back = document.createElement("div");
      back.className = "modal-backdrop";
      back.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + "</div>";
      const close = () => back.remove();
      back.addEventListener("click", (e) => { if (e.target === back || e.target.closest("[data-close]")) close(); });
      document.body.appendChild(back);
      if (onMount) onMount(back.querySelector(".modal"), close);
      const first = back.querySelector("input, select, textarea, button");
      if (first) first.focus();
      return close;
    },

    /* ---------- Sumber kunjungan (UTM) ---------- */
    captureUtm() {
      const q = new URLSearchParams(location.search);
      const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
      const found = {};
      keys.forEach((k) => { if (q.get(k)) found[k] = q.get(k); });
      if (Object.keys(found).length) {
        found.at = new Date().toISOString();
        Kit.store("kit_utm").set(found);
      }
    },
    source() {
      const u = Kit.store("kit_utm").get(null);
      if (!u) return "langsung";
      return [u.utm_source, u.utm_medium, u.utm_campaign].filter(Boolean).join(" / ");
    },

    /* ---------- Pelacakan iklan ---------- */
    initTracking() {
      if (cfg().metaPixelId) {
        /* Kode dasar Meta Pixel */
        !function (f, b, e, v, n, t, s) {
          if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
          if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
          t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
        }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
        window.fbq("init", cfg().metaPixelId);
        window.fbq("track", "PageView");
      }
      if (cfg().ga4Id) {
        const s = document.createElement("script");
        s.async = true;
        s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(cfg().ga4Id);
        document.head.appendChild(s);
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag("js", new Date());
        window.gtag("config", cfg().ga4Id);
      }
    },
    track(eventName, params) {
      const p = Object.assign({ product: cfg().product || "" }, params || {});
      try { if (window.fbq) window.fbq("track", eventName, p); } catch (e) {}
      try { if (window.gtag) window.gtag("event", eventName, p); } catch (e) {}
      const log = Kit.store("kit_events").get([]);
      log.push({ e: eventName, at: new Date().toISOString(), src: Kit.source() });
      Kit.store("kit_events").set(log.slice(-200));
    },

    /* ---------- WhatsApp ---------- */
    waNumber() { return String(cfg().waNumber || "").replace(/\D/g, ""); },
    waLink(text, number) {
      const n = String(number || Kit.waNumber()).replace(/\D/g, "").replace(/^0/, "62");
      return "https://wa.me/" + n + "?text=" + encodeURIComponent(text);
    },
    /* Membuka WhatsApp ke nomor tim produk. Sumber kunjungan ditambahkan di akhir pesan
       supaya tim bisa mencatat chat ini datang dari iklan atau kanal mana. */
    openWa(text, eventName, params) {
      if (!Kit.waNumber()) {
        Kit.toast("Nomor WhatsApp tim belum diisi di config.js");
        return false;
      }
      const msg = text + "\n\n(Sumber: " + Kit.source() + ")";
      Kit.track(eventName || "Contact", params);
      window.open(Kit.waLink(msg), "_blank", "noopener");
      return true;
    },
    /* Tombol dengan atribut data-wa="isi pesan" otomatis membuka WhatsApp tim */
    bindWaButtons() {
      document.addEventListener("click", (e) => {
        const el = e.target.closest("[data-wa]");
        if (!el) return;
        e.preventDefault();
        Kit.openWa(el.getAttribute("data-wa"), el.getAttribute("data-event") || "Lead", { cta: el.getAttribute("data-cta") || "" });
      });
    },

    /* ---------- Base64 URL-safe untuk data di tautan ---------- */
    encode(obj) {
      const bytes = new TextEncoder().encode(JSON.stringify(obj));
      let bin = "";
      bytes.forEach((b) => { bin += String.fromCharCode(b); });
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    },
    decode(str) {
      try {
        let s = String(str).trim().replace(/-/g, "+").replace(/_/g, "/");
        while (s.length % 4) s += "=";
        const bin = atob(s);
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
      } catch (e) { return null; }
    },

    /* Tahun berjalan di footer */
    fillYear() { Kit.$$("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); }); },

    /* ---------- Ikon SVG (garis, 24x24) ---------- */
    ICONS: {
      home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
      list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
      user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
      chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
      calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
      sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      minus: '<path d="M5 12h14"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      x: '<path d="M18 6 6 18M6 6l12 12"/>',
      link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
      wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
      box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12"/>',
      utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
      truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
      clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
      receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/>',
      chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
      copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
      download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
      upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
      trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
      edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
      star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
      pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
      clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
      sparkle: '<path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
      target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
      trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
      shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
      building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
      bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
      bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
      file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8M10 9H8"/>',
      search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
      gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C9 3 12 8 12 8s3-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
      crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zM5 20h14"/>',
      arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
      arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
      chevron: '<path d="m9 18 6-6-6-6"/>',
      info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
      alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
      printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
      send: '<path d="m22 2-7 20-4-9-9-4zM22 2 11 13"/>',
      shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
      grad: '<path d="M22 10 12 5 2 10l10 5 10-5zM6 12v5c3 3 9 3 12 0v-5"/>',
      coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18M7 6h1v4M16.71 13.88l.7.71-2.82 2.82"/>',
      insta: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
      store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4M2 7h20M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-2-1 2.7 2.7 0 0 1-4 0 2.7 2.7 0 0 1-4 0 2.7 2.7 0 0 1-4 0 2.7 2.7 0 0 1-2 1 2 2 0 0 1-2-2V7"/>',
      refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
      skip: '<path d="m13 19 9-7-9-7zM2 19l9-7-9-7z"/>',
      drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
      eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
      grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
      phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
      broom: '<path d="m13 11 9-9M14.6 12.6c.8.8.9 2.1.2 3L10 22l-8-8 6.4-4.8c.9-.7 2.2-.6 3 .2Z"/><path d="m6.8 10.4 6.8 6.8M5 17l1.5-1.5"/>',
      menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
      lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
      layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
      megaphone: '<path d="m3 11 18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6"/>'
    },
    icon(name, cls) {
      const p = Kit.ICONS[name] || Kit.ICONS.info;
      return '<svg class="ico ' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
    },
    /* <i data-icon="nama"></i> di HTML diganti ikon SVG */
    hydrateIcons(root) {
      Kit.$$("[data-icon]", root).forEach((el) => {
        if (el.dataset.iconDone) return;
        el.insertAdjacentHTML("afterbegin", Kit.icon(el.dataset.icon, el.dataset.iconClass));
        el.dataset.iconDone = "1";
      });
    },

    /* ---------- Validasi form ----------
       Atribut yang dibaca pada <input>/<select>/<textarea>:
       data-type: int | money | dec | phone | name | email | url | ig | date | text
       required, min, max, minlength, maxlength
       data-hosts="docs.google.com,forms.gle"  (khusus url)
       data-min-date="today" | "today+3" | "YYYY-MM-DD"; data-max-date sama
       data-gte="#idLain" (angka/tanggal harus >= isian lain)
       data-pattern + data-pattern-msg untuk pola khusus
       fieldset[data-group-min="1"] untuk minimal jumlah checkbox dipilih */
    normPhone(s) {
      let d = String(s || "").replace(/[^\d+]/g, "");
      if (d.startsWith("+")) d = d.slice(1);
      if (d.startsWith("0")) d = "62" + d.slice(1);
      else if (d.startsWith("8")) d = "62" + d;
      return d;
    },
    parseNum(s) {
      const t = String(s == null ? "" : s).trim();
      if (!t) return NaN;
      return Number(t.replace(/\./g, "").replace(",", "."));
    },
    fmtThousands(n) { return Number(n).toLocaleString("id-ID"); },
    _dateRule(v) {
      if (!v) return null;
      const m = /^today([+-]\d+)?$/.exec(v);
      if (m) { const d = new Date(); d.setDate(d.getDate() + Number(m[1] || 0)); return Kit.isoDate(d); }
      return v;
    },
    _label(el) {
      const lab = el.id && document.querySelector('label[for="' + el.id + '"]');
      return (el.dataset.label || (lab ? lab.textContent : el.name || "Isian")).replace(/\*/g, "").trim();
    },
    val(el) {
      const t = el.dataset.type;
      const v = el.type === "checkbox" ? el.checked : el.value.trim();
      if (el.type === "checkbox") return v;
      if (t === "int" || t === "money") return v === "" ? null : Kit.parseNum(v);
      if (t === "dec") return v === "" ? null : Number(v.replace(",", "."));
      if (t === "phone") return v === "" ? "" : Kit.normPhone(v);
      if (t === "ig") return v.replace(/^@/, "");
      if (t === "name") return v.replace(/\s+/g, " ");
      return v;
    },
    setVal(el, value) {
      if (value == null) { el.value = ""; return; }
      if (el.dataset.type === "money") el.value = Kit.fmtThousands(value);
      else if (el.type === "checkbox") el.checked = !!value;
      else el.value = value;
    },
    check(el) {
      if (el.disabled || el.closest(".hidden")) return "";
      const t = el.dataset.type || (el.type === "date" ? "date" : el.type === "email" ? "email" : "text");
      const raw = el.type === "checkbox" ? "" : el.value.trim();
      const label = Kit._label(el);
      if (el.type === "checkbox") return el.required && !el.checked ? "Centang untuk melanjutkan." : "";
      if (!raw) return el.required ? (el.tagName === "SELECT" ? "Pilih " + label.toLowerCase() + "." : label + " wajib diisi.") : "";
      const min = el.getAttribute("min"), max = el.getAttribute("max");
      if (t === "int" || t === "money") {
        if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(raw)) return label + " hanya boleh berisi angka.";
        const n = Kit.parseNum(raw);
        const f = (v) => (t === "money" ? Kit.rp(v) : Number(v) >= 10000 ? Kit.num(v) : String(v));
        if (min !== null && n < Number(min)) return label + " minimal " + f(min) + ".";
        if (max !== null && n > Number(max)) return label + " maksimal " + f(max) + ".";
      }
      if (t === "dec") {
        if (!/^\d+([.,]\d{1,2})?$/.test(raw)) return label + " harus angka, contoh 3 atau 3,5.";
        const n = Number(raw.replace(",", "."));
        if (min !== null && n < Number(min)) return label + " minimal " + min + ".";
        if (max !== null && n > Number(max)) return label + " maksimal " + max + ".";
      }
      if (t === "phone") {
        const p = Kit.normPhone(raw);
        if (!/^628\d{7,11}$/.test(p)) return "Nomor WhatsApp tidak valid. Gunakan format 08xxxxxxxxxx (10–13 digit).";
      }
      if (t === "name") {
        if (/\d/.test(raw)) return label + " tidak boleh berisi angka.";
        if (!/^[A-Za-zÀ-ÿ'’.,\- ]+$/.test(raw)) return label + " hanya boleh huruf, spasi, titik, dan tanda hubung.";
        if (raw.replace(/[^A-Za-zÀ-ÿ]/g, "").length < 2) return label + " terlalu pendek.";
      }
      if (t === "email" && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(raw)) return "Format email tidak valid, contoh nama@gmail.com.";
      if (t === "ig" && !/^@?[A-Za-z0-9._]{1,30}$/.test(raw)) return "Username Instagram hanya huruf, angka, titik, dan garis bawah (maks. 30).";
      if (t === "url") {
        let u;
        try { u = new URL(raw); } catch (e) { return "Tautan tidak valid. Salin lengkap mulai dari https://"; }
        if (!/^https?:$/.test(u.protocol)) return "Tautan harus diawali https://";
        const hosts = (el.dataset.hosts || "").split(",").filter(Boolean);
        if (hosts.length && !hosts.some((h) => u.hostname === h || u.hostname.endsWith("." + h))) return "Tautan harus dari " + hosts.join(", ") + ".";
      }
      if (t === "date") {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "Tanggal tidak valid.";
        const mn = Kit._dateRule(el.dataset.minDate), mx = Kit._dateRule(el.dataset.maxDate);
        if (mn && raw < mn) return label + " paling cepat " + Kit.date(mn) + ".";
        if (mx && raw > mx) return label + " paling lambat " + Kit.date(mx) + ".";
      }
      if (el.minLength > 0 && raw.length < el.minLength) return label + " minimal " + el.minLength + " karakter.";
      if (el.maxLength > 0 && raw.length > el.maxLength) return label + " maksimal " + el.maxLength + " karakter.";
      if (el.dataset.pattern && !new RegExp(el.dataset.pattern).test(raw)) return el.dataset.patternMsg || label + " tidak sesuai format.";
      if (el.dataset.gte) {
        const o = document.querySelector(el.dataset.gte);
        if (o && o.value.trim()) {
          const a = t === "date" ? raw : Kit.val(el), b = (o.dataset.type || o.type) === "date" ? o.value : Kit.val(o);
          if (a < b) return label + " tidak boleh sebelum atau lebih kecil dari " + Kit._label(o) + ".";
        }
      }
      return "";
    },
    showError(el, msg) {
      const field = el.closest(".field") || el.parentElement;
      let box = field.querySelector(":scope > .field-error");
      if (msg) {
        if (!box) {
          box = document.createElement("div");
          box.className = "field-error";
          box.id = (el.id || Kit.uid()) + "-err";
          field.appendChild(box);
        }
        box.innerHTML = Kit.icon("alert") + "<span>" + Kit.esc(msg) + "</span>";
        el.setAttribute("aria-invalid", "true");
        el.setAttribute("aria-describedby", box.id);
        field.classList.remove("valid");
      } else {
        if (box) box.remove();
        el.removeAttribute("aria-invalid");
        if (el.value && el.value.trim() && el.type !== "checkbox") field.classList.add("valid"); else field.classList.remove("valid");
      }
    },
    _mask(el) {
      const t = el.dataset.type;
      if (t === "int") el.value = el.value.replace(/\D/g, "");
      else if (t === "money") {
        const d = el.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
        el.value = d ? Kit.fmtThousands(Number(d)) : "";
      } else if (t === "dec") el.value = el.value.replace(/[^\d.,]/g, "").replace(/([.,].*)[.,]/g, "$1");
      else if (t === "phone") el.value = el.value.replace(/[^\d+ -]/g, "");
      else if (t === "name") el.value = el.value.replace(/\d/g, "");
      else if (t === "ig") el.value = el.value.replace(/\s/g, "");
    },
    prepFields(root) {
      Kit.$$("input, select, textarea", root).forEach((el) => {
        if (el.dataset.kitReady) return;
        el.dataset.kitReady = "1";
        const t = el.dataset.type;
        if (t === "int" || t === "money") el.setAttribute("inputmode", "numeric");
        if (t === "dec") el.setAttribute("inputmode", "decimal");
        if (t === "phone") { el.setAttribute("inputmode", "tel"); el.setAttribute("autocomplete", el.getAttribute("autocomplete") || "tel"); if (!el.maxLength || el.maxLength < 0) el.maxLength = 16; }
        if (t === "email") el.setAttribute("inputmode", "email");
        if (t === "url") el.setAttribute("inputmode", "url");
        if (el.required) {
          const lab = el.id && root.querySelector('label[for="' + el.id + '"]');
          if (lab && !lab.querySelector(".req")) lab.insertAdjacentHTML("beforeend", ' <span class="req" aria-hidden="true">*</span>');
        }
        if (el.maxLength > 0 && el.tagName === "TEXTAREA" && el.dataset.counter !== "off") {
          const c = document.createElement("div");
          c.className = "counter";
          const upd = () => { c.textContent = el.value.length + " / " + el.maxLength; c.classList.toggle("over", el.value.length > el.maxLength); };
          el.after(c); upd(); el.addEventListener("input", upd);
        }
        el.addEventListener("input", () => {
          if (t) Kit._mask(el);
          if (el.getAttribute("aria-invalid") === "true") Kit.showError(el, Kit.check(el));
        });
        el.addEventListener("blur", (e) => {
          /* Jangan geser tata letak saat pengguna sedang menekan tombol kirim; validasi kirim yang menampilkan galat. */
          const to = e.relatedTarget;
          if (to && (to.type === "submit" || (to.tagName === "BUTTON" && !to.type))) return;
          if (el.value && el.value.trim()) Kit.showError(el, Kit.check(el));
        });
        el.addEventListener("change", () => { if (el.tagName === "SELECT" || el.type === "checkbox") Kit.showError(el, Kit.check(el)); });
      });
    },
    validateForm(form) {
      let first = null, count = 0;
      Kit.$$("input, select, textarea", form).forEach((el) => {
        if (el.type === "hidden" || el.type === "button") return;
        const msg = Kit.check(el);
        Kit.showError(el, msg);
        if (msg) { count++; if (!first) first = el; }
      });
      Kit.$$("fieldset[data-group-min]", form).forEach((fs) => {
        if (fs.closest(".hidden")) return;
        const need = Number(fs.dataset.groupMin);
        const got = Kit.$$("input:checked", fs).length;
        let box = fs.querySelector(":scope > .field-error");
        if (got < need) {
          count++;
          if (!box) { box = document.createElement("div"); box.className = "field-error"; fs.appendChild(box); }
          box.innerHTML = Kit.icon("alert") + "<span>" + Kit.esc(fs.dataset.groupMsg || "Pilih minimal " + need + ".") + "</span>";
          if (!first) first = fs.querySelector("input");
        } else if (box) box.remove();
      });
      if (first) {
        first.focus({ preventScroll: true });
        first.scrollIntoView({ block: "center", behavior: "smooth" });
        Kit.toast(count === 1 ? "Ada 1 isian yang perlu diperbaiki" : "Ada " + count + " isian yang perlu diperbaiki");
      }
      return !first;
    },
    formData(form) {
      const out = {};
      Kit.$$("input, select, textarea", form).forEach((el) => {
        const key = el.name || el.id;
        if (!key || el.type === "button") return;
        if (el.type === "radio") { if (el.checked) out[key] = el.value; return; }
        if (el.type === "checkbox" && el.name && el.hasAttribute("value")) {
          out[key] = out[key] || [];
          if (el.checked) out[key].push(el.value);
          return;
        }
        out[key] = Kit.val(el);
      });
      return out;
    },
    /* Kit.form(form, (data, form) => {...}) */
    form(form, onValid) {
      if (!form) return;
      form.noValidate = true;
      Kit.prepFields(form);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!Kit.validateForm(form)) return;
        onValid(Kit.formData(form), form);
      });
    },
    fill(form, data) {
      Object.keys(data || {}).forEach((k) => {
        const el = form.querySelector('[name="' + k + '"]') || form.querySelector("#" + CSS.escape(k));
        if (!el) return;
        if (Array.isArray(data[k])) Kit.$$('input[name="' + k + '"]', form).forEach((c) => { c.checked = data[k].includes(c.value); });
        else if (el.type === "radio") Kit.$$('input[name="' + k + '"]', form).forEach((c) => { c.checked = c.value === data[k]; });
        else Kit.setVal(el, data[k]);
      });
    },

    /* ---------- Kerangka aplikasi ----------
       Tombol .nav-item[data-view] di sidebar; Kit.nav(onChange) mengurus status aktif dan hash URL. */
    nav(views, onChange, fallback) {
      const go = (v, push) => {
        if (!views.includes(v)) v = fallback || views[0];
        Kit.$$(".nav-item[data-view]").forEach((b) => b.setAttribute("aria-current", b.dataset.view === v ? "page" : "false"));
        if (push && location.hash !== "#" + v) history.replaceState(null, "", "#" + v);
        onChange(v);
        window.scrollTo({ top: 0 });
      };
      document.addEventListener("click", (e) => {
        const b = e.target.closest("[data-view]");
        if (!b || b.tagName === "SECTION") return;
        e.preventDefault();
        go(b.dataset.view, true);
      });
      window.addEventListener("hashchange", () => go(location.hash.slice(1), false));
      go(location.hash.slice(1), false);
      return go;
    },

    /* Jendela tawaran paket berbayar. Pembayaran tetap lewat WhatsApp tim (concierge). */
    upsell(opts) {
      const o = opts || {};
      Kit.track("ViewUpgrade", { feature: o.feature || "" });
      Kit.modal(
        '<div class="upsell"><div class="badge">' + Kit.icon("crown", "ico-sm") + " " + Kit.esc(o.plan || "Pro") + "</div>" +
        "<h3 style=\"margin-top:12px\">" + Kit.esc(o.title || "Fitur ini ada di paket berbayar") + "</h3>" +
        "<p class=\"muted\">" + Kit.esc(o.body || "") + "</p>" +
        (o.price ? '<p style="font-size:1.6rem;font-weight:800;margin:0">' + Kit.esc(o.price) + "</p>" : "") +
        '<div class="modal-actions"><button class="btn btn-ghost" data-close>Nanti saja</button>' +
        '<button class="btn btn-wa" data-up>' + Kit.icon("chat") + " Ajukan lewat WhatsApp</button></div></div>",
        (m, close) => {
          m.querySelector("[data-up]").addEventListener("click", () => {
            Kit.openWa(o.wa || "Halo, saya ingin berlangganan paket " + (o.plan || "Pro") + ".", "InitiateCheckout", { plan: o.plan || "" });
            close();
          });
        }
      );
    }
  };

  window.Kit = Kit;
  document.addEventListener("DOMContentLoaded", () => {
    Kit.captureUtm();
    Kit.initTracking();
    Kit.bindWaButtons();
    Kit.fillYear();
    Kit.hydrateIcons(document);
  });
})();
