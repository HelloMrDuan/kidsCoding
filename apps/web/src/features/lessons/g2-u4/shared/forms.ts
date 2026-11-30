/** G2-U4 两节需要文字记录的课共用的表格定义（只存本地草稿，不上传）。 */

export type FormField = { id: string; label: string; placeholder: string }

export const FORMS: Record<'testRecord' | 'publish', FormField[]> = {
  testRecord: [
    { id: 'repro', label: '我的复现步骤', placeholder: '例如：先玩一轮拿到分数，再点绿旗重新开始……' },
    { id: 'expected', label: '我以为会发生', placeholder: '例如：分数和时间回到初始值。' },
    { id: 'actual', label: '实际发生了什么', placeholder: '例如：分数还是上一轮的 4。' },
  ],
  publish: [
    { id: 'name', label: '游戏名称', placeholder: '给你的第一款游戏起个名字。' },
    { id: 'controls', label: '操作说明', placeholder: '玩家要怎么操作？' },
    { id: 'win', label: '胜利条件', placeholder: '怎样才算赢？' },
    { id: 'lose', label: '失败条件', placeholder: '怎样算输？' },
  ],
}

export function formComplete(form: 'testRecord' | 'publish', values: Record<string, string>): string[] {
  return FORMS[form]
    .filter((field) => (values[field.id] ?? '').trim().length < 4)
    .map((field) => field.label)
}
