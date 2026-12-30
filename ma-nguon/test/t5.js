// mọi demo phải đúng với điều bài học nói
const L=require('./load')(['i18n.js','en.js','cube.js','twophase.js','algs.js','human.js','lessons.js'],['LESSONS','FOCUS','BASE','applyAlg','invAlg','Human','toCubie','SOLVED','describeMove','fi','parseAlg','FACELETS','OLL','PLL']);
const {LESSONS,BASE,applyAlg,invAlg,Human,toCubie,fi}=L;
for(const l of LESSONS)for(const b of l.blocks)for(const d of b.demos||[]){const s=Human.norm(applyAlg(BASE,invAlg(d.alg)));const c=toCubie(s);
 const y=['U2','U4','U6','U8'].map(k=>s[fi(k)]==='U'?1:0).join('');
 const f2l=[4,5,6,7].filter(k=>c.cp[k]===k&&!c.co[k]).length+'/'+[8,9,10,11].filter(k=>c.ep[k]===k&&!c.eo[k]).length;const cr=[4,5,6,7].filter(k=>c.ep[k]===k&&!c.eo[k]).length;
 console.log(l.id.padEnd(16),d.name.padEnd(26),d.alg.slice(0,30).padEnd(31),'cross',cr,'góc/cạnh F2L',f2l,'vàng B,L,R,F',y,'URF: viên',c.cp[0],'hướng',c.co[0],'| UF viên',c.ep[1],'hướng',c.eo[1])}
