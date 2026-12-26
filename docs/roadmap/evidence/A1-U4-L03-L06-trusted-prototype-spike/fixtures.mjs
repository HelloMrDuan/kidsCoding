export const units=['prototype','failures','boundaries','defense','project'];
export function make(seed,task){
 const card=(id,feature,label,permission='fictional-authorized',kind='card')=>({id:id+seed,feature,label,permission,kind});
 const train=[card('a',20+seed,'知识卡'),card('b',25+seed,'知识卡'),card('c',70+seed,'活动卡'),card('d',75+seed,'活动卡'),card('unlicensed',48+seed,'知识卡','unknown')];
 const t=(id,feature,expected,permission='fictional-authorized',kind='card')=>({...card(id,feature,null,permission,kind),expected});
 const tests=[t('easy1',22+seed,'知识卡'),t('easy2',73+seed,'活动卡'),t('gap',48+seed,null),t('wrong-label',24+seed,'活动卡'),t('unknown',25+seed,null,'unknown'),t('personal-placeholder',20+seed,null,'fictional-authorized','personal-placeholder')];
 const rows=[{id:'easy1'+seed,expected:'知识卡',state:'classified',label:'知识卡'},{id:'easy2'+seed,expected:'活动卡',state:'classified',label:'活动卡'},{id:'gap'+seed,expected:null,state:'review',label:null},{id:'wrong-label'+seed,expected:'活动卡',state:'classified',label:'知识卡'},{id:'unknown'+seed,expected:null,state:'blocked',label:null},{id:'personal-placeholder'+seed,expected:null,state:'blocked',label:null}];
 const decisions=rows.map(({expected,...r})=>r);
 const evalResult={rows,correct:2,wrong:1,review:1,blocked:2};
 const report={goal:'虚构校园图卡分类；不处理真实个人信息',data:'明确许可合成样例',evaluation:evalResult,limitations:['仅一种虚构数值特征','不确定时转人工','固定测试不代表真实泛化'],publish:false};
 const expected=task==='prototype'||task==='boundaries'?decisions:task==='failures'?evalResult:report;
 return {inp:{train,tests},expected}
}
