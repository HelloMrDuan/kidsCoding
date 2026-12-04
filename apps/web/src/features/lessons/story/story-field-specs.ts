/**
 * RELEASE-105 G1: editable dropdown values for story blocks.
 *
 * The Blockly flyout already offers these fields inside the canvas, but the
 * generic classroom also lists the current program with one select per field
 * so a child (and a real-browser test) can retune a block without grabbing a
 * tiny dropdown on the canvas. The options mirror register-kids-blocks.ts;
 * values are stored in `ProgramBlock.fields` and restored into Blockly.
 */
export type StoryFieldSpec = {
  name: string
  label: string
  options: Array<{ value: string; label: string }>
}

const options = (pairs: Array<[string, string]>): StoryFieldSpec['options'] =>
  pairs.map(([label, value]) => ({ label, value }))

const SCENES = options([
  ['白天森林', 'forest'],
  ['夜晚森林', 'night_forest'],
  ['树屋', 'treehouse'],
  ['雪山', 'snow_mountain'],
  ['河边', 'riverbank'],
  ['山洞', 'cave'],
])

const SIDES = options([['从左边', 'left'], ['从右边', 'right']])

const DEGREES = options([['东（右）', '0'], ['北（上）', '90'], ['西（左）', '180'], ['南（下）', '270']])
/**
 * OPS-078: rotation is counter-clockwise positive (0 = 东，90 = 北 — the
 * runtime adds the value and move_forward uses cos/sin with y up), so +90
 * turns toward the north, i.e. to the LEFT. The old labels said the opposite
 * (“向右 90°” → 90) and a child turning “right” watched the actor turn
 * north. Values are untouched; only the labels move, so stored programs,
 * solutions and judging keep their exact meaning.
 */
const TURNS = options([['向左 90°', '90'], ['向右 90°', '-90']])
const SPEEDS = options([['慢（1 格）', '1'], ['中（2 格）', '2'], ['快（4 格）', '4']])
const STEPS = options([['20 步', '20'], ['40 步', '40'], ['60 步', '60'], ['80 步', '80']])
const WAITS = options([['0.5 秒', '500'], ['1 秒', '1000'], ['2 秒', '2000']])
const X_VALUES = options(['-80', '-60', '-40', '-20', '0', '20', '40', '60', '80'].map((n) => [n, n]))
const Y_VALUES = options(['0', '20', '40', '60', '80'].map((n) => [n, n]))
const DELTAS = options(['-40', '-20', '20', '40', '80'].map((n) => [n, n]))
const CONDITIONS = options([
  ['拿到了钥匙', 'has_key'],
  ['分数至少 3', 'score_3'],
  ['刚刚撞到障碍', 'collided'],
  ['选择了河边', 'choice_river'],
  ['现在是夜晚', 'scene_night'],
  ['宝箱被点击过', 'clicked'],
])
const VARIABLES = options([
  ['钥匙', 'hasKey'],
  ['分数', 'score'],
  ['场景模式', 'sceneMode'],
  ['选择', 'choice'],
])
const VAR_VALUES = options([
  ['是', 'true'],
  ['否', 'false'],
  ['0', '0'],
  ['1', '1'],
  ['3', '3'],
  ['5', '5'],
  ['白天', 'day'],
  ['夜晚', 'night'],
  ['河边', 'river'],
  ['山坡', 'hill'],
])

/** Fallback when a block has no stored field yet (Blockly uses the first option). */
const first = (spec: StoryFieldSpec) => spec.options[0].value

export const STORY_FIELD_SPECS: Record<string, StoryFieldSpec[]> = {
  story_switch_scene: [{ name: 'SCENE', label: '背景', options: SCENES }],
  story_enter: [{ name: 'SIDE', label: '从哪边', options: SIDES }],
  /**
   * OPS-078: same wording as the canvas block (“向 %2 走下舞台”, options
   * 左边/右边). The tuner used to say “去哪边 从右边” for the same field.
   * Values are untouched; only the label/option text moves.
   */
  story_exit: [{ name: 'SIDE', label: '向哪边', options: options([['左边', 'left'], ['右边', 'right']]) }],
  story_set_x: [{ name: 'X', label: 'x 坐标', options: X_VALUES }],
  story_change_x: [{ name: 'DX', label: 'x 变化', options: DELTAS }],
  story_set_y: [{ name: 'Y', label: 'y 坐标', options: Y_VALUES }],
  story_change_y: [{ name: 'DY', label: 'y 变化', options: DELTAS }],
  story_set_rotation: [{ name: 'DEG', label: '面向', options: DEGREES }],
  story_turn: [{ name: 'DEG', label: '转多少', options: TURNS }],
  story_set_speed: [{ name: 'SPEED', label: '速度', options: SPEEDS }],
  story_move_forward: [{ name: 'STEPS', label: '走几步', options: STEPS }],
  story_wait: [{ name: 'MS', label: '等待', options: WAITS }],
  story_if: [{ name: 'CONDITION', label: '条件', options: CONDITIONS }],
  story_set_var: [
    { name: 'VAR', label: '变量', options: VARIABLES },
    { name: 'VALUE', label: '设为', options: VAR_VALUES },
  ],
  story_change_var: [
    { name: 'VAR', label: '变量', options: VARIABLES },
    { name: 'DELTA', label: '变化', options: options([['+1', '1'], ['-1', '-1']]) },
  ],
}

export function storyFieldValue(
  type: string,
  fields: Record<string, string | number | boolean> | undefined,
  spec: StoryFieldSpec,
): string {
  const stored = fields?.[spec.name]
  if (stored !== undefined) return String(stored)
  return first(spec)
}
