const fs=require('fs'),vm=require('vm'),ts=require('../kidsCoding-restored/apps/web/node_modules/typescript');
const ids={321:'P3-U3-L01',325:'P3-U3-L02',328:'P3-U3-L03',332:'P3-U3-L04',335:'P3-U3-L05',339:'P3-U3-L06'},out={};
for(const [pr,id] of Object.entries(ids)){const s=fs.readFileSync('pr-'+pr+'-grade.ts','utf8'),code=ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};vm.runInNewContext(code,{exports:mod.exports});out[id]=mod.exports.pythonPracticeLessons[id];}
fs.writeFileSync('fixtures.json',JSON.stringify(out,null,2)+'\n')
