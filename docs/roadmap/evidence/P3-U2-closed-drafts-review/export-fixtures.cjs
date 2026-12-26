const fs=require('fs'),vm=require('vm'),ts=require('../kidsCoding-restored/apps/web/node_modules/typescript');
const ids={300:'P3-U2-L01',305:'P3-U2-L03',310:'P3-U2-L04',314:'P3-U2-L05',318:'P3-U2-L06'},out={};
for(const [pr,id] of Object.entries(ids)){const s=fs.readFileSync('pr-'+pr+'-grade.ts','utf8'),code=ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};vm.runInNewContext(code,{exports:mod.exports});out[id]=mod.exports.pythonPracticeLessons[id];}
fs.writeFileSync('fixtures.json',JSON.stringify(out,null,2)+'\n')
