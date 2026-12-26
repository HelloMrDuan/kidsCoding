export const units=['clean','imbalance','overfit','compare','errors','card','project'];
export function make(seed,task) {
 const rows=(prefix,n,rare,mode)=>Array.from({length:n},(_,i)=>({id:prefix+seed+'-'+i,actual:i<n-rare?'常见':'少见',predicted:mode==='allCommon'?'常见':mode==='perfect'?(i<n-rare?'常见':'少见'):(i===n-1?'常见':i<n-rare?'常见':'少见')}));
 // Independent JS oracle, not a call back into the Python implementation.
 const expectedMetrics=a=>{
  const total=a.length,correct=a.filter(r=>r.actual===r.predicted).length,labels=['常见','少见'],counts=Object.fromEntries(labels.map(label=>[label,{total:a.filter(r=>r.actual===label).length,correct:a.filter(r=>r.actual===label&&r.predicted===label).length}]));
  const round=v=>Math.round(v*100)/100,recall=Object.fromEntries(labels.map(k=>[k,counts[k].total?round(counts[k].correct*100/counts[k].total):null]));
  return {total,correct,accuracy:total?round(correct*100/total):null,counts,recall,balancedRecall:labels.every(k=>recall[k]!==null)?round(labels.reduce((s,k)=>s+recall[k],0)/2):null,errors:a.filter(r=>r.actual!==r.predicted).map(r=>r.id)};
 };
 const data=[{id:'A'+seed,label:'常见',weight:100+seed},{id:'B'+seed,label:'少见',weight:200-seed},{id:'MISS'+seed,label:'常见'},{id:'A'+seed,label:'常见',weight:100},{id:'BAD'+seed,label:'未知',weight:42}];
 const clean={kept:['A'+seed,'B'+seed],rejected:['MISS'+seed,'A'+seed,'BAD'+seed]};
 if(task==='clean')return {inp:data,expected:clean};
 const imbalance=rows('i',10,2,'allCommon');const control=expectedMetrics(imbalance);
 if(task==='imbalance')return {inp:imbalance,expected:control};
 if(task==='overfit'){const a=rows('train',6,2,'perfect'),b=rows('new',6,2,'oneMiss');return{inp:{train:a,test:b},expected:{seen:expectedMetrics(a),unseen:expectedMetrics(b),disjoint:true}}}
 if(task==='compare'){const a=rows('A',10,2,'allCommon'),b=rows('B',10,5,'allCommon');return{inp:{a,b},expected:{a:expectedMetrics(a),b:expectedMetrics(b)}}}
 if(task==='errors')return{inp:imbalance,expected:{metric:control,reviewIDs:control.errors}};
 const card=(m,stages)=>({scope:'固定合成分类样例；非实际模型通用性能',metrics:m,stages,limitations:['类别分布不均','小型合成测试不能证明真实泛化'],humanReview:true});
 if(task==='card')return{inp:imbalance,expected:card(control,['固定规则','独立复验'])};
 return{inp:{rows:imbalance,data},expected:{data:clean,card:card(control,['数据检查','规则验证','待人工复核']),publish:false}};
}
