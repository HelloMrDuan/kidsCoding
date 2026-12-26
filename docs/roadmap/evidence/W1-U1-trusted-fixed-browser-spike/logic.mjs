export function heroCard(hero){return hero.name+' | HP '+hero.hp+' | speed '+hero.speed}
export function damage(attack,defense){return Math.max(0,attack-defense)}
export function grade(question,answer){if(typeof answer!=='string'||answer.trim()==='')throw new Error('请输入答案');return answer.trim()===question.answer?1:0}
export function parseBank(text){const data=JSON.parse(text);if(!Array.isArray(data)||data.length<1||data.length>5||data.some(q=>!q||typeof q.question!=='string'||!q.question.trim()||typeof q.answer!=='string'||!q.answer.trim()))throw new Error('题库格式错误');return data.map(q=>({question:q.question,answer:q.answer}))}
export function makeCounter(){let count=0;return()=>++count}
