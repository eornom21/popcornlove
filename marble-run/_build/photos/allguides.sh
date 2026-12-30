cd /home/claude/mr; gen(){ node scripts/geo.mjs /home/claude/mr/site/js/board.js $1 geo/$1.json >/dev/null; python3 scripts/guide.py geo/$1.json guide/$1.png $2; }
gen rv000 3:4; gen rv100 9:16
gen dm00 1:1; gen dm01 1:1; gen dm10 2:3; gen dm11 2:3
gen is00 3:4; gen is01 3:4; gen is10 9:16; gen is11 9:16
gen tr000 3:4; gen tr010 3:4; gen tr100 9:16; gen tr110 9:16
gen pg00 1:1; gen pg10 2:3; gen sl0 4:5; gen sl1 9:16
gen br000 1:1; gen br010 3:4; gen br100 2:3; gen br110 9:16
gen tt00 4:5; gen ln0 1:1; gen ln1 3:4; gen sn000 2:3; gen sn100 9:16
gen wd0 1:1; gen fn0 1:1; gen fn1 1:1; gen bp0 1:1; gen bp1 3:4
gen op01 1:1; gen op11 4:5; gen op10 4:5; gen fin 3:4
