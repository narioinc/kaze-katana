#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/app/public/firmware"
mkdir -p "$OUT"
cp "$ROOT/firmware/build/bootloader/bootloader.bin" "$OUT/bootloader.bin"
cp "$ROOT/firmware/build/partition_table/partition-table.bin" "$OUT/partition-table.bin"
cp "$ROOT/firmware/build/kaze_katana.bin" "$OUT/kaze_katana.bin"
echo "Published Kaze-Katana firmware binaries to $OUT"
ls -lh "$OUT"
