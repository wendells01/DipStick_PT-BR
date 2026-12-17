#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist/{lite,out_lite,site}
out="$PWD/dist/lite"
src=$(mktemp -d "$PWD/dist/lite.XXXXXX")
trap 'rm -rf -- "$src"' EXIT
git archive lite-0.16 | tar -x -C "$src"
(
  cd "$src/tools/sim"
  mkdir out_lite
  gcc -O1 -DDT_LITE_SMITH dtl_sim.c -lm -o baseline
  ./baseline >"$out/english.log"
  mkdir -p "$out/en"
  mv out_lite/*.ppm "$out/en/"
)
patch -d "$src" -p1 --fuzz=0 < pt/lite-jog.patch
python3 pt/lite.py "$src"
cp "$src/inventory.json" "$out/"
stage="$src/tools/sim"
cp pt/web.c "$stage/web.c"
cd "$src"
export SOURCE_DATE_EPOCH=1797112015
make -j2 TARGET=F072 SMITH=1 VERSION=lite-0.16 >"$out/build.log"
cp build/H.{elf,map,hex,bin} "$out/"
arm-none-eabi-size -A build/H.elf >"$out/sections.txt"
test "$(stat -c%s build/H.bin)" -le 98304
cd "$stage"
gcc -O1 -g -DDT_LITE_SMITH -fsanitize=address,undefined -fno-sanitize=object-size -fno-sanitize-recover=undefined dtl_sim.c -lm -o sim
./sim >"$out/tests.log"
cp out_lite/*.ppm "$out/../out_lite/"
sed -i -e 's/^int main(/int tests_main(/' -e '/case PART_LOAD: return 0;/a\    case 6: return 0.2;' -e '/static int sim_touch_stuck/i static int web_hold;' -e 's/q_touch_phase < 5/q_touch_phase < 2 + web_hold/' dtl_sim.c
emcc -O2 -DDT_LITE_SMITH web.c -lm --no-entry -sMODULARIZE -sEXPORT_NAME=DipStick -sENVIRONMENT=web -sEXPORTED_RUNTIME_METHODS=UTF8ToString -o "$out/../site/lite.js"
cd "$out/../.."
python3 pt/gallery.py lite
sha256sum "$out/H.bin"
