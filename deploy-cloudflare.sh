#!/usr/bin/env bash
# Deploy kelima produk + halaman utama ke Cloudflare Pages.
# Pakai: bash deploy-cloudflare.sh            (semua)
#        bash deploy-cloudflare.sh pesandulu  (satu produk saja; "hub" untuk halaman utama)
# Perlu login sekali dulu: npx wrangler login
#
# Setiap produk punya project Pages sendiri, jadi produknya ada langsung di root domain
# (misalnya https://responin-kelompok7.pages.dev/). Folder _shared/ ikut disalin ke root
# project, sehingga path "../_shared/base.css" tetap jalan tanpa mengubah kode produk.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/.deploy"
PRODUCTS="responin kelolakos tampilin pesandulu bereskos"
TARGETS="${*:-$PRODUCTS hub}"

# KV untuk fitur "Sinkron pesanan online" PesanDulu (functions/api/orders.js).
PESANDULU_KV_ID="8e06a774d2fa4ccabaca62b93eaea92f"

export WRANGLER_HIDE_BANNER=true
rm -rf "${OUT:?}"
mkdir -p "$OUT"

for t in $TARGETS; do
  dir="$OUT/$t"
  mkdir -p "$dir"
  if [ "$t" = "hub" ]; then
    project="lab-pemro-kelompok7"
    cp "$ROOT/index.html" "$dir/"
    mkdir -p "$dir/products"
    cp -r "$ROOT/products/_shared" "$dir/products/_shared"
  else
    project="$t-kelompok7"
    cp -r "$ROOT/products/$t/." "$dir/"
    cp -r "$ROOT/products/_shared" "$dir/_shared"
    rm -f "$dir/DEPLOY.md"
    if [ "$t" = "pesandulu" ]; then
      # File statis ke public/, functions/ dan wrangler.toml tetap di luar supaya tidak ikut dipublikasikan.
      mkdir -p "$OUT/tmp-public"
      (cd "$dir" && mv $(ls -A | grep -v '^functions$') "$OUT/tmp-public/")
      mv "$OUT/tmp-public" "$dir/public"
      cat > "$dir/wrangler.toml" <<EOF
name = "$project"
pages_build_output_dir = "./public"
compatibility_date = "2026-12-01"

[[kv_namespaces]]
binding = "PESANDULU_KV"
id = "$PESANDULU_KV_ID"
EOF
    fi
  fi
  echo "==> $t -> $project"
  src="."; [ -d "$dir/public" ] && src="./public"
  (cd "$dir" && npx -y wrangler@latest pages deploy "$src" --project-name="$project" --branch=main --commit-dirty=true --force)
done

rm -rf "${OUT:?}"
