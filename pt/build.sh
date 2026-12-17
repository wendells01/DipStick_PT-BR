#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist/{site,en,pt}
{
 date -u -Is
 git rev-parse HEAD DT-1.17 lite-0.16
 arm-none-eabi-gcc --version
 emcc --version
 gcc --version
 python3 -c 'import PIL;print("Pillow",PIL.__version__)'
 echo 'NanoVNA-H F072 experimental Lite Smith PT-BR, sem validação física.'
 echo 'NanoVNA-H4 F303 experimental, sem validação física. EN e PT-BR separados.'
} >dist/manifest.txt
bash tools/host_tests.sh >dist/host.log
(
 cd tools/sim
 args=(-O1 -DNANOVNA_F303 -Istub -I../.. -I../../vna_modules)
 gcc "${args[@]}" -g -fsanitize=address,undefined -fno-sanitize-recover=undefined -o ../../dist/storage storage_test.c -lm
 ../../dist/storage
 gcc "${args[@]}" -ffunction-sections -fdata-sections -Wl,--gc-sections -o ../../dist/import import_test.c -lm
 ../../dist/import
) >>dist/host.log
for lang in en pt; do
 if [[ $lang == en && ${REUSE_EN:-0} == 1 ]]; then
   (cd dist; grep -E "  (en/|site/en\.)" SHA256SUMS | sha256sum -c -)
   grep -q "72 screenshots compared, 0 different" dist/en/tests.log
   continue
 fi
 stage=$(pt/tree.sh "$lang")
 dest="$PWD/dist/$lang"
 version=DT-1.17
 export SOURCE_DATE_EPOCH=1797280046
 if [[ $lang == pt ]]; then
   version+=-PT
   export SOURCE_DATE_EPOCH=1797508800
   cp "$stage/inventory.json" "$dest"
   diff -u pt/inventory.json "$dest/inventory.json"
 fi
 make -C "$stage" -j2 TARGET=F303 VERSION="$version" >"$dest/build.log"
 cp "$stage"/build/H4.{bin,map,elf,hex} "$dest"
 arm-none-eabi-size -A "$dest/H4.elf" >"$dest/sections.txt"
 test "$(stat -c%s "$dest/H4.bin")" -le 145408
 if [[ $lang == en ]]; then
   echo "915d098fd522ad47b05e26f6feee6630198be795a2846ce5ecb138d3d114e541  $dest/H4.bin" | sha256sum -c -
 fi
 pt/native.sh "$lang" "$stage"
 if [[ $lang == pt ]]; then
   (cd "$dest"; python3 ../../pt/audit.py "$stage"
    gcc -O1 -I"$stage" -I"$stage/vna_modules" "$stage/tools/sim/dt_sim.c" audit_dt*.c "$stage/vna_modules/dt_fonts.c" -lm -o check
    ./check >audit.log 2>issues.log
    grep -q "48 cable layouts checked" audit.log
    test ! -s issues.log)
 fi
 pt/web.sh "$lang" "$stage"
 rm -rf -- "$stage"
done
cp pt/index.html LICENSE pt/fonts/{OFL,DejaVu}.txt dist/site/
python3 pt/gallery.py
python3 pt/portable.py
pt/lite.sh
pt/site.sh
(cd dist; sha256sum lite/H.{bin,hex,elf,map} {en,pt}/H4.{bin,hex,elf,map} site/*.{js,wasm} > SHA256SUMS)
