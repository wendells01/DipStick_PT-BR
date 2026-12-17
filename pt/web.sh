#!/bin/bash
set -eu
out="$PWD/dist/site"
mkdir -p "$out"
cp pt/web.c "$2/tools/sim/"
cd "$2"
sed -i -e 's/^int main(/int tests_main(/' -e '/static int adc_vbat_read/i static int web_mv=3950,web_hold;' -e 's/return 3950;/return web_mv;/' -e 's/q_touch_hold = 3/q_touch_hold = web_hold/' -e '/case PART_LOAD: return 0;/a\    case 6: return 0.2;' tools/sim/dt_sim.c
emcc -O2 -I. -Ivna_modules tools/sim/web.c vna_modules/dt_{screens,gfx,fonts}.c -lm --no-entry -sMODULARIZE -sEXPORT_NAME=DipStick -sENVIRONMENT=web -sEXPORTED_RUNTIME_METHODS=UTF8ToString -o "$out/$1.js"
