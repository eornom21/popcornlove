#!/bin/bash
# Runs every check against one copy of the app and saves what each one printed.
# Usage: ./run_all.sh [label] [path to a monroe-holidays folder]     (default: the copy these tests sit in)
# Needs: python3 with playwright (chromium installed), node. Scratch files and results go under $MH_OUT
# (default /tmp/mh-tests), never into the repo. Takes about 25 minutes.
cd "$(dirname "$0")"
export MH_OUT=${MH_OUT:-/tmp/mh-tests}
LABEL=${1:-now}; export MH_ROOT=${2:-$(cd ../.. && pwd)}
R=$MH_OUT/results/$LABEL; mkdir -p $R $MH_OUT/out $MH_OUT/shots
[ -f $MH_OUT/node_modules/axe-core/axe.min.js ] || npm install --silent --prefix $MH_OUT axe-core >/dev/null 2>&1
echo "copy under test: $MH_ROOT  ($(grep -o "var BUILD = 'mh-v[0-9]*'" $MH_ROOT/index.html))" | tee $R/00_which.txt
python3 rebuild_check.py > $R/rebuild_check.txt 2>&1
node $MH_ROOT/_build/test_worker.mjs > $R/test_worker.txt 2>&1
run() { timeout ${2:-300} python3 $1.py > $R/$1.txt 2>&1; echo "$1 exit=$?"; }
# group 1 (in parallel; none of these measure speed)
run t00_smoke & run t01_xss & run t01b_jslink & run t02_clock & wait
run t03_claims & run t04_snowballs & run t04c_seen & run t05_budget & wait
run t06_growth & run t07_sw & run t09a_snow_hold & run t09b_hotspots & wait
run t09c_misc & run t09d_misc & run t10_a11y & run t11_modes & wait
run t13_update_skew & run t13b_precache & run t14_leaks & run t15_scanner & wait
run t17_axe & run t18_slowclock_counters & run t19_kv_rate & run t20_v16_counters & wait
run t21_v16_pingpong 400; run t21b_v16_bystander 400; run t22_three_idle_devices 200
run t23_takeover 200; run t24_pictures_fail_once 200
run t25_sharing_v21 300; run t26_round3 300; run t27_kids 300; run t28_fondue 300; run t29_snow_on_bar 300; run t30_peeker_count 300; run t31_deck_ipad 300; run t32_notes 400; run t33_daily_scores 300
for part in limits guess price cpu; do timeout 120 node t12_worker_probes.mjs $part; done > $R/t12_worker_probes.txt 2>&1
for a in "normal 20000" "meta 2000" "meta 4000" "meta 8000"; do timeout 60 node t12_worker_probes.mjs peek $a | tail -1; done >> $R/t12_worker_probes.txt 2>&1
# group 2 (alone: these measure speed)
run t16_render; run t08_perf 500
echo "done: results in $R"
