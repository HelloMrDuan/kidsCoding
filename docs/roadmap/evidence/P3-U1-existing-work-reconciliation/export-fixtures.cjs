const fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('../kidsCoding-restored/apps/web/node_modules/typescript');
function grade(dir){const src=fs.readFileSync(dir+'/python-multi-grade.ts','utf8');const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;const mod={exports:{}};vm.runInNewContext(code,{exports:mod.exports});return mod.exports.pythonPracticeLessons}
const main=grade('main'),l04=grade('l04'),l05=grade('l05'),src=fs.readFileSync('l04/python-multi.spec.ts','utf8');const m=src.match(/const L04_SOLUTION = (\[[\s\S]*?\]\.join\('\\n'\))/);if(!m)throw Error('solution missing');
const solution=vm.runInNewContext(m[1],{})
const fixtures={main:Object.fromEntries(['P3-U1-L01','P3-U1-L02','P3-U1-L03','P3-U2-L02'].map(id=>[id,main[id]])),l04:l04['P3-U1-L04'],l05:l05['P3-U1-L05'],l04OriginalE2ESolution:solution}
fs.writeFileSync('fixtures.json',JSON.stringify(fixtures,null,2)+'\n')
