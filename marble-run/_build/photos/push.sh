#!/bin/bash
# puts guide pictures on the scratch branch ar-guides-tmp (never main): push.sh file...
set -e; R=/home/claude/mr/grepo
if [ ! -d $R ]; then git init -q $R; git -C $R remote add origin https://github.com/eornom21/popcornlove; git -C $R checkout -q -b ar-guides-tmp; fi
cp "$@" $R/; cd $R; git add -A; git commit -q -m "Marble run guide pictures (scratch)"; git push -q -f origin ar-guides-tmp; git rev-parse --short HEAD
