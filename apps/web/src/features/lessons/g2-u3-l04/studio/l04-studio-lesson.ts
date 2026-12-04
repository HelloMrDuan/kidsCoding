/**
 * OPS-073：《判断碰撞得分》的 StudioShell 课堂契约。
 *
 * 内容全部来自本课既有教学资产，不新编：
 * - 目标、简介、判定口径：contract.ts 的 L04_CONTRACT（goal5 /
 *   brief / judging 三层口径原文）；
 * - 关卡、任务、步骤、提示：contract.ts 的 L04_CONTENT（四关：
 *   先猜一猜 / 自己搭程序 / 每个球 2 分 / 球落得更慢）；
 * - 参数全部取自 params.ts（proposed，不改数值）。
 *
 * 与受限模型版的差异（如实记录）：真实 GUI 里积木完全可编辑，
 * 第一关“只能看不能改”无法靠界面强制，只能靠任务文案引导孩子
 * 先预测再运行；预测环节保留在关卡面板里（先选，再运行对照）。
 */

import type { StudioLesson } from '@/features/lessons/studio/studio-lesson'

import { L04_CONTENT, L04_CONTRACT } from '../contract'
import { L04_LEVEL_ORDER, type LevelId } from '../params'

export const L04_STUDIO_LESSON_ID = 'g2-u3-l04'
export const L04_STUDIO_TITLE = '判断碰撞得分'
export const L04_STUDIO_HREF = '/studio/scratch/g2-u3-l04'

/** 关卡在面板里的简短标题（完整任务文案在 contract.ts）。 */
export const L04_LEVEL_TITLES: Record<LevelId, string> = {
  explore: '先猜一猜',
  solve: '自己搭程序',
  transferPoints: '每个球 2 分',
  transferSlow: '球落得更慢',
}

/** 由当前关卡构建课堂契约（progress 显示“关卡 x / 4”）。 */
export function buildL04StudioLesson(currentLevel: LevelId): StudioLesson {
  const content = L04_CONTENT[currentLevel]
  const index = L04_LEVEL_ORDER.indexOf(currentLevel)
  return {
    lessonId: L04_STUDIO_LESSON_ID,
    title: L04_CONTRACT.title,
    goal5: L04_CONTRACT.goal5,
    brief: L04_CONTRACT.brief,
    step: `第 ${index + 1} 关「${content.title}」：${content.step}`,
    hints: [...content.hints],
    engine: 'slot',
    judging: { ...L04_CONTRACT.judging },
    // StudioShell 校验要求 draftKey 与本契约的 lessonId 一致；
    // L04_CONTRACT.draftKey 用的是课程编号（G2-U3-L04），属于旧
    // 工作区口径，这里按 studio 口径单独给。
    draftKey: 'kidscoding-draft:g2-u3-l04',
    backHref: '/studio',
    methodSteps: L04_LEVEL_ORDER.map(
      (id, i) => `第 ${i + 1} 关「${L04_CONTENT[id].title}」：${L04_CONTENT[id].step}`,
    ),
    progress: {
      label: '关卡',
      current: index + 1,
      total: L04_LEVEL_ORDER.length,
    },
    help: {
      title: '帮助与验收说明',
      body: [
        '怎么上课：点顶栏“关卡”打开面板选关，中间是真正的 Scratch 编辑器——积木可以拖、可以改数字、可以删。先看任务，再动手搭；点顶栏的“检查我的作品”，系统会真的把你的程序运行一遍，再告诉你红球得了几分、蓝球有没有被错算、哪一层还没过。',
        '保存在哪里：点“检查我的作品”时会先把当前作品保存到这台设备的浏览器里，每一关各存一份。顶栏会写明最后保存的时间；保存失败会明确显示“未能保存”，不会假装存好了。在编辑器里改了积木之后，要再点一次检查才会保存新版本。也可以从顶栏“文件”里把作品导入，或恢复本关的初始作品；导出 .sb3 请用编辑器自己的文件菜单。',
        '第一关为什么先猜：第一关的程序已经搭好（重复检查 40 次，每次“如果碰到篮子，就把得分加 1”，没有“隐藏”）。先在面板里写下你的预测——红球最后会得几分、落在地上的蓝球会不会加分，再点检查对照真实结果。猜错没关系，看清差在哪里才是这一关要学的。',
        '判定是怎么做的（给大人看）：检查时先经桥接直读编辑器里的当前作品，再在本机用真正的 Scratch 虚拟机加真实渲染器完整运行一遍，记录每一次真实的“碰到 篮子？”检查、每一次得分和每一次隐藏，按三层给出结果：舞台结果（最后的得分是不是本关要求的分数）、任务结果（红球是不是恰好加了一次分、蓝球一次都没加）、知识证据（每一次加分之前，同一个球的“碰到 篮子？”检查是不是真的）。只看真实运行，不数积木个数——摆着没接上的积木、没被条件挡住的加分都不会算数。系统只能判断这一次运行的行为，看不出孩子是否理解原因，面板里会固定显示这条说明。',
        '手机和平板：小屏幕上 Scratch 编辑器自己的文件菜单点不到（这是 Scratch 本身的限制），请用大屏幕完成搭建；顶栏的检查、关卡切换和指引在小屏幕上可以正常用。',
      ],
    },
  }
}
