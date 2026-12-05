/**
 * G3 单元 2「奇幻城堡」六个初始/示范工程（RELEASE-105）。
 *
 * 每个 lesson 返回一份 ProjectSpec；solution=false 是学生拿到的初始工程，
 * solution=true 是判定自测用的完成工程（按 step 逐级补齐）。所有积木都由
 * 真实 scratch-vm 执行，构建器不做行为模拟。
 */

import {
  V, add, addToList, and, broadcast, changeVar, changeXBy, changeYBy, deleteAllOfList,
  eq, flag, forever, gotoXY, gt, hide, ifThen, keyPressed, listLength, lt, not,
  ofObject, repeat, say, setVar, setY, show, switchBackdrop, switchCostume, touching, wait, whenBroadcast, whenKey,
  xPosition,
} from './project.mjs'

const START = { x: -160, y: -120 }
const KEY_SLOTS = [
  { name: '钥匙1', x: -120, y: -120 },
  { name: '钥匙2', x: 0, y: -120 },
  { name: '钥匙3', x: 60, y: -120 },
]
const DOOR = { x: 200, y: -100 }

function heroMoveScripts() {
  return [
    { x: 20, y: 20, blocks: [flag(), gotoXY(START.x, START.y), show()] },
    { x: 20, y: 160, blocks: [flag(), forever([
      ifThen(keyPressed('right arrow'), [changeXBy(6), switchCostume('行走')]),
      ifThen(keyPressed('left arrow'), [changeXBy(-6), switchCostume('行走')]),
      ifThen(keyPressed('up arrow'), [changeYBy(6)]),
      ifThen(keyPressed('down arrow'), [changeYBy(-6)]),
      wait(0.03),
    ])] },
  ]
}

function keySprites(collect) {
  return KEY_SLOTS.map((slot, index) => ({
    name: slot.name,
    costume: 'key',
    x: slot.x,
    y: slot.y,
    visible: false,
    scripts: [
      { x: 20, y: 20, blocks: [flag(), gotoXY(slot.x, slot.y), show(), forever([
        ifThen(touching('勇者'), collect(slot.name, index)),
        wait(0.03),
      ])] },
    ],
  }))
}

function doorScript(needs) {
  return [
    { x: 20, y: 20, blocks: [flag(), switchCostume('关门'), forever([
      ifThen(eq(listLength('背包'), needs), [switchCostume('开门'), broadcast('开门')]),
      wait(0.03),
    ])] },
  ]
}

function stageScripts({ state = true } = {}) {
  return [{ x: 20, y: 20, blocks: [flag(), ...(state ? [setVar('游戏状态', 0)] : []), switchBackdrop('城堡大厅')] }]
}

// ---- G3-U2-L01 设计关卡入口 ----

function l01({ solution = false, step = 99 } = {}) {
  const complete = solution && step >= 0
  const guard = solution && step >= 1
  const victory = solution && step >= 2
  const startTransitions = complete
    ? [setVar('游戏状态', 1), switchBackdrop('塔楼'), broadcast('出发')]
    : [setVar('游戏状态', 1)]
  return {
    agent: 'G3-U2-L01',
    stageCostumes: ['castle-hall', 'castle-tower', 'castle-victory'],
    stageCostume: 'castle-hall',
    variables: [{ name: '游戏状态', value: 0 }],
    monitors: ['游戏状态'],
    stageScripts: stageScripts(),
    sprites: [
      {
        name: '路牌', costume: 'sign', x: 0, y: 120,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, 120), show(), say('按空格开始')] },
          { x: 20, y: 180, blocks: [whenKey('space'),
            ...(guard ? [ifThen(eq(V('游戏状态'), 0), startTransitions)] : startTransitions)] },
          { x: 20, y: 330, blocks: [whenBroadcast('出发'), say('收到，出发！')] },
        ],
      },
      {
        name: '勇者', costume: 'hero-idle', extraCostumes: ['hero-walk', 'hero-hurt'],
        x: START.x, y: START.y,
        scripts: [
          ...heroMoveScripts(),
          ...(victory ? [{ x: 420, y: 20, blocks: [flag(), forever([
            ifThen(and(gt(xPosition(), 150), eq(V('游戏状态'), 1)), [
              setVar('游戏状态', 2), switchBackdrop('胜利庭院'), broadcast('胜利'),
            ]),
            wait(0.03),
          ])] }] : []),
        ],
      },
    ],
  }
}

// ---- G3-U2-L02 多背景切换 ----

function l02({ solution = false, step = 99 } = {}) {
  const mapped = solution && step >= 0
  const named = solution && step >= 1
  const guarded = solution && step >= 2
  const mapping = mapped
    ? { 出发: '塔楼', 失败: '地牢', 胜利: '胜利庭院' }
    : { 出发: '地牢', 失败: '塔楼', 胜利: '城堡大厅' }
  const receiver = (name, y) => {
    const blocks = [whenBroadcast(name), switchBackdrop(mapping[name])]
    if (named) blocks.push(setVar('背景名', mapping[name]))
    return { x: 20, y, blocks }
  }
  const press = (key, name, y, withGuard) => ({
    x: 260, y,
    blocks: [whenKey(key), ...(withGuard
      ? [ifThen(not(eq(V('当前关卡'), key)), [setVar('当前关卡', key), broadcast(name)])]
      : [broadcast(name)])],
  })
  return {
    agent: 'G3-U2-L02',
    stageCostumes: ['castle-hall', 'castle-tower', 'castle-dungeon', 'castle-victory'],
    stageCostume: 'castle-hall',
    variables: [{ name: '背景名', value: '城堡大厅' }, { name: '当前关卡', value: '' }],
    monitors: ['背景名'],
    stageScripts: [
      ...stageScripts({ state: false }),
      receiver('出发', 20), receiver('失败', 180), receiver('胜利', 340),
    ],
    sprites: [
      {
        name: '路牌', costume: 'sign', x: 0, y: 120,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, 120), show(), say('按 1 / 2 / 3 切换场景')] },
          press('1', '出发', 160, guarded), press('2', '失败', 300, false), press('3', '胜利', 440, false),
        ],
      },
    ],
  }
}

// ---- G3-U2-L03 收集与解锁道具 ----

function l03({ solution = false, step = 99 } = {}) {
  const collect = solution && step >= 0
  const clear = solution && step >= 1
  const finish = solution && step >= 2
  return {
    agent: 'G3-U2-L03',
    stageCostumes: ['castle-hall', 'castle-victory'],
    stageCostume: 'castle-hall',
    variables: [{ name: '游戏状态', value: 0 }],
    lists: [{ name: '背包', value: [] }],
    monitors: ['游戏状态'],
    listMonitors: [{ name: '背包', width: 160, height: 120, x: 5, y: 5 }],
    stageScripts: stageScripts(),
    sprites: [
      {
        name: '勇者', costume: 'hero-idle', extraCostumes: ['hero-walk'],
        x: START.x, y: START.y,
        scripts: [
          ...heroMoveScripts(),
          ...(clear ? [{ x: 260, y: 20, blocks: [flag(), deleteAllOfList('背包')] }] : []),
          ...(finish ? [{ x: 420, y: 20, blocks: [flag(), forever([
            ifThen(and(eq(listLength('背包'), 3), touching('门')), [
              setVar('游戏状态', 2), switchBackdrop('胜利庭院'), broadcast('胜利'),
            ]),
            wait(0.03),
          ])] }] : []),
        ],
      },
      ...keySprites((name, index) => collect || index < 2
        ? [addToList('背包', name), hide()]
        : [say('捡到' + name.slice(-1))]),
      {
        name: '门', costume: 'door-closed', extraCostumes: ['door-open'],
        x: DOOR.x, y: DOOR.y,
        scripts: doorScript(3),
      },
    ],
  }
}

// ---- G3-U2-L04 制作移动平台 ----

function l04({ solution = false, step = 99 } = {}) {
  const moving = solution && step >= 0
  const riding = solution && step >= 1
  const jumping = solution && step >= 2
  const bounceSpeed = moving ? -2 : 2
  const platformScript = [
    gotoXY(-120, -60),
    forever([
      changeXBy(V('平台速度')),
      ifThen(gt(xPosition(), 120), [setVar('平台速度', bounceSpeed)]),
      ifThen(lt(xPosition(), -120), [setVar('平台速度', 2)]),
      wait(0.03),
    ]),
  ]
  const heroRide = riding ? [ifThen(touching('平台'), [changeXBy(V('平台速度'))])] : []
  const jump = jumping
    ? [ifThen(and(keyPressed('space'), touching('平台')), [repeat(5, [changeYBy(8), wait(0.04)])])]
    : []
  return {
    agent: 'G3-U2-L04',
    stageCostumes: ['castle-hall', 'castle-tower'],
    stageCostume: 'castle-hall',
    variables: [{ name: '平台速度', value: 2 }],
    monitors: ['平台速度'],
    stageScripts: stageScripts({ state: false }),
    sprites: [
      {
        name: '平台', costume: 'platform', x: -120, y: -60,
        scripts: [{ x: 20, y: 20, blocks: [flag(), ...platformScript] }],
      },
      {
        name: '勇者', costume: 'hero-idle', x: -120, y: -35,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(-120, -35), show()] },
          { x: 20, y: 160, blocks: [flag(), forever([
            changeYBy(-4),
            ...heroRide,
            ifThen(touching('平台'), [setY(add(ofObject('y position', '平台'), 25))]),
            ...jump,
            wait(0.03),
          ])] },
        ],
      },
    ],
  }
}

// ---- G3-U2-L05 失败后重新挑战 ----

function l05({ solution = false, step = 99 } = {}) {
  const cooldown = solution && step >= 0
  const reset = solution && step >= 1
  const retry = solution && step >= 2
  const hurt = cooldown
    ? [ifThen(eq(V('受伤冷却'), 0), [
      changeVar('生命', -1), setVar('受伤冷却', 8), gotoXY(START.x, START.y), switchCostume('受伤'), say('受伤'),
    ])]
    : [ifThen(eq(V('受伤冷却'), 0), [setVar('受伤冷却', 0), changeVar('生命', -1), say('受伤')])]
  const resetBlocks = reset
    ? [setVar('得分', 0), setVar('生命', 3), gotoXY(START.x, START.y), switchBackdrop('城堡大厅'),
      broadcast('开始'), setVar('受伤冷却', 0)]
    : [setVar('得分', 0)]
  if (retry) resetBlocks.push(changeVar('重试次数', 1))
  return {
    agent: 'G3-U2-L05',
    stageCostumes: ['castle-hall', 'castle-dungeon'],
    stageCostume: 'castle-hall',
    variables: [
      { name: '生命', value: 3 }, { name: '得分', value: 0 },
      { name: '受伤冷却', value: 0 }, { name: '重试次数', value: 0 },
    ],
    monitors: ['生命', '得分', '重试次数'],
    stageScripts: stageScripts({ state: false }),
    sprites: [
      {
        name: '勇者', costume: 'hero-idle', extraCostumes: ['hero-walk', 'hero-hurt'],
        x: START.x, y: START.y,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), setVar('生命', 3), setVar('得分', 0), setVar('重试次数', 0), gotoXY(START.x, START.y), show()] },
          { ...heroMoveScripts()[1], y: 250 },
          { x: 20, y: 780, blocks: [flag(), forever([ifThen(touching('尖刺'), hurt), wait(0.03)])] },
          { x: 420, y: 140, blocks: [flag(), forever([ifThen(gt(V('受伤冷却'), 0), [changeVar('受伤冷却', -1)]), wait(0.03)])] },
          { x: 420, y: 370, blocks: [whenKey('r'), ...resetBlocks] },
          { x: 620, y: 20, blocks: [flag(), forever([ifThen(lt(V('生命'), 1), [switchBackdrop('地牢'), say('失败'), stopAllU2()]), wait(0.03)])] },
        ],
      },
      {
        name: '尖刺', costume: 'spikes', x: 120, y: -140,
        scripts: [{ x: 20, y: 20, blocks: [flag(), gotoXY(120, -140), show()] }],
      },
      {
        name: '金币', costume: 'coin', x: 60, y: -140,
        scripts: [{ x: 20, y: 20, blocks: [flag(), gotoXY(60, -140), show(), forever([
          ifThen(touching('勇者'), [changeVar('得分', 10), hide()]),
          wait(0.03),
        ])] }],
      },
    ],
  }
}

// ---- G3-U2-L06 奇幻城堡冒险 ----

function l06({ solution = false, step = 99 } = {}) {
  const needs = solution && step >= 0 ? 3 : 2
  const cooldown = solution && step >= 1
  const stateReset = solution && step >= 2
  const hurt = cooldown
    ? [ifThen(eq(V('受伤冷却'), 0), [changeVar('生命', -1), setVar('受伤冷却', 8), gotoXY(START.x, START.y), say('受伤')])]
    : [changeVar('生命', -1), say('受伤')]
  const resetBlocks = [setVar('得分', 0), setVar('生命', 3), gotoXY(START.x, START.y), broadcast('开始'), setVar('受伤冷却', 0)]
  if (stateReset) resetBlocks.push(setVar('游戏状态', 0), switchBackdrop('城堡大厅'), deleteAllOfList('背包'))
  return {
    agent: 'G3-U2-L06',
    stageCostumes: ['castle-hall', 'castle-dungeon', 'castle-victory'],
    stageCostume: 'castle-hall',
    variables: [{ name: '游戏状态', value: 0 }, { name: '生命', value: 3 }, { name: '得分', value: 0 }, { name: '受伤冷却', value: 0 }],
    lists: [{ name: '背包', value: [] }],
    monitors: ['游戏状态', '生命'],
    listMonitors: [{ name: '背包', width: 160, height: 100, x: 5, y: 5 }],
    stageScripts: [...stageScripts(), { x: 20, y: 140, blocks: [flag(), deleteAllOfList('背包')] }],
    sprites: [
      {
        name: '勇者', costume: 'hero-idle', extraCostumes: ['hero-walk', 'hero-hurt'],
        x: START.x, y: START.y,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), setVar('生命', 3), setVar('游戏状态', 0), gotoXY(START.x, START.y), show()] },
          { ...heroMoveScripts()[1], y: 220 },
          { x: 420, y: 20, blocks: [flag(), forever([ifThen(touching('尖刺'), hurt), wait(0.03)])] },
          ...(cooldown ? [{ x: 620, y: 20, blocks: [flag(), forever([ifThen(gt(V('受伤冷却'), 0), [changeVar('受伤冷却', -1)]), wait(0.03)])] }] : []),
          { x: 420, y: 280, blocks: [whenKey('r'), ...resetBlocks] },
          { x: 620, y: 200, blocks: [flag(), forever([ifThen(lt(V('生命'), 1), [switchBackdrop('地牢'), say('失败'), stopAllU2()]), wait(0.03)])] },
          { x: 820, y: 20, blocks: [flag(), forever([ifThen(and(eq(listLength('背包'), 3), touching('门')), [
            setVar('游戏状态', 2), switchBackdrop('胜利庭院'), broadcast('胜利'),
          ]), wait(0.03)])] },
        ],
      },
      ...keySprites((name) => [addToList('背包', name), hide()]),
      {
        name: '门', costume: 'door-closed', extraCostumes: ['door-open'],
        x: DOOR.x, y: DOOR.y,
        scripts: doorScript(needs),
      },
      {
        name: '尖刺', costume: 'spikes', x: 90, y: -165,
        scripts: [{ x: 20, y: 20, blocks: [flag(), gotoXY(90, -165), show()] }],
      },
    ],
  }
}

function stopAllU2() {
  return {
    opcode: 'control_stop',
    fields: { STOP_OPTION: ['all', null] },
    mutation: { tagName: 'mutation', children: [], hasnext: 'false' },
  }
}

export const UNIT2_LESSONS = ['G3-U2-L01', 'G3-U2-L02', 'G3-U2-L03', 'G3-U2-L04', 'G3-U2-L05', 'G3-U2-L06']

const builders = {
  'G3-U2-L01': l01,
  'G3-U2-L02': l02,
  'G3-U2-L03': l03,
  'G3-U2-L04': l04,
  'G3-U2-L05': l05,
  'G3-U2-L06': l06,
}

export function buildUnit2Project(lesson, options = {}) {
  const builder = builders[lesson]
  if (!builder) throw new Error(`未知课程：${lesson}`)
  return builder(options)
}
