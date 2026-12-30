// writes one section's shapes, measured from the section's own start: geo.mjs <board.js> <pack> <out.json>
import fs from 'fs'; const [,,bj,pk,out]=process.argv; const B=await import(bj);
const b=B.buildBoard(B.unpack(pk),{n:10}), s=b.secs[pk==='start'?0:1]; const which=pk==='fin'?b.secs[1]:s; const i=which.idx,y=which.y0;
const f=a=>a.filter(o=>o.sec===i), mv=o=>({...o,y:o.y-y});
fs.writeFileSync(out,JSON.stringify({len:which.y1-which.y0,polys:f(b.polys).map(p=>({...p,pts:p.pts.map(q=>[q[0],q[1]-y,q[2]||0])})),decals:f(b.decals).map(p=>({...p,pts:p.pts.map(q=>[q[0],q[1]-y,q[2]||0])})),pegs:f(b.pegs).map(mv),dots:f(b.dots).map(mv),mounds:f(b.mounds).map(mv),zones:f(b.zones).map(mv),tufts:f(b.tufts).map(mv)}));
console.log(pk,(which.y1-which.y0).toFixed(1));
