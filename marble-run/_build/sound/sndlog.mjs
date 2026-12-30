// one race written out for the sound check: every 1/60 s where each marble is and how fast, and every knock with its time
import {buildBoard,unpack,TEMPLATES} from '/home/claude/mr/site/js/board.js'; import {makeSim,step,openGate,STEP,standing} from '/home/claude/mr/site/js/sim.js'; import fs from 'fs';
const name=process.argv[2]||'The Two-Minute Board', n=+(process.argv[3]||10), seed=+(process.argv[4]||3), T=TEMPLATES.find(t=>t.name===name), B=buildBoard(unpack(T.p),{n});
const sim=makeSim(B,n,seed); for(let k=0;k<120;k++)step(sim); sim.hits.length=0; openGate(sim);
const frames=[],hits=[]; let t=0,acc=0,kinds={}; while(!sim.done&&t<400){ acc+=1/60; while(acc>=STEP){step(sim);acc-=STEP;} t+=1/60;
  const H=sim.hits; for(let i=0;i<H.length;i+=4){hits.push([+t.toFixed(4),H[i],+H[i+1].toFixed(1),+H[i+2].toFixed(1),+H[i+3].toFixed(1)]);kinds[H[i]]=(kinds[H[i]]||0)+1;} H.length=0;
  const st=standing(sim); frames.push({f:+st[0].y.toFixed(1),m:sim.M.map(m=>[+m.x.toFixed(2),+m.y.toFixed(1),+Math.hypot(m.vx,m.vy).toFixed(1),m.state===2||m.hole>0?1:0])}); }
fs.writeFileSync(process.argv[5]||'/home/claude/mr/snd/race.json',JSON.stringify({len:B.len,n,frames,hits}));
const v=hits.map(h=>h[2]).sort((a,b)=>a-b),q=p=>v[Math.floor(p*(v.length-1))]; console.log(name,'secs',t.toFixed(1),'hits',hits.length,'per sec',(hits.length/t).toFixed(1),'kinds',JSON.stringify(kinds),'speed p10/50/90/99',q(.1),q(.5),q(.9),q(.99));
