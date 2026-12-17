#!/bin/bash
set -eu
out="$PWD/dist/$1"
mkdir -p "$out/out"
cd "$2"
gcc -O1 -g -Wall -Wno-unused-function -fsanitize=address,undefined -fno-sanitize=object-size -fno-sanitize-recover=undefined -I. -Ivna_modules -o "$out/sim" tools/sim/dt_sim.c vna_modules/dt_{screens,gfx,fonts}.c -lm
args=()
if [[ $1 == en ]]; then args=(--check "$PWD/tools/sim/h4_golden.txt"); fi
cd "$out"
./sim "${args[@]}" > tests.log
tail -3 tests.log
