// Node 24+ type stripping: export only checked-in P1 course/reference fixtures.
// Never accept external Python sources or user input.
import { p1U3Lessons } from '../../../../../apps/web/src/features/python-lab/p1-u3-lessons.ts'
import { p1U4Lessons } from '../../../../../apps/web/src/features/python-lab/p1-u4-lessons.ts'
const lessons = [...p1U3Lessons, ...p1U4Lessons]
const cases = lessons.flatMap(l => l.gates.flatMap((g, gate) => g.cases.map((c, index) => ({
  id: l.id, gate, index, inputs: c.inputs, expected: c.output,
  reference: l.demo.source, starter: g.starter
}))))
console.log(JSON.stringify(cases))
