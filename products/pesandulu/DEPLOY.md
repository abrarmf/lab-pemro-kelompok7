# Deploy PesanDulu ke Cloudflare Pages

Panduan ini khusus untuk produk **PesanDulu** (branch `pesandulu`), sesuai arahan Pak Nana: hosting pakai Cloudflare karena gratis. Anggota lain bisa pakai pola yang sama di branch produk masing-masing.

## Penting: dua cara upload, cuma satu yang mendukung fitur "Sinkron pesanan online"

PesanDulu sekarang punya fitur sinkron pesanan lintas-device (`functions/api/orders.js` + Cloudflare KV, lihat bagian bawah). Fitur ini butuh **Cloudflare Pages Functions**, dan Cloudflare **tidak mendukung Functions lewat drag-and-drop zip di dashboard** (ini batasan resmi dari Cloudflare, bukan kesalahan kode). Jadi:

| Cara upload | Functions/sinkron online jalan? |
|---|---|
| Drag-and-drop zip di dashboard (cara paling gampang) | **Tidak** — otomatis balik ke alur manual WhatsApp + Impor dari chat, tidak error, cuma fitur sinkronnya tidak aktif |
| **Wrangler CLI** (`npx wrangler pages deploy`) | **Ya** |
| Connect to Git (perlu akses GitHub Abrar) | **Ya** |

Kalau cuma mau situsnya online tanpa fitur sinkron, drag-and-drop zip biasa tetap bisa dipakai seperti sebelumnya. Kalau mau fitur sinkron aktif, pakai **Wrangler CLI** (panduan di bawah) — tidak perlu akses ke akun GitHub Abrar sama sekali.

## Cara aktifkan fitur sinkron: Wrangler CLI + KV namespace

Jalankan semua ini di **terminal laptop kamu sendiri** (bukan di sini), dari folder hasil extract zip yang dikirim.

1. **Pastikan Node.js terpasang.** Cek dengan `node -v` di terminal. Kalau belum ada, install dulu dari [nodejs.org](https://nodejs.org) (pilih versi LTS).
2. **Extract zip** yang dikirim ke satu folder, misalnya `pesandulu-deploy/`. Wrangler butuh folder asli, bukan file `.zip`.
3. Buka terminal, `cd` ke folder itu.
4. **Login ke akun Cloudflare-mu**:
   ```
   npx wrangler login
   ```
   Ini akan buka browser untuk konfirmasi — login pakai akun Cloudflare kamu sendiri (bukan akun Abrar).
5. **Buat KV namespace** (tempat penyimpanan data pesanan, pengganti database):
   ```
   npx wrangler kv namespace create PESANDULU_KV
   ```
   Catat `id` yang muncul di output-nya.
6. **Deploy pertama kali:**
   ```
   npx wrangler pages deploy . --project-name=pesandulu-kelompok7
   ```
   Kalau ditanya, pilih "Create a new project". Nama project bebas, tapi pakai nama yang sama terus untuk deploy berikutnya.
7. **Ikat KV namespace ke project** (sekali saja, lewat dashboard — Wrangler CLI tidak selalu mengikat binding otomatis ke project yang sudah ada):
   - Buka [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → pilih project `pesandulu-kelompok7`.
   - Tab **Settings** → **Functions** → bagian **KV namespace bindings** → **Add binding**.
   - Variable name: `PESANDULU_KV` (harus persis ini, dipakai di kode `functions/api/orders.js`).
   - KV namespace: pilih yang baru dibuat di langkah 5.
   - Terapkan untuk environment **Production** (dan **Preview** kalau ada pilihannya).
8. **Deploy ulang** supaya binding-nya aktif:
   ```
   npx wrangler pages deploy . --project-name=pesandulu-kelompok7
   ```
9. Selesai. Buka situsnya, coba alur: buka link pesanan di satu device, isi & kirim, lalu buka dasbor di device lain dan klik tombol **"Sinkron"** (atau tunggu, karena dasbor otomatis coba sinkron tiap kali dibuka).

**Update kode berikutnya:** tiap ada perubahan (atau tiap aku kirim ulang file), ulangi saja langkah 6 (`npx wrangler pages deploy . --project-name=pesandulu-kelompok7`) dari folder yang sudah diperbarui — tidak perlu ulang langkah login/KV lagi.

## Kenapa deploy dari root repo, bukan dari folder `products/pesandulu/` saja

File di folder ini memakai path relatif ke komponen bersama, misalnya:

```html
<link rel="stylesheet" href="../_shared/base.css">
...
<a href="../../">Produk lainnya</a>
```

Kalau "Build output directory" di Cloudflare diisi `products/pesandulu`, folder `_shared/` dan file produk lain ikut tidak terupload (karena ada di luar folder itu), jadi CSS dan link "Produk lainnya" akan rusak. Supaya **tidak perlu ubah satu baris kode pun** di `products/pesandulu/`, cara paling aman adalah deploy seluruh isi repo (biarkan output directory kosong/root) — sama seperti yang sudah berjalan di GitHub Pages sekarang.

## Langkah-langkah

1. Buka [dash.cloudflare.com](https://dash.cloudflare.com) → masuk/daftar akun gratis.
2. Di sidebar, pilih **Workers & Pages** → **Create** → tab **Pages** → **Connect to Git**.
3. Pilih (atau hubungkan dulu) akun GitHub-mu, lalu pilih repo **`abrarmf/lab-pemro-kelompok7`**.
4. Di pengaturan build:
   - **Production branch**: pilih **`pesandulu`** (bukan `main`) — supaya project Cloudflare ini auto-deploy dari branch kamu sendiri.
   - **Framework preset**: `None`
   - **Build command**: kosongkan (situs ini statis HTML/CSS/JS, tidak perlu proses build)
   - **Build output directory**: `/` (biarkan default, jangan diisi `products/pesandulu`)
5. Klik **Save and Deploy**. Tunggu beberapa puluh detik sampai status jadi "Success".
6. Beri nama project yang mudah dikenali, misalnya `pesandulu-kelompok7`. URL yang didapat otomatis: `https://pesandulu-kelompok7.pages.dev/`.
7. Produk PesanDulu bisa diakses di:
   **`https://pesandulu-kelompok7.pages.dev/products/pesandulu/`**
   (dasbor penjual di `.../products/pesandulu/app.html`, form pelanggan otomatis lewat link batch dari dasbor).

## Auto-deploy saat ada pembaruan

Setelah tersambung, **setiap kamu `git push` ke branch `pesandulu`**, Cloudflare otomatis build ulang dan deploy versi terbaru dalam hitungan detik — jadi sudah memenuhi arahan "update di GitHub kalau ada pembaruan".

## Opsional: supaya URL langsung ke PesanDulu tanpa `/products/pesandulu/`

Kalau mau linknya lebih pendek dan langsung ke halaman PesanDulu (bukan ke halaman daftar 5 produk), bisa tambahkan satu file redirect di root repo:

```
# _redirects (di root repo, bukan di dalam products/pesandulu/)
/  /products/pesandulu/  301
```

File ini **di luar folder `products/pesandulu/`**, jadi kalau kamu mau, bilang dulu — nanti aku tambahkan khusus di branch `pesandulu` ini saja (tidak menyentuh `main` atau branch anggota lain), supaya tidak melanggar aturan "hanya kerjakan bagianku".

## Catatan

- Hosting Cloudflare Pages gratis tanpa batas bandwidth untuk project statis seperti ini — sesuai arahan "bisa gratis".
- Data toko/pesanan tetap tersimpan di `localStorage` browser masing-masing penjual (lihat `products/README.md`), jadi pindah hosting dari GitHub Pages ke Cloudflare Pages tidak memengaruhi data yang sudah ada — hanya alamat website yang berubah.
- GitHub Pages yang sekarang (`https://abrarmf.github.io/lab-pemro-kelompok7/...`) boleh tetap dibiarkan aktif sebagai cadangan; tidak ada konflik dengan Cloudflare Pages.
