// node test/t1.js <số khối> <ms mỗi khối>
const L=require('./load')(['i18n.js','en.js','cube.js','twophase.js'],['applyAlg','applyMove','SOLVED','TwoPhase','randomState','checkCube','isSolved','toCubie','fromCubie','invAlg','fixFaceTurns','randomScramble','rotFace9']);
const {SOLVED,applyAlg}=L;
const eq=(a,b,m)=>{if(a!==b){console.log('FAIL',m);process.exitCode=1}else console.log('ok',m)};
eq(applyAlg(SOLVED,"R U R' U' ".repeat(6)),SOLVED,'sexy x6');
eq(applyAlg(SOLVED,"R L' x'"),applyAlg(SOLVED,"M"),"R L' x' = M");
eq(applyAlg(SOLVED,"r"),applyAlg(SOLVED,"L x"),'r = L x');
eq(applyAlg(SOLVED,"U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2"),"UBULURUFURURFRBRDRFUFLFRFDFDFDLDRDBDLULBLFLDLBUBRBLBDB",'superflip');
let t=Date.now();L.TwoPhase.warm();console.log('tables ms',Date.now()-t);
const N=+process.argv[2]||10,ms=+process.argv[3]||1500;const h={};let sum=0,first=0;
for(let i=0;i<N;i++){const s=L.randomState();let f=0;const t=Date.now();const r=L.TwoPhase.search(s,{timeMs:ms,onBetter:()=>{f=f||Date.now()-t}});if(!L.isSolved(applyAlg(s,r.moves)))throw 'unsolved';h[r.moves.length]=(h[r.moves.length]||0)+1;sum+=r.moves.length;first+=f}
console.log(ms+'ms: avg',(sum/N).toFixed(2),h,'first ms',(first/N).toFixed(0));
if(process.argv[4]){for(const a of ["R","R U","R2 L2 F2","M2 U M2 U2 M2 U M2","R U R' U'","R U F D L B R2 U"]){const s=applyAlg(SOLVED,a);const t=Date.now();const r=L.TwoPhase.search(L.fromCubie(L.toCubie(s)),{timeMs:4000});console.log(a,'->',r.moves.join(' '),r.proved?'chứng minh ngắn nhất':'',Date.now()-t+'ms')}
let ok=0;for(let i=0;i<60;i++){const s=L.randomState();let o='';for(let f=0;f<6;f++)o+=L.rotFace9(s.slice(f*9,f*9+9).split(''),i%2&&f>3?1+Math.floor(Math.random()*3):0).join('');if(L.fixFaceTurns(o).state===s)ok++}console.log('fixFaceTurns',ok+'/60')}
