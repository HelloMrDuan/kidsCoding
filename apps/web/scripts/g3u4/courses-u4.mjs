/**
 * G3 单元 4「我的第一款游戏」六个初始/示范工程（RELEASE-105）。
 *
 * 每个 lesson 返回一份 ProjectSpec；solution=false 是学生拿到的初始工程，
 * solution=true 是判定自测用的完成工程（按 step 逐级补齐）。所有积木都由
 * 真实 scratch-vm 执行，构建器不做行为模拟。
 */

import {
  V, add, addToList, broadcast, changeVar, changeXBy, changeYBy, createCloneOf, deleteAllOfList, deleteClone,
  eq, flag, forever, gotoXY, gt, ifThen, itemOfList, join, keyPressed, listContains, lt, multiply, not, random,
  repeat, repeatUntil, say, setVar, setX, show, stopAll, switchBackdrop, switchCostume, touching, wait,
  whenBroadcast, whenClone, whenKey, xPosition, yPosition,
} from './project.mjs'

function resetStage(backdrop, extra = []) {
  return [{ x: 20, y: 20, blocks: [flag(), switchBackdrop(backdrop), ...extra] }]
}

// ---- G3-U4-L01 提出自己的游戏点子 ----

function l01({ solution = false, step = 99 } = {}) {
  const boundFix = solution && step >= 0
  const record = solution && step >= 1
  const reason = solution && step >= 2
  // 修复前随机上界是 3，点子库里的第 4 个“对战”永远抽不到。
  const bound = boundFix ? 4 : 3
  return {
    agent: 'G3-U4-L01',
    stageCostumes: ['studio'],
    stageCostume: '创作工作室',
    variables: [{ name: '点子编号', value: 1 }, { name: '选中点子', value: '跑酷' }],
    lists: [
      { name: '点子库', value: ['跑酷', '解谜', '收集', '对战'] },
      { name: '理由库', value: ['跑酷：跑得越来越快', '解谜：动脑找线索', '收集：把宝贝收齐', '对战：和伙伴比一比'] },
      { name: '已抽点子', value: [] },
    ],
    monitors: ['点子编号'],
    stageScripts: resetStage('创作工作室'),
    sprites: [
      {
        name: '点子灯', costume: 'idea', x: 0, y: 20,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, 20), show(), say('按空格，抽出你的游戏点子！')] },
          { x: 20, y: 130, blocks: [whenKey('space'),
            setVar('点子编号', random(1, bound)),
            setVar('选中点子', itemOfList('点子库', V('点子编号'))),
            say(join('我的点子：', V('选中点子'))),
            ...(record ? [addToList('已抽点子', V('选中点子'))] : []),
            ...(reason ? [say(join('理由：', itemOfList('理由库', V('点子编号'))))] : []),
          ] },
        ],
      },
    ],
  }
}

// ---- G3-U4-L02 制作角色与世界观 ----

function l02({ solution = false, step = 99 } = {}) {
  const worldFix = solution && step >= 0
  const ground = solution && step >= 1
  const walk = solution && step >= 2
  const backdrop = worldFix ? '森林营地' : '太空基地'
  const heroCostume = worldFix ? '探险小猫' : '探险机器人'
  const startY = ground ? -80 : 40
  return {
    agent: 'G3-U4-L02',
    stageCostumes: ['space-world', 'forest-world'],
    stageCostume: '太空基地',
    variables: [],
    stageScripts: resetStage(backdrop),
    sprites: [
      {
        name: '主角', costume: 'hero-cat', extraCostumes: ['hero-robot'], x: -120, y: startY,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(-120, startY), show(), switchCostume(heroCostume)] },
          ...(walk
            ? [{ x: 20, y: 130, blocks: [flag(), forever([
              ifThen(keyPressed('right arrow'), [changeXBy(10)]),
              ifThen(gt(xPosition(), 180), [setX(180)]),
              wait(0.03),
            ])] }]
            : []),
        ],
      },
    ],
  }
}

// ---- G3-U4-L03 完成试玩版本 ----

function l03({ solution = false, step = 99 } = {}) {
  const winFix = solution && step >= 0
  const record = solution && step >= 1
  const announce = solution && step >= 2
  // 修复前通关条件写成“分数 = 0”，开局一颗星没收集就宣布成功。
  const winValue = winFix ? 5 : 0
  const winSay = announce ? '试玩成功：收集到 5 颗星，获得星星徽章' : '试玩成功：收集到 5 颗星'
  return {
    agent: 'G3-U4-L03',
    stageCostumes: ['forest-world'],
    stageCostume: '森林营地',
    variables: [{ name: '分数', value: 0 }, { name: '目标', value: 5 }],
    lists: [{ name: '收集记录', value: [] }],
    monitors: ['分数'],
    stageScripts: resetStage('森林营地'),
    sprites: [
      {
        name: '星星', costume: 'star', x: 0, y: -80,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, -80), show(), setVar('分数', 0), deleteAllOfList('收集记录'), forever([
            ifThen(eq(V('分数'), winValue), [say(winSay), ...(winFix ? [stopAll()] : [])]),
            ifThen(touching('玩家'), [
              ifThen(lt(V('分数'), V('目标')), [
                changeVar('分数', 1),
                ...(record ? [addToList('收集记录', V('分数'))] : []),
              ]),
              gotoXY(random(-170, 170), -80),
              wait(0.1),
            ]),
            wait(0.03),
          ])] },
        ],
      },
      {
        name: '玩家', costume: 'hero-cat', x: -120, y: -80,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(-120, -80), show(), forever([
            ifThen(keyPressed('left arrow'), [changeXBy(-8)]),
            ifThen(keyPressed('right arrow'), [changeXBy(8)]),
            ifThen(lt(xPosition(), -200), [setX(-200)]),
            ifThen(gt(xPosition(), 200), [setX(200)]),
            wait(0.03),
          ])] },
        ],
      },
    ],
  }
}

// ---- G3-U4-L04 三轮用户反馈 ----

function l04({ solution = false, step = 99 } = {}) {
  const labelFix = solution && step >= 0
  const dedupe = solution && step >= 1
  const summary = solution && step >= 2
  // 修复前第三位测试员复制了第二位的话，编号也没改。
  const third = labelFix ? '第3位：希望有存档' : '第2位：希望有存档'
  const note = (key, text) => {
    const body = [addToList('反馈', text), changeVar('反馈数', 1)]
    return [
      whenKey(key),
      ...(dedupe ? [ifThen(not(listContains('反馈', text)), body)] : body),
      ...(summary
        ? [ifThen(eq(V('反馈数'), 3), [say(join('收到 ', join(V('反馈数'), ' 条反馈')))] )]
        : []),
    ]
  }
  return {
    agent: 'G3-U4-L04',
    stageCostumes: ['studio'],
    stageCostume: '创作工作室',
    variables: [{ name: '反馈数', value: 0 }],
    lists: [{ name: '反馈', value: [] }],
    stageScripts: resetStage('创作工作室'),
    sprites: [
      {
        name: '测试员', costume: 'tester', x: 0, y: 0,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), deleteAllOfList('反馈'), setVar('反馈数', 0), show()] },
          { x: 20, y: 130, blocks: note('1', '第1位：很好玩') },
          { x: 240, y: 130, blocks: note('2', '第2位：有点难') },
          { x: 20, y: 280, blocks: note('3', third) },
        ],
      },
    ],
  }
}

// ---- G3-U4-L05 优化玩法与表现 ----

function l05({ solution = false, step = 99 } = {}) {
  const speedFix = solution && step >= 0
  const hot = solution && step >= 1
  const cap = solution && step >= 2
  // 修复前分数乘 0，速度永远停在 1，难度不会上升。
  const factor = speedFix ? 1 : 0
  return {
    agent: 'G3-U4-L05',
    stageCostumes: ['studio'],
    stageCostume: '创作工作室',
    variables: [{ name: '分数', value: 0 }, { name: '速度', value: 1 }],
    monitors: ['分数', '速度'],
    stageScripts: resetStage('创作工作室'),
    sprites: [
      {
        name: '陨石', costume: 'meteor', extraCostumes: ['meteor-hot'], x: 0, y: 160,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, 160), show(), setVar('分数', 0), setVar('速度', 1), forever([
            setVar('速度', add(1, multiply(V('分数'), factor))),
            ...(cap ? [ifThen(gt(V('速度'), 12), [setVar('速度', 12)])] : []),
            ...(hot
              ? [
                ifThen(gt(V('速度'), 6), [switchCostume('炽热陨石')]),
                ifThen(lt(V('速度'), 7), [switchCostume('陨石')]),
              ]
              : []),
            changeYBy(multiply(V('速度'), -1)),
            ifThen(lt(yPosition(), -160), [
              changeVar('分数', 1),
              gotoXY(random(-60, 60), 160),
            ]),
            wait(0.03),
          ])] },
        ],
      },
    ],
  }
}

// ---- G3-U4-L06 个人创作发布会 ----

function l06({ solution = false, step = 99 } = {}) {
  const nameFix = solution && step >= 0
  const details = solution && step >= 1
  const finale = solution && step >= 2
  // 修复前游戏名还是占位符“未命名”。
  const gameName = nameFix ? '星星大冒险' : '未命名'
  return {
    agent: 'G3-U4-L06',
    stageCostumes: ['studio'],
    stageCostume: '创作工作室',
    variables: [
      { name: '游戏名', value: '未命名' }, { name: '类型', value: '收集类' }, { name: '目标', value: '收集星星' },
    ],
    lists: [{ name: '制作名单', value: ['点子：我', '角色：我', '测试：我'] }],
    monitors: ['游戏名'],
    stageScripts: resetStage('创作工作室'),
    sprites: [
      {
        name: '主持人', costume: 'speaker', x: 0, y: -40,
        scripts: [
          { x: 20, y: 20, blocks: [flag(), gotoXY(0, -40), show(),
            setVar('游戏名', gameName), setVar('类型', '收集类'), setVar('目标', '收集星星'),
            say(join('我的游戏：', V('游戏名'))),
            ...(details
              ? [say(join('类型：', V('类型'))), say(join('目标：', V('目标')))]
              : []),
            ...(finale ? [broadcast('发布会'), say('谢谢大家！')] : []),
          ] },
        ],
      },
      {
        name: '彩带', costume: 'confetti', x: 0, y: -150, visible: false,
        scripts: [
          { x: 20, y: 20, blocks: [whenBroadcast('发布会'), repeat(3, [
            createCloneOf('_myself_'),
            wait(0.02),
          ])] },
          { x: 20, y: 140, blocks: [whenClone(), gotoXY(0, 150), show(), repeatUntil(lt(yPosition(), -150), [
            changeYBy(-8),
          ]), deleteClone()] },
        ],
      },
    ],
  }
}

export const UNIT4_LESSONS = ['G3-U4-L01', 'G3-U4-L02', 'G3-U4-L03', 'G3-U4-L04', 'G3-U4-L05', 'G3-U4-L06']

const builders = {
  'G3-U4-L01': l01,
  'G3-U4-L02': l02,
  'G3-U4-L03': l03,
  'G3-U4-L04': l04,
  'G3-U4-L05': l05,
  'G3-U4-L06': l06,
}

export function buildUnit4Project(lesson, options = {}) {
  const builder = builders[lesson]
  if (!builder) throw new Error('未知课程：' + lesson)
  return builder(options)
}
