/* Cloudflare Pages Function: API pesanan PesanDulu.
   Perlu KV namespace terikat ke project Cloudflare Pages dengan nama binding "PESANDULU_KV"
   (lihat products/pesandulu/DEPLOY.md untuk cara bikin & mengikatnya).

   POST /api/orders   -> dipanggil dari order.html saat pelanggan kirim pesanan.
                         Body: { tokoId, order: {...} }  -- tokoId ada di link pesanan (publik).
                         Siapa saja yang tahu link pesanan BOLEH menambah pesanan (sama seperti
                         sekarang lewat WhatsApp), jadi endpoint ini sengaja tidak butuh secret.

   GET  /api/orders?tokoId=...&secret=...
                      -> dipanggil dari dasbor penjual untuk mengambil daftar pesanan toko itu.
                         "secret" adalah kode rahasia yang dibuat sekali di browser penjual saat
                         toko pertama kali dibuat (tidak pernah ikut ke link pesanan pelanggan),
                         supaya orang lain yang cuma punya link pesanan tidak bisa ikut membaca
                         nama/nomor HP/alamat pelanggan lain lewat API ini.
                         Permintaan GET pertama untuk satu tokoId "mengklaim" secret itu -- jadi
                         tidak perlu pendaftaran terpisah. */

function withCors(resp) {
  resp.headers.set("Access-Control-Allow-Origin", "*");
  resp.headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  resp.headers.set("Access-Control-Allow-Headers", "Content-Type");
  return resp;
}
function json(obj, status) {
  return withCors(new Response(JSON.stringify(obj), { status: status || 200, headers: { "Content-Type": "application/json" } }));
}

export async function onRequestOptions() {
  return withCors(new Response(null, { status: 204 }));
}

export async function onRequestPost({ request, env }) {
  if (!env.PESANDULU_KV) return json({ error: "KV belum terpasang di project ini" }, 500);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Body bukan JSON valid" }, 400); }

  const tokoId = String(body.tokoId || "").slice(0, 120);
  const order = body.order;
  if (!tokoId || !order || typeof order !== "object" || !Array.isArray(order.items) || !order.items.length) {
    return json({ error: "Data pesanan tidak lengkap" }, 400);
  }

  const id = crypto.randomUUID();
  const rec = {
    id,
    kode: String(order.kode || "").slice(0, 60),
    batch: String(order.batch || "").slice(0, 60),
    nama: String(order.nama || "Tanpa nama").slice(0, 50),
    wa: String(order.wa || "").replace(/\D/g, "").slice(0, 16),
    metode: order.metode === "ambil" ? "ambil" : "antar",
    area: String(order.area || "").slice(0, 40),
    alamat: String(order.alamat || "").slice(0, 200),
    catatan: String(order.catatan || "").slice(0, 120),
    items: order.items.slice(0, 50).map((it) => [String(it[0]).slice(0, 60), Math.max(0, Math.min(999, Math.floor(Number(it[1]) || 0)))]),
    at: order.at || new Date().toISOString(),
    receivedAt: new Date().toISOString()
  };

  const key = "orders:" + tokoId;
  const existingRaw = await env.PESANDULU_KV.get(key);
  const list = existingRaw ? JSON.parse(existingRaw) : [];
  list.push(rec);
  const trimmed = list.slice(-500); // batasi riwayat per toko biar KV tidak membengkak
  await env.PESANDULU_KV.put(key, JSON.stringify(trimmed));

  return json({ ok: true, id });
}

export async function onRequestGet({ request, env }) {
  if (!env.PESANDULU_KV) return json({ error: "KV belum terpasang di project ini" }, 500);
  const url = new URL(request.url);
  const tokoId = url.searchParams.get("tokoId") || "";
  const secret = url.searchParams.get("secret") || "";
  if (!tokoId || !secret) return json({ error: "tokoId dan secret wajib diisi" }, 400);

  const sellerKey = "seller:" + tokoId;
  const storedSecret = await env.PESANDULU_KV.get(sellerKey);
  if (storedSecret === null) {
    await env.PESANDULU_KV.put(sellerKey, secret); // klaim pertama kali
  } else if (storedSecret !== secret) {
    return json({ error: "Secret tidak cocok untuk toko ini" }, 403);
  }

  const raw = await env.PESANDULU_KV.get("orders:" + tokoId);
  const orders = raw ? JSON.parse(raw) : [];
  return json({ ok: true, orders });
}
