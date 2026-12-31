// Chuyển hết ô này tới ô khác theo gợi ý cho đến khi xong khối. node test/t7.js [số khối]
const L=require('./load')(['i18n.js','en.js','cube.js','twophase.js','algs.js','human.js','wish.js','fix.js'],['Wish','randomState','SOLVED','applyAlg','isSolved','randomScramble']);
const {Wish}=L,N=+process.argv[2]||20;let bad=0,turns=[],hops=[],fin=0,maxS=0,maxP=0;Wish.plan(L.SOLVED,0,2);
for(let n=0;n<N;n++){
  let s=n%4===3?L.applyAlg(L.SOLVED,["R U R' U R U2 R'","R U R' U' R' F R2 U' R' U' R U R' F'","M2 U M2 U2 M2 U M2","R"][(n>>2)%4]):L.randomState(),t=0,h=0;
  while(!L.isSolved(s)&&h<30){
    let a=Date.now();const x=Wish.suggest(s);maxS=Math.max(maxS,Date.now()-a);a=Date.now();const p=Wish.plan(s,x.from,x.to),w=p.ways[p.pick];maxP=Math.max(maxP,Date.now()-a);
    if(x.to!==p.home||w.lost||w.right<=p.settled){bad++;console.log('không tiến',x,w.id,p.settled,w.right,w.lost)}
    if(w.id==='finish')fin++;
    s=L.applyAlg(s,w.moves);if(Wish.count(s)!==w.right)bad++;t+=w.moves.length;h++;
  }
  if(!L.isSolved(s))bad++;turns.push(t);hops.push(h);
}
const avg=(a)=>(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1);
console.log(`${N} khối: TB ${avg(hops)} ô, nhiều nhất ${Math.max(...hops)}; TB ${avg(turns)} lần xoay, nhiều nhất ${Math.max(...turns)}; kết bằng lời giải cả khối ${fin}; gợi ý lâu nhất ${maxS} ms, tính cách ${maxP} ms;`,bad?'SAI '+bad:'khối nào cũng xong');
