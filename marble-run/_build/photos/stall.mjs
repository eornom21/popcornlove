// every section at every setting, after every other section: does anything get stuck?
import {PIECES,ORDER,buildBoard,unpack,pack,TEMPLATES,randomRun} from '/home/claude/mr/site/js/board.js'; import {check} from '/home/claude/mr/site/js/sim.js';
const all=t=>{const o=PIECES[t].opt;let c=[[]];for(const k in o)c=c.flatMap(x=>o[k].map((_,i)=>[...x,i]));return c.map(x=>t+x.join(''))};
const only=process.argv[2]?process.argv[2].split(','):ORDER; let n=0,bad={};
for(const a of ORDER)for(const b of only)for(const v of all(b))for(const sd of [1,2,3]){const p=all(a)[0]+'-'+v,r=check(buildBoard(unpack(p),{n:10}),10,sd,200);n++;if(!r.done||Object.keys(r.stalls).length)bad[p]=(bad[p]||0)+1}
for(const t of TEMPLATES)for(const sd of[1,2,3]){const r=check(buildBoard(unpack(t.p),{n:10}),10,sd,420);n++;console.log(t.name,r.first.toFixed(1),r.last.toFixed(1),JSON.stringify(r.stalls));}
console.log(n,'races; trouble:',JSON.stringify(bad));
