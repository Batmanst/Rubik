const L=require('./load')(['cube.js','algs.js'],['applyAlg','SOLVED','OLL','PLL','invAlg','toCubie','FACELETS','fromCubie']);global.fc=L.fromCubie;
const {SOLVED,applyAlg,OLL,PLL,invAlg,toCubie,FACELETS}=L;
// LL facelets: y==1
const ll=FACELETS.map((f,i)=>f.pos[1]===1?i:-1).filter(i=>i>=0), rest=[...Array(54).keys()].filter(i=>!ll.includes(i));
const f2lOK=s=>rest.every(i=>s[i]===SOLVED[i]);
const olKey=s=>{let k=[];for(let a=0;a<4;a++){k.push(ll.map(i=>s[i]==='U'?1:0).join(''));s=applyAlg(s,'U')}return k.sort()[0]};
const seen={};
for(const o of OLL){const s=applyAlg(SOLVED,invAlg(o.alg));if(!f2lOK(s)){console.log(o.id,'breaks F2L');continue}const k=olKey(s);if(seen[k])console.log(o.id,'same as',seen[k]);else seen[k]=o.id;}
// enumerate all
const all=new Set();for(let e=0;e<16;e++)for(let c=0;c<81;c++){const eo=[0,1,2,3].map(i=>e>>i&1);const co=[0,1,2,3].map(i=>Math.floor(c/3**i)%3);if(eo.reduce((a,b)=>a+b)%2||co.reduce((a,b)=>a+b)%3)continue;const {fromCubie}=L;const st=toCubie(SOLVED);eo.forEach((v,i)=>st.eo[i]=v);co.forEach((v,i)=>st.co[i]=v);all.add(olKey(global.fc(st)))}
console.log('OLL distinct',Object.keys(seen).length,'classes total (incl solved)',all.size,'missing',[...all].filter(k=>!seen[k]));
const plKey=s=>{const c=toCubie(s);let ks=[];for(let a=0;a<4;a++)for(let b=0;b<4;b++){let t=applyAlg(s,'U '.repeat(a));// pre AUF
 t=applyAlg(t,'U '.repeat(0));// relabel by post-rotation of colours
 const m={U:'U',D:'D'};const cyc='FLBR';for(let i=0;i<4;i++)m[cyc[i]]=cyc[(i+b)%4];ks.push([...t].filter((_,i)=>ll.includes(i)).map(x=>m[x]).join(''))}return ks.sort()[0]};
const sp={};for(const p of PLL){const s=applyAlg(SOLVED,invAlg(p.alg));if(!f2lOK(s)||![0,1,2,3,4,5,6,7,8].every(i=>s[i]==='U')){console.log(p.id,'not a PLL');continue}const k=plKey(s);if(sp[k])console.log(p.id,'same as',sp[k]);sp[k]=p.id;
 const c=toCubie(applyAlg(SOLVED,p.alg));console.log(p.id,'corners',c.cp.slice(0,4).join(''),'edges',c.ep.slice(0,4).join(''));}
console.log('PLL distinct',Object.keys(sp).length);
