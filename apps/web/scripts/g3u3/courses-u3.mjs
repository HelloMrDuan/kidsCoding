/**
 * G3 单元 3「科学实验室」六个初始/示范工程（RELEASE-105）。
 *
 * 每个 lesson 返回一份 ProjectSpec；solution=false 是学生拿到的初始工程，
 * solution=true 是判定自测用的完成工程（按 step 逐级补齐）。所有积木都由
 * 真实 scratch-vm 执行，构建器不做行为模拟。
 */

import {
  V, add, addToList, and, broadcast, changeVar, changeXBy, changeYBy, createCloneOf, deleteAllOfList, deleteClone,
  divide, eq, flag, forever, gotoXY, gt, hide, ifThen, join, keyPressed, listLength, lt, mathop, mod,
  multiply, random, repeatUntil, say, setSize, setVar, setX, show, subtract, switchBackdrop,
  switchCostume, wait, whenBroadcast, whenClone, whenKey, xPosition, yPosition,
} from './project.mjs'

function resetStage(backdrop, extra = []) {
  return [{ x: 20, y: 20, blocks: [flag(), switchBackdrop(backdrop), ...extra] }]
}

// ---- G3-U3-L01 模拟昼夜温度 ----

function l01({ solution = false, step = 99 } = {}) {
  const nightFix = solution && step >= 0
  const moveSun = solution && step >= 1
  const record = solution && step >= 2
  // 修复前太阳永远不落山：时间到 24 就清零，永远达不到 24 的严格大于。
  const nightThreshold = nightFix ? 17.9 : 24
  const sunScript = moveSun
    ? [setX(subtract(multiply(V('时间'), 15), 180))]
    : []
  const recordScript = record
    ? [
      ifThen(gt(V('温度'), V('最高温')), [setVar('最高温', V('温度'))]),
      ifThen(lt(V('温度'), V('最低温')), [setVar('最低温', V('温度'))]),
    ]
    : []
  return {
    agent: 'G3-U3-L01',
    stageCostumes: ['sky-day', 'sky-night'],
    stageCostume: 'sky-day',
    variables: [
      { name: '时间', value: 6 }, { name: '温度', value: 20 }, { name: '白天', value: 1 },
      { name: '最高温', value: 20 }, { name: '最低温', value: 20 },
    ],
    monitors: ['时间', '温度'],
    stageScripts: resetStage('白天'),
    sprites: [
      {
        name: '太阳', costume: 'sun', x: -150, y: 100,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(-150, 100), show()] },
          { x: 20, y: 120, blocks: [flag(), forever([
            changeVar('时间', 0.25),
            ifThen(gt(V('时间'), 24), [setVar('时间', 0)]),
            ifThen(and(gt(V('时间'), 5), lt(V('时间'), 18)), [
              setVar('白天', 1), switchBackdrop('白天'),
            ]),
            ifThen(gt(V('时间'), nightThreshold), [
              setVar('白天', 0), switchBackdrop('夜晚'),
            ]),
            ifThen(eq(V('白天'), 1), [changeVar('温度', 0.2)]),
            ifThen(eq(V('白天'), 0), [changeVar('温度', -0.4)]),
            ifThen(gt(V('温度'), 35), [setVar('温度', 35)]),
            ifThen(lt(V('温度'), 5), [setVar('温度', 5)]),
            ...sunScript,
            ...recordScript,
            wait(0.03),
          ])] },
        ],
      },
      {
        name: '月亮', costume: 'moon', x: 150, y: 100, visible: false,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(150, 100), forever([
            ifThen(eq(V('白天'), 0), [show()]),
            ifThen(eq(V('白天'), 1), [hide()]),
            wait(0.03),
          ])] },
        ],
      },
      {
        name: '温度计', costume: 'thermometer', x: 210, y: -60,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(210, -60), show(), forever([
            say(join('现在 ', join(V('温度'), ' 度'))),
            wait(0.3),
          ])] },
        ],
      },
    ],
  }
}

// ---- G3-U3-L02 雨滴落下规律 ----

function l02({ solution = false, step = 99 } = {}) {
  const falling = solution && step >= 0
  const randomX = solution && step >= 1
  const report = solution && step >= 2
  const dy = falling ? -8 : 8
  const spawnX = randomX ? random(-180, 180) : 0
  return {
    agent: 'G3-U3-L02',
    stageCostumes: ['rainy-sky'],
    stageCostume: 'rainy-sky',
    variables: [{ name: '雨滴数', value: 0 }, { name: '落地数', value: 0 }],
    monitors: ['雨滴数', '落地数'],
    stageScripts: resetStage('雨天'),
    sprites: [
      {
        name: '云', costume: 'cloud', x: 0, y: 150,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, 150), show(),
            setVar('雨滴数', 0), setVar('落地数', 0), forever([
              changeVar('雨滴数', 1),
              createCloneOf('雨滴'),
              wait(0.06),
            ])] },
        ],
      },
      {
        name: '雨滴', costume: 'raindrop', x: 0, y: 160, visible: false,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), hide()] },
          { x: 20, y: 140, blocks: [whenClone(), gotoXY(spawnX, 160), show(),
            repeatUntil(lt(yPosition(), -140), [changeYBy(dy)]),
            changeVar('落地数', 1),
            ...(report ? [ifThen(eq(mod(V('落地数'), 5), 0), [say('雨越下越大')])] : []),
            hide(), deleteClone()] },
        ],
      },
    ],
  }
}

// ---- G3-U3-L03 掷骰子概率实验 ----

function l03({ solution = false, step = 99 } = {}) {
  const faceFix = solution && step >= 0
  const recordList = solution && step >= 1
  const summarize = solution && step >= 2
  const maxFace = faceFix ? 6 : 5
  return {
    agent: 'G3-U3-L03',
    stageCostumes: ['table'],
    stageCostume: '实验桌',
    variables: [{ name: '点数', value: 0 }, { name: '掷次数', value: 0 }, { name: '六次数', value: 0 }],
    lists: [{ name: '结果', value: [] }],
    monitors: ['点数', '掷次数', '六次数'],
    stageScripts: resetStage('实验桌'),
    sprites: [
      {
        name: '骰子', costume: 'dice-1',
        extraCostumes: ['dice-2', 'dice-3', 'dice-4', 'dice-5', 'dice-6'],
        x: 0, y: 0,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, 0), show(), switchCostume('骰子1'),
            setVar('掷次数', 0), setVar('六次数', 0), deleteAllOfList('结果'), forever([
              ifThen(keyPressed('space'), [
                setVar('点数', random(1, maxFace)),
                switchCostume(join('骰子', V('点数'))),
                changeVar('掷次数', 1),
                ifThen(eq(V('点数'), 6), [changeVar('六次数', 1)]),
                ...(recordList ? [addToList('结果', V('点数'))] : []),
                ...(summarize
                  ? [say(join('这次 ', join(V('点数'), join(' 点，6 出现 ', join(V('六次数'), ' 次')))))]
                  : [say(V('点数'))]),
                wait(0.2),
              ]),
              wait(0.03),
            ])] },
        ],
      },
    ],
  }
}

// ---- G3-U3-L04 小球反弹物理 ----

function l04({ solution = false, step = 99 } = {}) {
  const bottomFix = solution && step >= 0
  const speedUp = solution && step >= 1
  const speak = solution && step >= 2
  const bounceY = bottomFix ? 2 : -2
  const factor = speedUp ? -1.25 : -1
  const bounce = (op) => {
    const blocks = [setVar(op, multiply(V(op), factor)), changeVar('反弹次数', 1)]
    if (speak) blocks.push(say(join('反弹 ', V('反弹次数'))))
    return blocks
  }
  return {
    agent: 'G3-U3-L04',
    stageCostumes: ['science-lab'],
    stageCostume: '科学展厅',
    variables: [
      { name: '速度x', value: 3 }, { name: '速度y', value: 2 }, { name: '反弹次数', value: 0 },
    ],
    monitors: ['速度x', '速度y', '反弹次数'],
    stageScripts: resetStage('科学展厅'),
    sprites: [
      {
        name: '小球', costume: 'ball', x: 0, y: 0,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, 0), show(),
            setVar('速度x', 3), setVar('速度y', 2), setVar('反弹次数', 0), forever([
              changeXBy(V('速度x')),
              changeYBy(V('速度y')),
              ifThen(gt(xPosition(), 200), bounce('速度x')),
              ifThen(lt(xPosition(), -200), bounce('速度x')),
              ifThen(gt(yPosition(), 130), bounce('速度y')),
              ifThen(lt(yPosition(), -130), [setVar('速度y', bounceY), changeVar('反弹次数', 1),
                ...(speak ? [say(join('反弹 ', V('反弹次数')))] : [])]),
              wait(0.03),
            ])] },
        ],
      },
    ],
  }
}

// ---- G3-U3-L05 生态食物链模拟 ----

function l05({ solution = false, step = 99 } = {}) {
  const foxFix = solution && step >= 0
  const grassBreeding = solution && step >= 1
  const record = solution && step >= 2
  const foxCondition = foxFix ? gt(V('兔'), 3) : gt(V('兔'), 30)
  const breeding = grassBreeding ? mathop('floor', divide(V('草'), 10)) : 1
  return {
    agent: 'G3-U3-L05',
    stageCostumes: ['meadow'],
    stageCostume: '草地',
    variables: [
      { name: '草', value: 20 }, { name: '兔', value: 5 }, { name: '狐', value: 2 }, { name: '年', value: 0 },
    ],
    lists: [{ name: '生态记录', value: [] }],
    monitors: ['草', '兔', '狐', '年'],
    stageScripts: resetStage('草地'),
    sprites: [
      {
        name: '草', costume: 'grass', x: -150, y: -100,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(-150, -100), show(), forever([
            changeVar('年', 1),
            changeVar('草', 8),
            changeVar('草', multiply(V('兔'), -1)),
            ifThen(lt(V('草'), 0), [setVar('草', 0)]),
            ifThen(gt(V('草'), 40), [setVar('草', 40)]),
            ifThen(and(gt(V('兔'), 0), gt(V('草'), 2)), [
              changeVar('草', -2), changeVar('兔', breeding),
            ]),
            ifThen(gt(V('兔'), 20), [setVar('兔', 20)]),
            wait(0.03),
          ])] },
        ],
      },
      {
        name: '兔子', costume: 'rabbit', x: 0, y: -100,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, -100), show(), forever([
            setSize(add(60, multiply(V('兔'), 4))),
            ifThen(gt(V('兔'), 0), [show()]),
            ifThen(eq(V('兔'), 0), [hide()]),
            ifThen(and(gt(V('狐'), 0), foxCondition), [changeVar('兔', -1), changeVar('狐', 1)]),
            ifThen(lt(V('兔'), 0), [setVar('兔', 0)]),
            ifThen(gt(V('狐'), 10), [setVar('狐', 10)]),
            ifThen(and(gt(V('狐'), 0), lt(V('兔'), 3)), [changeVar('狐', -1)]),
            ifThen(lt(V('狐'), 0), [setVar('狐', 0)]),
            wait(0.03),
          ])] },
        ],
      },
      {
        name: '狐狸', costume: 'fox', x: 150, y: -100,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(150, -100), show(), forever([
            setSize(add(60, multiply(V('狐'), 5))),
            ifThen(gt(V('狐'), 0), [show()]),
            ifThen(eq(V('狐'), 0), [hide()]),
            ...(record ? [ifThen(eq(mod(V('年'), 10), 0), [addToList('生态记录', V('兔'))])] : []),
            wait(0.03),
          ])] },
        ],
      },
    ],
  }
}

// ---- G3-U3-L06 科学互动展板 ----

function l06({ solution = false, step = 99 } = {}) {
  const nameFix = solution && step >= 0
  const facts = solution && step >= 1
  const finish = solution && step >= 2
  const third = nameFix ? '骰子' : '雨滴'
  const panelCostume = { 1: 'panel-sun', 2: 'panel-rain', 3: 'panel-dice' }
  const panel = (name, key, keyName, fact, x) => ({
    name,
    costume: panelCostume[key],
    x,
    y: 60,
    scripts: [
      { x: 20, y: 20, blocks: [whenKey(key), setVar('当前展区', keyName),
        addToList('已参观', keyName), broadcast('讲解'),
        ...(facts ? [say(fact)] : []),
        ...(finish ? [ifThen(eq(listLength('已参观'), 3), [say('三个展区都参观完了')])] : [])] },
    ],
  })
  return {
    agent: 'G3-U3-L06',
    stageCostumes: ['science-lab'],
    stageCostume: '科学展厅',
    variables: [{ name: '当前展区', value: '大厅' }],
    lists: [{ name: '已参观', value: [] }],
    monitors: ['当前展区'],
    stageScripts: resetStage('科学展厅', finish ? [deleteAllOfList('已参观')] : []),
    sprites: [
      panel('太阳展板', '1', '太阳', '太阳给地球带来光和热', -150),
      panel('雨滴展板', '2', '雨滴', '雨滴从云里落下形成雨', 0),
      { ...panel('骰子展板', '3', third, '骰子每一面出现的概率相近', 150) },
      {
        name: '讲解员', costume: 'guide', x: 0, y: -100,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, -100), show()] },
          { x: 20, y: 120, blocks: [whenBroadcast('讲解'), say(join('现在参观 ', V('当前展区')))] },
        ],
      },
    ],
  }
}

export const UNIT3_LESSONS = ['G3-U3-L01', 'G3-U3-L02', 'G3-U3-L03', 'G3-U3-L04', 'G3-U3-L05', 'G3-U3-L06']

const builders = {
  'G3-U3-L01': l01,
  'G3-U3-L02': l02,
  'G3-U3-L03': l03,
  'G3-U3-L04': l04,
  'G3-U3-L05': l05,
  'G3-U3-L06': l06,
}

export function buildUnit3Project(lesson, options = {}) {
  const builder = builders[lesson]
  if (!builder) throw new Error(`未知课程：${lesson}`)
  return builder(options)
}
