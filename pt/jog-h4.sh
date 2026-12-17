#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
src=$(pt/tree.sh pt)
trap 'rm -rf -- "$src"' EXIT
mkdir -p dist/jog-h4/out
python3 - "$src/tools/sim/dt_sim.c" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
anchor='  printf("11d. Holding the jog keeps moving'
assert s.count(anchor)==1
p.write_text(s.replace(anchor,'''  dt_select_band(11); dt_go(V_CHECK,0); loop_once();
  { freq_t f = dt_target_freq, start = frequency0, stop = frequency1;
    int saves = config_saves;
    jog(1);
    expect("2m jog advances target", dt_band == 11 && dt_target_freq > f);
    jog(-1);
    expect("2m reverse jog returns", dt_band == 11 && dt_target_freq == f);
    jog_hold(1, 1400);
    expect("2m hold advances target", dt_band == 11 && dt_target_freq > f);
    dt_target_freq = stop; jog(1);
    expect("2m upper edge", dt_target_freq == stop);
    dt_target_freq = start; jog(-1);
    expect("2m lower edge", dt_target_freq == start);
    expect("2m band and sweep unchanged", dt_band == 11 && frequency0 == start && frequency1 == stop && config_saves == saves);
  }
'''+anchor))
PY
pt/native.sh jog-h4 "$src"
grep 'ok   2m ' dist/jog-h4/tests.log
