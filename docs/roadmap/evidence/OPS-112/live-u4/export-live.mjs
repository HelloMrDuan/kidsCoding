import {p1U4Lessons} from '../../../../../apps/web/src/features/python-lab/p1-u4-lessons.ts'
const lesson=p1U4Lessons.find(l=>l.id==='P1-U4-L06')
if(!lesson)throw Error('Missing pinned capstone')
process.stdout.write(lesson.demo.source)
