/**
 * G3 单元 1 课程初始工程与标准解（RELEASE-105）。
 *
 * 初始工程写入 apps/web/public/scratch-samples/g3-*.sb3；标准解只在
 * 自动化测试里生成，不进入 public，避免把答案交给学生。所有脚本都是
 * 真实 Scratch 3 积木，由真实 VM 执行。
 */

import {
  add, addToList, and, broadcast, callProc, changeVar, changeXBy, changeYBy,
  createCloneOf, defineProc, deleteAllOfList, deleteClone, deleteOfList, eq, flag,
  forever, gotoXY, gt, hide, ifElse, ifThen, join, keyPressed, lt, multiply, not, or,
  random, repeat, repeatUntil, say, sayFor, setVar, setX, show,
  switchCostume as switchCostumeByName, touching, varOf, wait, whenBroadcast, whenClone,
  whenKey, xPosition, yPosition,
} from './project.mjs'

const script = (x, y, blocks) => ({ x, y, blocks })

// =====================================================================
// G3-U1-L03 列表管理背包
// =====================================================================

const BACKPACK = '背包'

function l03({ solution, step }) {
  const list = [
    ...(solution && step >= 2 ? [deleteAllOfList(BACKPACK)] : []),
    addToList(BACKPACK, '罗盘'),
    addToList(BACKPACK, solution ? '绳索' : '绳子'),
    ...(solution ? [addToList(BACKPACK, '钥匙')] : []),
    ...(solution && step >= 1 ? [deleteOfList(BACKPACK, 2)] : []),
  ]
  return {
    agent: 'KidsCoding G3-U1-L03',
    stageCostume: 'labBg',
    lists: [{ name: BACKPACK, value: [] }],
    listMonitors: [{ name: BACKPACK, x: 5, y: 5, width: 190, height: 130 }],
    sprites: [
      {
        name: '管理员',
        costume: 'robot',
        x: 0,
        y: -30,
        size: 90,
        scripts: [script(40, 40, [flag(), ...list])],
      },
    ],
  }
}

// =====================================================================
// G3-U1-L04 角色状态切换
// =====================================================================

const STATE = '状态'
const LIFE = '生命'

function l04({ solution, step }) {
  const movement = solution && step >= 1
    ? forever([ifThen(and(eq(varOf(STATE), 1), keyPressed('right arrow')), [changeXBy(6)]), wait(0.03)])
    : forever([ifThen(keyPressed('right arrow'), [changeXBy(6)]), wait(0.03)])

  const hazard = solution && step >= 2
    ? forever([
        ifThen(and(touching('尖刺'), not(eq(varOf(STATE), 2))), [
          setVar(STATE, 2),
          changeVar(LIFE, -1),
          changeXBy(-60),
          wait(1),
          setVar(STATE, 0),
        ]),
        wait(0.03),
      ])
    : forever([ifThen(touching('尖刺'), [setVar(STATE, 2), changeVar(LIFE, -1)]), wait(0.03)])

  const costumes = forever([
    ifThen(eq(varOf(STATE), 0), [switchCostumeByName('待机')]),
    ifThen(eq(varOf(STATE), 1), solution ? [switchCostumeByName('奔跑')] : []),
    ifThen(eq(varOf(STATE), 2), [switchCostumeByName(solution ? '受伤' : '待机')]),
    wait(0.03),
  ])

  return {
    agent: 'KidsCoding G3-U1-L04',
    stageCostume: 'roomBg',
    variables: [
      { name: STATE, value: 0 },
      { name: LIFE, value: 3 },
    ],
    monitors: [STATE, LIFE],
    sprites: [
      {
        name: '主角',
        costume: 'heroIdle',
        extraCostumes: ['heroRun', 'heroHurt'],
        x: -160,
        y: -50,
        rotationStyle: 'left-right',
        scripts: [
          script(30, 30, [flag(), setVar(STATE, 0), setVar(LIFE, 3), gotoXY(-160, -50), switchCostumeByName('待机'), show()]),
          script(30, 260, [flag(), movement]),
          script(300, 30, [flag(), hazard]),
          ...(costumes ? [script(300, 260, [flag(), costumes])] : []),
          script(30, 490, [
            flag(),
            forever([
              ifThen(and(keyPressed('right arrow'), not(eq(varOf(STATE), 2))), [setVar(STATE, 1)]),
              ifThen(and(not(keyPressed('right arrow')), eq(varOf(STATE), 1)), [setVar(STATE, 0)]),
              wait(0.03),
            ]),
          ]),
        ],
      },
      { name: '尖刺', costume: 'spike', x: 140, y: -70, scripts: [] },
    ],
  }
}

// =====================================================================
// G3-U1-L05 批量生成敌人
// =====================================================================

const ROSTER = '敌人名单'

function l05({ solution, step }) {
  const spawn = [
    flag(),
    ...(solution && step >= 2 ? [deleteAllOfList(ROSTER)] : []),
    setVar('已消灭', 0),
    setVar('存活', 0),
    setVar('编号', 0),
    ...(solution ? [] : [addToList(ROSTER, '敌人0')]),
    repeat(solution ? add(3, varOf('关卡')) : 3, [
      changeVar('编号', 1),
      createCloneOf('_myself_'),
      wait(0.2),
    ]),
  ]
  return {
    agent: 'KidsCoding G3-U1-L05',
    stageCostume: 'spaceBg',
    variables: [
      { name: '关卡', value: 2 },
      { name: '存活', value: 0 },
      { name: '已消灭', value: 0 },
      { name: '编号', value: 0 },
    ],
    lists: [{ name: ROSTER, value: [] }],
    monitors: ['存活', '已消灭'],
    listMonitors: [{ name: ROSTER, x: 5, y: 5, width: 170, height: 140 }],
    sprites: [
      {
        name: '敌机',
        costume: 'saucer',
        x: 0,
        y: 170,
        visible: false,
        scripts: [
          script(40, 40, spawn),
          script(40, 380, [
            whenClone(),
            changeVar('存活', 1),
            addToList(ROSTER, join('敌人', varOf('编号'))),
            gotoXY(-160, 170),
            changeXBy(multiply(80, add(varOf('编号'), -1))),
            show(),
            repeatUntil(touching('防御网'), [changeYBy(-4), wait(0.03)]),
            changeVar('存活', -1),
            changeVar('已消灭', 1),
            ...(solution && step >= 1 ? [deleteClone()] : []),
          ]),
        ],
      },
      { name: '防御网', costume: 'net', x: 0, y: -130, size: 100, scripts: [] },
      { name: '基地', costume: 'ship', x: 0, y: -158, size: 70, scripts: [] },
    ],
  }
}

// =====================================================================
// G3-U1-L06 星际防御小游戏
// =====================================================================

function l06({ solution, step }) {
  const fire = [
    flag(),
    forever([
      ifThen(and(keyPressed('space'), eq(varOf('冷却'), 0)), [
        ...(solution ? [createCloneOf('光弹')] : []),
        setVar('冷却', 1),
        wait(0.4),
        setVar('冷却', 0),
      ]),
      wait(0.05),
    ]),
  ]
  const restart = [
    whenKey('r'),
    ifThen(eq(varOf('游戏结束'), 1), [
      ...(solution && step >= 3
        ? [setVar('得分', 0), setVar(LIFE, 3), setVar('游戏结束', 0), setVar('冷却', 0), gotoXY(0, -145), broadcast('开始游戏')]
        : [setVar('得分', 0)]),
    ]),
  ]
  const win = solution && step >= 1
    ? [script(330, 30, [flag(), forever([ifThen(and(gt(varOf('得分'), 4), eq(varOf('游戏结束'), 0)), [setVar('游戏结束', 1), broadcast('胜利'), broadcast('清理')]), wait(0.05)])])]
    : []
  const lose = solution && step >= 2
    ? [script(330, 260, [flag(), forever([ifThen(and(lt(varOf(LIFE), 1), eq(varOf('游戏结束'), 0)), [setVar('游戏结束', 1), broadcast('失败'), broadcast('清理')]), wait(0.05)])])]
    : []

  return {
    agent: 'KidsCoding G3-U1-L06',
    stageCostume: 'spaceBg',
    variables: [
      { name: '得分', value: 0 },
      { name: LIFE, value: 3 },
      { name: '游戏结束', value: 0 },
      { name: '冷却', value: 0 },
      { name: '炮口x', value: 0 },
    ],
    monitors: ['得分', LIFE, '游戏结束'],
    sprites: [
      {
        name: '飞船',
        costume: 'ship',
        x: 0,
        y: -145,
        scripts: [
          script(30, 30, [flag(), setVar('得分', 0), setVar(LIFE, 3), setVar('游戏结束', 0), setVar('冷却', 0), gotoXY(0, -145), broadcast('开始游戏')]),
          script(30, 300, [
            flag(),
            forever([
              ifThen(keyPressed('left arrow'), [changeXBy(-8)]),
              ifThen(keyPressed('right arrow'), [changeXBy(8)]),
              ifThen(lt(xPosition(), -200), [setX(-200)]),
              ifThen(gt(xPosition(), 200), [setX(200)]),
              setVar('炮口x', xPosition()),
              wait(0.03),
            ]),
          ]),
          script(30, 800, fire),
          script(330, 520, restart),
          ...win,
          ...lose,
        ],
      },
      {
        name: '敌机',
        costume: 'saucer',
        x: 0,
        y: 170,
        visible: false,
        scripts: [
          script(40, 30, [flag(), hide()]),
          script(40, 150, [
            whenBroadcast('开始游戏'),
            repeatUntil(eq(varOf('游戏结束'), 1), [wait(1), createCloneOf('_myself_')]),
          ]),
          script(40, 330, [
            whenClone(),
            gotoXY(random(-170, 170), 170),
            show(),
            repeatUntil(or(lt(yPosition(), -170), touching('光弹')), [changeYBy(-3), wait(0.02)]),
            ifElse(touching('光弹'), [changeVar('得分', 1)], [changeVar(LIFE, -1)]),
            deleteClone(),
          ]),
          script(40, 720, [whenBroadcast('清理'), deleteClone()]),
        ],
      },
      {
        name: '光弹',
        costume: 'bolt',
        x: 0,
        y: -110,
        visible: false,
        scripts: [
          script(40, 30, [flag(), hide()]),
          script(40, 180, [
            whenClone(),
            gotoXY(varOf('炮口x'), -110),
            show(),
            repeatUntil(gt(yPosition(), 175), [changeYBy(12), wait(0.02)]),
            deleteClone(),
          ]),
          script(40, 460, [whenBroadcast('清理'), deleteClone()]),
        ],
      },
      {
        name: '字幕员',
        costume: 'badge',
        x: 0,
        y: 120,
        size: 60,
        scripts: [
          script(40, 30, [whenBroadcast('开始游戏'), say('')]),
          script(40, 160, [whenBroadcast('胜利'), sayFor('胜利！击退五艘敌机', 3)]),
          script(40, 300, [whenBroadcast('失败'), sayFor('失败…生命用完了', 3)]),
        ],
      },
    ],
  }
}

// =====================================================================
// 导出
// =====================================================================

const BUILDERS = {
  'G3-U1-L03': l03,
  'G3-U1-L04': l04,
  'G3-U1-L05': l05,
  'G3-U1-L06': l06,
}

export function buildUnit1Project(lessonId, { solution = false, step = 99 } = {}) {
  const builder = BUILDERS[lessonId]
  if (!builder) throw new Error(`暂不生成该课工程：${lessonId}`)
  return builder({ solution, step })
}

export const UNIT1_LESSONS = ['G3-U1-L01', 'G3-U1-L03', 'G3-U1-L04', 'G3-U1-L05', 'G3-U1-L06']
