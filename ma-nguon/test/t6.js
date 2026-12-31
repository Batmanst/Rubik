// Chuyển một ô theo ý muốn: mọi cách đưa ra phải đúng, và xoay về được trạng thái cũ. node test/t6.js [số lượt]
const L=require('./load')(['i18n.js','en.js','cube.js','twophase.js','algs.js','human.js','wish.js','fix.js'],['Wish','randomState','SOLVED','applyAlg','applyMove','moveInfo','invAlg','Human','isSolved','randomScramble','TwoPhase']);
const {Wish}=L,N=+process.argv[2]||300;const id=[...Array(54).keys()];
const track=(i,mv)=>mv.reduce((x,m)=>L.moveInfo(m).perm[x],i);
let t0=Date.now();Wish.plan(L.SOLVED,0,2);console.log('lập bảng lần đầu',Date.now()-t0,'ms');
let bad=[];const st={quick:[],keep:[],pure:[],finish:[]};let slow=0,noPure=0,same=0,brokeQ=0,maxT=0;
for(let n=0;n<N;n++){
  const mode=n%3,s=mode===0?L.randomState():mode===1?L.applyAlg(L.SOLVED,L.randomScramble(4)):L.applyAlg(L.SOLVED,L.randomScramble(1+n%3));
  const from=[...id].filter(i=>i%9!==4)[Math.floor(Math.random()*48)],tos=id.filter(j=>Wish.canReach(from,j)),to=tos[Math.floor(Math.random()*tos.length)];
  const t=Date.now(),p=Wish.plan(s,from,to),dt=Date.now()-t;maxT=Math.max(maxT,dt);if(dt>300)slow++;
  if(Wish.pieceOf[from]===Wish.pieceOf[to])same++;
  const ok=Wish.settled(s);
  for(const w of p.ways){
    st[w.id].push(w.moves.length);
    if(track(from,w.moves)!==to)bad.push(['không tới',w.id,from,to,w.moves.join(' ')]);
    if(w.parts.flatMap(x=>x.moves).join(' ')!==w.moves.join(' '))bad.push(['ghép phần sai',w.id]);
    const after=L.applyAlg(s,w.moves);if(L.applyAlg(after,L.invAlg(w.moves))!==s)bad.push(['không về cũ']);
    const e=Wish.effect(w.moves,s);const extra=e.broken.filter(k=>k!==Wish.pieceOf[from]&&k!==Wish.pieceOf[to]);
    if(w.id==='keep'&&extra.length)bad.push(['keep làm lệch',extra]);
    if(w.id==='pure'&&e.moved.length>3)bad.push(['pure đụng',e.moved.length]);
    if(w.id==='pure'&&[4,13,22,31,40,49].some(c=>track(c,w.moves)!==c))bad.push(['lệch tâm']);
    if(w.id==='quick'){brokeQ+=extra.length>0}
  }
  if(!p.ways.some(w=>w.id==='pure'))noPure++;
  if(track(from,Wish.quickest(s,from,p.home===from?to:p.home,ok).moves)!==(p.home===from?to:p.home))bad.push(['home']);
}
const sum=a=>a.length?`${a.length} lần, TB ${(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2)}, dài nhất ${Math.max(...a)}`:'0';
console.log('nhanh nhất:',sum(st.quick),'| giữ viên đúng:',sum(st.keep),'| chỉ 3 viên:',sum(st.pure));
console.log('không có cách 3 viên:',noPure,'| cùng một viên:',same,'| cách nhanh làm lệch viên đúng:',brokeQ,'| lâu nhất',maxT,'ms, quá 300 ms:',slow);
let pd=0;for(let n=0;n<8;n++){const a=L.applyAlg(L.randomState(),['','x','z2 y',"y'"][n%4]),b0=L.applyAlg(a,L.randomScramble(12)),b=L.applyAlg(b0,['','y',"x'",'z'][n%4]);const r=Wish.path(a,b,300);if(L.applyAlg(L.applyAlg(a,r.hold),r.moves)!==b)bad.push(['path sai',n]);pd=Math.max(pd,r.moves.length)}
console.log('đường về trạng thái cũ: dài nhất',pd);console.log(bad.length?['SAI',bad.length,bad.slice(0,8)]:'tất cả đúng');
