import {p1U3Lessons} from '../../../../../apps/web/src/features/python-lab/p1-u3-lessons.ts'
const lesson=p1U3Lessons.find(l=>l.id==='P1-U3-L06')
if(!lesson)throw Error('Missing pinned capstone')
process.stdout.write(lesson.demo.source)
