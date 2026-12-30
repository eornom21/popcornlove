const {buildBoard,unpack}=await import('/home/claude/mr/site/js/board.js'); const S=await import('/home/claude/mr/site/js/sim.js'); let bad=0,n=0;
for(let sd=1;sd<=60;sd++){const B=buildBoard(unpack('rv000-dm00-pg00'),{n:10}),s=S.makeSim(B,10,sd);for(let k=0;k<200;k++)S.step(s);S.openGate(s);let k=0;while(!s.done&&k++<60000)S.step(s);const st=S.standing(s);n++;for(let i=1;i<10;i++)if(st[i].y>st[i-1].y+.01){bad++;break}}
console.log('races where the stack is not in finishing order:',bad,'of',n);
