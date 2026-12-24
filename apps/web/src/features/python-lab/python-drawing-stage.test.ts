import { expect, it } from 'vitest'
import { readDrawing } from './python-drawing-stage'

it('accepts only bounded drawing commands', () => {
  expect(readDrawing('LINE 0 0 480 360\nPOLYGON 2,2 3,3 4,2\nDOT 30 40 2\nDOT -1 8 9\nPOLYGON 2,2 3,3 500,8\nLINE NaN 0 480 360')).toEqual([
    {kind:'line',from:[0,0],to:[480,360]},
    {kind:'polygon',points:[[2,2],[3,3],[4,2]]},
    {kind:'dot',center:[30,40],radius:2},
  ])
})

it('reads drawing geometry from XML and discards script, event attributes and external resources', () => {
  const fromProgram = '<svg xmlns="http://www.w3.org/2000/svg"><script>test</script><circle cx="20" cy="30" r="4" onload="test()"/><image href="https://example.invalid/fake.png"/><line x1="1" y1="2" x2="3" y2="4"/></svg>'
  expect(readDrawing(fromProgram)).toEqual([{kind:'dot',center:[20,30],radius:4},{kind:'line',from:[1,2],to:[3,4]}])
})
