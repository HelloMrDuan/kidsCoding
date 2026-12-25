import {p1U3Lessons} from '../../../../../apps/web/src/features/python-lab/p1-u3-lessons.ts'
import {p1U4Lessons} from '../../../../../apps/web/src/features/python-lab/p1-u4-lessons.ts'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
for(const id of ['P1-U3-L05','P1-U3-L06','P1-U3-PROJECT','P1-U4-L06']){
 const l=[...p1U3Lessons,...p1U4Lessons].find(x=>x.id===id)
 if(!l)throw Error('Missing '+id)
 writeFileSync(join(process.argv[2],id+'.py'),l.demo.source)
}
