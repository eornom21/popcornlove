const d=process.argv[2]; const {buildBoard,unpack,R}=await import(d+'/board.js'); const S=await import(d+'/sim.js');
let out=0,N=0; for(const n of [2,6,10]) for(let sd=1;sd<=12;sd++){const B=buildBoard(unpack('rv000-dm00'),{n}),s=S.makeSim(B,n,sd);for(let k=0;k<200;k++)S.step(s);S.openGate(s);let k=0;while(s.finished<n&&k++<40000)S.step(s);for(let k=0;k<360*6;k++)S.step(s);for(const m of s.M){N++;if(Math.abs(m.x)>1.6)out++} if(sd===1)console.log(n,s.M.map(m=>m.x.toFixed(1)+','+(B.slot[1]-m.y).toFixed(1)).join(' '))}
console.log(d,'outside the slot',out,'of',N);
