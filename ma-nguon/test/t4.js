const L=require('./load')(['cube.js','scan.js'],['Scan','randomState','SOLVED','checkCube','fixFaceTurns']);
const {Scan}=L;const paint={U:[225,226,222],R:[190,18,45],F:[0,150,75],D:[240,205,20],L:[245,100,25],B:[10,75,175]};
const F='URFDLB';let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
function shot(s,warm,amb,noise,logo){const o={};F.split('').forEach((f,i)=>{const b=amb+rnd()*(1.05-amb);const tint=[1,1-warm*.22-rnd()*warm*.08,1-warm*.5-rnd()*warm*.1];
 o[f]=[...s.slice(i*9,i*9+9)].map((c,k)=>{const g=1+(k%3-1)*.07*(rnd()*2-1)+(Math.floor(k/3)-1)*.08;const glare=8+rnd()*10;let col=paint[c];if(logo&&f==='U'&&k===4)col=[120,60,90];return col.map((v,j)=>Math.max(0,Math.min(255,(v*b*g+glare)*tint[j]+(rnd()-.5)*noise)))})});return o}
for(const [name,w,a,n,l] of [['ngày',0,.8,8],['đèn ấm',.6,.7,10],['đèn rất ấm',1,.65,12],['tối',.4,.4,12],['logo tâm trắng',.3,.7,8,1],['ấm+tối+nhiễu',1,.45,22]]){
 let ok=0,wrong=0,flag=0,un=0,N=100;for(let i=0;i<N;i++){const s=L.randomState();const r=Scan.classify(shot(s,w,a,n,l));if(r.state===s)ok++;else{const bad=[...s].map((c,i)=>c!==r.state[i]?i:-1).filter(i=>i>=0);wrong+=bad.length;if(L.checkCube(r.state))flag++}un+=r.unsure.length}
 console.log(name,'đúng cả khối',ok+'/'+N,'ô sai',wrong,'phát hiện được',flag,'ô nghi ngờ TB',un/N)}
