// node test/t8.js <số khối>: giả làm người dùng nhầm một bước trong lời giải Người mới, rồi xem phần "khối của mình khác hình"
// có đưa ra đúng hình khối thật và cách gỡ có đưa khối về đúng chỗ trước khi nhầm không.
const L=require('./load')(['i18n.js','en.js','cube.js','twophase.js','algs.js','human.js','wish.js','fix.js'],['Fix','Human','Wish','randomState','applyMove','applyAlg','isRotation','invMove','SOLVED']);
const N={U:'trắng',R:'đỏ',F:'xanh lá',D:'vàng',L:'cam',B:'xanh dương'},{Fix,applyMove,applyAlg}=L,up=(s)=>applyAlg(s,L.Wish.hold(s,L.SOLVED));
const st={};let len=0,cnt=0,place=0,asks=0,left2=0;
for(let c=0;c<(+process.argv[2]||20);c++){
  const a=L.Human.analyze(L.randomState(),N),b=a.reduce((x,y)=>y.moves<x.moves?y:x),s0=null;
  for(const plan of a){const moves=plan.stages.flatMap(s=>s.tasks).flatMap(t=>t.parts).flatMap(p=>p.moves);let s=applyAlg(L.SOLVED,moves.map(L.invMove).reverse());const states=[s];for(const m of moves)states.push(s=applyMove(s,m));
    for(let n=0;n<40;n++){const k=Math.floor(Math.random()*moves.length),m=moves[k],turn=L.isRotation(m),half=m.endsWith('2'),kinds=turn?['skip',...(half?[]:['other'])]:['miss',half?'half':'back'],id=kinds[Math.floor(Math.random()*kinds.length)];
      let i=k+1,left=1+Math.floor(Math.random()*(n%4?6:25));while(i<moves.length&&left){if(!L.isRotation(moves[i]))left--;i++} // người dùng làm thêm vài bước rồi mới thấy khác
      const did={skip:[],miss:[],other:[L.invMove(m)],back:[L.invMove(m)],half:[m[0]]}[id],real=applyAlg(states[k],[...did,...moves.slice(k+1,i)]);
      const key=id;st[key]=st[key]||[0,0];st[key][1]++;if(up(real)===up(states[i])){st[key][0]++;continue}
      const g=[...Fix.guesses(states,moves,i),{id:'same',state:states[i]}].map(x=>({...x,look:applyAlg(x.state,L.Wish.hold(x.state,states[i]))})),at=g.findIndex(x=>up(x.state)===up(real));if(at<0)continue;st[key][0]++;cnt++;{const me=g[at].look;let l=g,a=0;while(l.length>2&&a<5){const c=Fix.askCell(l);if(c<0)break;a++;l=l.filter(x=>x.look[c]===me[c])}if(!l.includes(g[at]))throw new Error('lọc mất');asks+=a;left2=Math.max(left2,l.length);place+=l.length}
      const x=g[at];if(applyAlg(x.state,x.undo)!==states[x.k])throw new Error('gỡ sai '+id);len+=Fix.layers(x.undo);}
  }}
console.log('tìm ra / tổng',st,'số câu hỏi',(asks/cnt).toFixed(1),'số hình còn lại',(place/cnt).toFixed(1),'nhiều nhất',left2,'số lần xoay để gỡ',(len/cnt).toFixed(1));
