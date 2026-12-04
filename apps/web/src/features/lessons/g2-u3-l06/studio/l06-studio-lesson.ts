/**
 * OPS-075：《水果接力挑战》的 StudioShell 课堂契约。
 *
 * 内容全部来自本课既有教学资产，不新编：
 * - 目标、简介、判定口径：contract.ts 的 L06_CONTRACT（goal5 /
 *   brief / judging 三层口径原文）；
 * - 关卡、任务、步骤、提示：contract.ts 的 L06_CONTENT（四关：
 *   先猜一猜 / 自己搭游戏 / 找出毛病并修好 / 水果落得更快）；
 * - 参数全部取自 params.ts（proposed 提议值，不改数值）。
 *
 * 与受限模型版的差异（如实记录）：真实 GUI 里积木完全可编辑，
 * 第一关“只能看不能改”无法靠界面强制，只能靠任务文案引导孩子
 * 先预测再运行；预测环节保留在关卡面板里（先选，再运行对照）。
 * 第三关 A 的毛病程序是本关的初始作品：孩子先运行看毛病，
 * 再动手修。
 */

import type { StudioLesson } from '@/features/lessons/studio/studio-lesson'

import { L06_CONTENT, L06_CONTRACT } from '../contract'
import { L06_LEVEL_ORDER, type LevelId } from '../params'

export const L06_STUDIO_LESSON_ID = 'g2-u3-l06'
export const L06_STUDIO_TITLE = '水果接力挑战'
export const L06_STUDIO_HREF = '/studio/scratch/g2-u3-l06'

/**
 * 关卡在面板里的简短标题（contract.ts 的标题自带“第 X 关：”
 * 前缀，这里只取后半部分，避免面板里出现“第 1 关「第一关：…」”）。
 */
export const L06_LEVEL_TITLES: Record<LevelId, string> = {
  explore: '先猜一猜',
  solve: '自己搭游戏',
  transferFix: '找出毛病并修好',
  transferFast: '水果落得更快',
}

/** 由当前关卡构建课堂契约（progress 显示“关卡 x / 4”）。 */
export function buildL06StudioLesson(currentLevel: LevelId): StudioLesson {
  const content = L06_CONTENT[currentLevel]
  const index = L06_LEVEL_ORDER.indexOf(currentLevel)
  return {
    lessonId: L06_STUDIO_LESSON_ID,
    title: L06_CONTRACT.title,
    goal5: L06_CONTRACT.goal5,
    brief: L06_CONTRACT.brief,
    step: `第 ${index + 1} 关「${L06_LEVEL_TITLES[currentLevel]}」：${content.step}`,
    hints: [...content.hints],
    engine: 'scratch-vm',
    judging: { ...L06_CONTRACT.judging },
    // StudioShell 校验要求 draftKey 与本契约的 lessonId 一致；
    // L06_CONTRACT.draftKey 用的是课程编号（G2-U3-L06），属于旧
    // 工作区口径，这里按 studio 口径单独给。
    draftKey: 'kidscoding-draft:g2-u3-l06',
    backHref: '/studio',
    methodSteps: L06_LEVEL_ORDER.map(
      (id, i) => `第 ${i + 1} 关「${L06_LEVEL_TITLES[id]}」：${L06_CONTENT[id].step}`,
    ),
    progress: {
      label: '关卡',
      current: index + 1,
      total: L06_LEVEL_ORDER.length,
    },
    help: {
      title: '帮助与验收说明',
      body: [
        '怎么上课：点顶栏“关卡”打开面板选关，中间是真正的 Scratch 编辑器——积木可以拖、可以改数字、可以删。先看任务，再动手搭；点顶栏的“检查我的作品”，系统会真的把你的程序运行一遍，再告诉你这局接了几颗、规则对不对、“随机”用没用上。',
        '保存在哪里：点“检查我的作品”时会先把当前作品保存到这台设备的浏览器里，每一关各存一份。顶栏会写明最后保存的时间；保存失败会明确显示“未能保存”，不会假装存好了。在编辑器里改了积木之后，要再点一次检查才会保存新版本。也可以从顶栏“文件”里把作品导入，或恢复本关的初始作品；导出 .sb3 请用编辑器自己的文件菜单。',
        '第一关为什么先猜：第一关的程序已经搭好，就是完整的水果接力游戏。先在面板里写下你的预测——一局大约会出生几颗水果、下一颗会不会和上一颗出现在同一个地方，再点检查对照真实结果。猜错没关系，看清差在哪里才是这一关要学的。',
        '第三关 A 为什么先看毛病：这一关的程序也已经搭好了，但它有毛病——水果没碰到篮子也会得分，同一颗还会被记很多次分。先运行一次看看账目有多乱，再动手把它修好：只有碰到篮子才记分，每颗只记一次。',
        '判定是怎么做的（给大人看）：检查时先经桥接直读编辑器里的当前作品，再在本机用真正的 Scratch 虚拟机完整运行一遍，记录每一次真实的随机求值、出生、碰到篮子的检查、得分与隐藏，按三层给出结果：舞台结果（这局是否按结束条件真的结束——接满 5 颗获胜，或倒计时归零——显示的结果与舞台上真实的得分、时间一致）、任务结果（逐颗核算：每次得分之前必须刚确认过“碰到篮子？”是真的，每颗水果最多记一次分，倒计时结束后不得再加分，碰到篮子却没记分也算漏）、知识证据（每一次出生点的 x 都来自真实“随机”积木的求值，且一局里出现过至少 3 个互不相同的出生点）。只看真实运行，不数积木个数——摆着没接上的积木、空转的循环都不会算数。系统只能判断这一次运行的行为，看不出孩子是否理解原因，面板里会固定显示这条说明。',
        '手机和平板：小屏幕上 Scratch 编辑器自己的文件菜单点不到（这是 Scratch 本身的限制），请用大屏幕完成搭建；顶栏的检查、关卡切换和指引在小屏幕上可以正常用。',
      ],
    },
  }
}
