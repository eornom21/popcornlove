#!/bin/bash
# Runs spills.js on every page in routes.txt in Safari's engine, on a Mac, against the live site.
#   bash safari_check.sh [width, default 390] [routes file, default routes.txt]
# Prints the pages with a problem, then a total. Builds ./wk from wk.swift the first time.
cd "$(dirname "$0")" || exit 1
[ -x ./wk ] && [ ./wk -nt wk.swift ] || swiftc -O wk.swift -o wk 2>/dev/null || { echo "could not build wk"; exit 1; }
W="${1:-390}"; R="${2:-routes.txt}"; bad=0; n=0
while IFS= read -r r; do
  [ -z "$r" ] && continue; r="${r#/}"; n=$((n+1))
  line=$(./wk "https://popcornlove.net/2035/?t=$(date +%s)#/$r" "$W" spills.js 2>&1 | tail -1)
  case "$line" in *": 0 spills"*) case "$line" in *WIDER*) bad=$((bad+1)); echo "$line";; esac;; *) bad=$((bad+1)); echo "$line";; esac
done < "$R"
echo "$n pages checked in Safari's engine at width $W: $bad with a problem"
