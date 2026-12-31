// Liệt kê các câu cần dịch và báo câu nào chưa có bản tiếng Anh. node test/lang.js [in]
const fs=require('fs'),path=require('path'),acorn=require(process.env.ACORN||'/opt/node-tools/node_modules/acorn'),walk=require(process.env.ACORN_WALK||'/opt/node-tools/node_modules/acorn-walk');
const at=(f)=>path.join(__dirname,'../src',f),VI=/[À-ÖØ-öø-ỹĐđ]/,keys=new Map(),add=(k,w)=>{k=k.trim();if(k&&!keys.has(k))keys.set(k,w)};
for(const f of ['app.js','coach-ui.js','start.js','human.js','lessons.js','algs.js']){
  const src=fs.readFileSync(at(f),'utf8'),ast=acorn.parse(src,{ecmaVersion:2023}),line=(n)=>f+':'+src.slice(0,n.start).split('\n').length;
  walk.full(ast,(n)=>{
    if(n.type==='TaggedTemplateExpression'&&n.tag.name==='tt')add(n.quasi.quasis.reduce((a,q,i)=>`${a}{${i-1}}${q.value.cooked}`,'').replace(/^\{-1\}/,''),line(n));
    if(n.type==='Literal'&&typeof n.value==='string'&&VI.test(n.value)&&!/<\w/.test(n.value))add(n.value,line(n));
    if(n.type==='CallExpression'&&n.callee.name==='tr'&&n.arguments[0].type==='Literal')add(n.arguments[0].value,line(n));
    if(n.type==='TemplateLiteral'&&n.quasis.some(q=>/<\w/.test(q.value.cooked)))for(const m of n.quasis.map(q=>q.value.cooked).join('§').matchAll(/>([^<>§]+)<|aria-label="([^"§]+)"|>([^<>§]+)§/g)){const v=(m[1]||m[2]||m[3]||'').trim();if(VI.test(v))add(v,line(n))}
  });
}
const html=fs.readFileSync(at('index.html'),'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<head>[\s\S]*?<\/head>/g,'');
for(const m of html.matchAll(/>([^<>]+)<|(?:aria-label|placeholder|title)="([^"]+)"/g)){const v=(m[1]||m[2]).trim();if(/[a-zà-ỹ]/i.test(v)&&!/^(VI|US|English|Tiếng Việt|Ngôn ngữ, Language|R U2.*)$/.test(v))add(v,'index.html')}
['Xong','Giải Rubik','Đã có bản mới. Tải lại trang để dùng.'].forEach((k)=>add(k,'app.js'));
const EN=new Function(fs.readFileSync(at('en.js'),'utf8')+';return EN')();
const miss=[...keys].filter(([k])=>!(k in EN)),extra=Object.keys(EN).filter((k)=>!keys.has(k)),holes=(s)=>[...new Set((s.match(/\{\d+/g)||[]))].sort().join();
const bad=Object.entries(EN).filter(([k,v])=>holes(k)!==holes(v)||VI.test(v));
if(process.argv[2]==='in')console.log(JSON.stringify(miss.map(([k])=>k),null,0));
else{console.log(`${keys.size} câu, thiếu ${miss.length}, thừa ${extra.length}, chỗ điền lệch hoặc còn dấu tiếng Việt ${bad.length}`);miss.slice(0,20).forEach((x)=>console.log(' thiếu',x[1],x[0]));extra.slice(0,process.argv[2]==='all'?999:20).forEach((x)=>console.log(' thừa',x));bad.slice(0,20).forEach((x)=>console.log(' lệch',x));if(miss.length||bad.length)process.exitCode=1}
