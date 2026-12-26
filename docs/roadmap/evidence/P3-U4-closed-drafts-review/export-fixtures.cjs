const fs=require('fs'),vm=require('vm'),ts=require('../kidsCoding-restored/apps/web/node_modules/typescript');
const ids={342:'P3-U4-L01',346:'P3-U4-L02',348:'P3-U4-L03',352:'P3-U4-L04',355:'P3-U4-L05',358:'P3-U4-L06'},out={};
for(const [pr,id] of Object.entries(ids)){const s=fs.readFileSync('pr-'+pr+'-grade.ts','utf8'),code=ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};vm.runInNewContext(code,{exports:mod.exports});out[id]=mod.exports.pythonPracticeLessons[id];}
fs.writeFileSync('fixtures.json',JSON.stringify(out,null,2)+'\n')
