#!/bin/bash
# brings finished pictures back through the repo's own download workflow: fetch.sh <tsv> <outdir>
set -e; cd /home/claude/mr; set -- "$(realpath $1)" "$(realpath -m $2)"; W=/home/claude/mr/wrepo; [ -d $W ] || git clone -q --depth 1 https://github.com/eornom21/popcornlove $W 2>/dev/null
cd $W; git checkout -q -B ar-fetch-tmp; cp $1 marbles/_build/assets.tsv; git add -A; git commit -q -m "Marble run pictures (scratch fetch) $(date +%s)"; git push -q -f origin ar-fetch-tmp 2>/dev/null
old=$(git ls-remote origin mb-assets-tmp | cut -f1); gh workflow run mb-assets.yml --ref ar-fetch-tmp -R eornom21/popcornlove
for i in $(seq 40); do sleep 6; n=$(git ls-remote origin mb-assets-tmp | cut -f1); [ "$n" != "$old" ] && break; done
[ "$n" = "$old" ] && { echo no result; exit 1; }
git fetch -q --depth 1 origin mb-assets-tmp; mkdir -p $2; for f in $(cut -f1 $1); do g=$(git ls-tree --name-only FETCH_HEAD marbles/_assets_tmp/ | grep "/$f\." | head -1); git show FETCH_HEAD:$g > $2/${g##*/}; ls -la $2/${g##*/} | awk '{print $5,$9}'; done
