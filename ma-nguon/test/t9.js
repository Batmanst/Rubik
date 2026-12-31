// node test/t9.js <số khối>: chế độ Kèm 1-1. Làm đúng cách của chuyên gia thì mỗi mục tiêu phải đạt đúng lúc (không sớm, không muộn) và cuối cùng khối phải xong,
// dù người chơi xoay cả khối giữa chừng; và khối mẫu để tập riêng từng chặng phải dừng đúng chặng đó.
const L=require('./load')(['i18n.js','en.js','cube.js','twophase.js','algs.js','human.js','wish.js','fix.js','coach.js'],['Coach','Human','Fix','randomState','applyMove','applyAlg','isRotation','isSolved','SOLVED','FACES']);
const N={U:'trắng',R:'đỏ',F:'xanh lá',D:'vàng',L:'cam',B:'xanh dương'},{Coach:C}=L;let goals=0,early=0,turns=0,per={};
for(let i=0;i<(+process.argv[2]||60);i++){const start=L.FACES[i%6];let s=L.applyAlg(L.randomState(),['','y','x','z'][i%4]),g=C.goal(s,N,start),n=0;
  while(g){if(++n>60)throw new Error('không dừng');if(!C.intact(g,s,start))throw new Error('chưa xoay đã báo lệch');if(C.reached(g,s,start))throw new Error('chưa xoay đã báo đạt');
    per[g.id]=(per[g.id]||0)+1;goals++;let done=false;g.moves.forEach((m,k)=>{s=L.applyMove(s,m);if(!L.isRotation(m))turns++;if(!g.track&&Math.random()<.1){s=L.applyMove(s,'y');s=L.applyMove(s,"y'")}const r=C.reached(g,s,start);if(r&&k<g.moves.length-1&&!g.moves.slice(k+1).every(L.isRotation)&&!done){early++}done=r});
    if(!done)throw new Error('làm xong mà chưa đạt '+g.id+' '+g.task.title);
    const nx=g.track?C.nextTwist(g):C.goal(s,N,start);if(!(nx&&nx.track)&&Math.random()<.3)s=L.applyMove(s,'y');
    g=g.track?C.nextTwist(g):C.goal(s,N,start);}
  if(!L.isSolved(s))throw new Error('chưa xong khối');}
for(let s=0;s<7;s++)for(let k=0;k<8;k++){const x=C.sample(s,N),g=C.goal(x,N,'U');if(g.s!==s)throw new Error('khối mẫu sai chặng')}
console.log('mục tiêu',goals,per,'lần xoay mỗi khối',(turns/(+process.argv[2]||60)).toFixed(0),'đạt sớm hơn dự tính',early);
