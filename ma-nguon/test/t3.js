// node test/t3.js <số khối> : hai cách giải của người, và phần đánh giá 6 mặt
const L=require('./load')(['i18n.js','en.js','cube.js','twophase.js','algs.js','human.js'],['applyAlg','SOLVED','Human','randomState','isSolved','invAlg','isRotation','parseAlg','FACES']);
const N={U:'trắng',R:'đỏ',F:'xanh lá',D:'vàng',L:'cam',B:'xanh dương'};
const {applyAlg,Human,isSolved,SOLVED}=L;const cnt=+process.argv[2]||60;
const easy=['','R','U',"R U R' U'","M2 U M2 U2 M2 U M2","F2 B2"].map(a=>a?applyAlg(SOLVED,a):SOLVED);
const turns=(st)=>st.flatMap(x=>x.groups.flatMap(g=>g.moves)).filter(m=>!L.isRotation(m)).length;
const check=(s,st)=>{const mv=st.flatMap(x=>x.groups.flatMap(g=>g.moves));if(!isSolved(applyAlg(s,mv)))throw new Error('CHƯA GIẢI '+s);for(const x of st)for(const t of x.tasks){const txt=[t.title,t.see,t.why,...t.parts.map(p=>p.note)].join(' ');if(/undefined|null|NaN/.test(txt)||(x.id!=='hold'&&t.why===''&&process.argv[4]!=='c'))throw new Error('lời thiếu: '+x.id+' '+txt)}};
let w=0,b=0,c=0,mx=0,tm=0,parts={},pick={};
for(let i=0;i<cnt;i++){const s=i<easy.length&&process.argv[4]!=='r'?Human.norm(easy[i]):L.randomState();const t=Date.now();const a=Human.analyze(s,N);tm+=Date.now()-t;
 for(const f of a){check(s,f.stages);if(turns(f.stages)!==f.moves)throw 'đếm sai'}
 const best=a.reduce((x,y)=>y.moves<x.moves?y:x);w+=a[0].moves;b+=best.moves;mx=Math.max(mx,best.moves);pick[best.face]=(pick[best.face]||0)+1;
 for(const x of a[0].stages)parts[x.id]=(parts[x.id]||0)+x.groups.flatMap(g=>g.moves).length;
 const cf=Human.cfop(s,N);if(!isSolved(applyAlg(s,cf.flatMap(x=>x.groups.flatMap(g=>g.moves)))))throw 'cfop';c+=turns(cf)}
console.log('đúng',cnt*6,'lời giải cơ bản. TB trắng',(w/cnt).toFixed(1),'mặt tốt nhất',(b/cnt).toFixed(1),'dài nhất',mx,'cfop',(c/cnt).toFixed(1),'ms phân tích',(tm/cnt).toFixed(0),pick,Object.fromEntries(Object.entries(parts).map(([a,b])=>[a,(b/cnt).toFixed(1)])));
if(process.argv[3]){const s=L.randomState();for(const st of Human.layer(s,N,process.argv[3])){console.log('##',st.title,'|',st.check);for(const t of st.tasks){console.log(' >',t.title,'|',t.see,'|',t.why);for(const g of t.parts)console.log('      ',g.moves.join(' '),'—',g.note)}}}
