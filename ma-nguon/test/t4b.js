// Logo che tâm trắng nhiều mức: cả màu ô tâm bị đọc thành một màu khác hẳn.
const L=require('./load')(['cube.js','scan.js'],['Scan','randomState','rotFace9']);const {Scan}=L;
const paint={U:[225,226,222],R:[190,18,45],F:[0,150,75],D:[240,205,20],L:[245,100,25],B:[10,75,175],K:[30,30,34]},F='URFDLB';let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const shot=(s,warm,amb,noise,logo)=>{const o={};F.split('').forEach((f,i)=>{const b=amb+rnd()*(1.05-amb),tint=[1,1-warm*.22-rnd()*warm*.08,1-warm*.5-rnd()*warm*.1];
 o[f]=[...s.slice(i*9,i*9+9)].map((c,k)=>{const g=1+(k%3-1)*.07*(rnd()*2-1)+(Math.floor(k/3)-1)*.08,gl=8+rnd()*10;const col=logo&&f==='U'&&k===4?paint[logo]:paint[c];return col.map((v,j)=>Math.max(0,Math.min(255,(v*b*g+gl)*tint[j]+(rnd()-.5)*noise)))})});return o};
for(const [name,w,a,n] of [['ngày',0,.8,8],['đèn ấm',.6,.7,10],['đèn rất ấm',1,.65,12],['tối',.4,.4,12]]){const row=[];for(const logo of 'RFDLBK'){let ok=0;for(let i=0;i<60;i++){const s=L.randomState();if(Scan.classify(shot(s,w,a,n,logo)).state===s)ok++}row.push(logo+' '+ok+'/60')}console.log(name,row.join('  '))}
// cùng một mặt chụp hai lần dưới hai mức sáng, và hai mặt khác nhau
let hit=0,miss=0,N=400;for(let i=0;i<N;i++){const s=L.randomState(),a=shot(s,.5,.6,12),b=shot(s,.5,.6,12),f=F[i%6],g=F[(i+1+i%5)%6];if(Scan.sameFace(a[f],L.rotFace9(b[f],i%4)))hit++;if(Scan.sameFace(a[f],b[g]))miss++}
console.log('nhận ra cùng mặt',hit+'/'+N,'nhầm mặt khác',miss+'/'+N);
