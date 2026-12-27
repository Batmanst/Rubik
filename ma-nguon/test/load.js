const fs=require('fs'),vm=require('vm'),path=require('path');
module.exports=(files,names)=>{const src=files.map(f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8')).join('\n');
return vm.runInThisContext('(()=>{'+src+'\nreturn {'+names.join(',')+'}})()');};
