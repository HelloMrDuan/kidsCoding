import type { TemperatureResult } from './use-temperature-python'

export const P0_U2_L01_ID = 'P0-U2-L01'
export const P0_U2_L01_TITLE = '判断今天穿什么'
export const WEATHER_DRAFT_KEY = 'kids-python-weather-v1:P0-U2-L01'

const cold = '厚外套'
const regular = '普通外套'
const mild = '薄外套'
const warm = '短袖，注意防晒'
const coldBranch = `if temp < 10:\n    print("${cold}")`
const warmBranches = `elif temp < 25:\n    print("${mild}")\nelse:\n    print("${warm}")`

export const demoCode = `${coldBranch}\nelse:\n    print("${regular}")`
const repairCode = `${coldBranch}\n${warmBranches.replace('< 25', '<= 25')}`

export const WEATHER_GATES = [
  {
    title: '两档穿衣', prediction: '9°C 和 10°C 会走同一条路吗？',
    task: '低于 10°C 穿厚外套。添加 else，让其他温度输出「普通外套」。',
    starter: `${coldBranch}\n# 给其他温度增加一条路`,
    cases: [[9, cold], [10, regular], [-3, cold]],
    encouragement: '两档都对了！10°C 不小于 10，所以走 else。',
  },
  {
    title: '三档穿衣挑战', prediction: '24°C 和 25°C 应该穿一样吗？',
    task: '补上 elif。10～24°C 输出「薄外套」；25°C 起输出「短袖，注意防晒」。',
    starter: demoCode,
    cases: [[9, cold], [10, mild], [20, mild], [24, mild], [25, warm], [30, warm]],
    encouragement: '三档都对了！每个温度只走一条路。',
  },
  {
    title: '把边界修好', prediction: '25°C 为什么跑进了薄外套这一档？',
    task: '下面的代码会把 25°C 分错档。先运行找到不同，再改代码，用 24°C 和 25°C 对照复跑。',
    starter: repairCode,
    cases: [[9, cold], [-3, cold], [10, mild], [24, mild], [25, warm], [27, warm]],
    encouragement: '边界修好了！24°C 走 elif，25°C 走 else。',
  },
] as const

export const WEATHER_PRACTICE = {
  title: '给另一个角色设规则',
  task: '想象你给怕冷的角色准备衣服。自行改动一个温度边界和一条输出建议，再用两个温度解释新规则。',
  starter: `${coldBranch}\n${warmBranches}`,
}

export function compareWeatherRun(cases: readonly (readonly [number, string])[], results: TemperatureResult[]) {
  return cases.map(([temperature, expected], index) => {
    const result = results[index]
    const text = result?.output.replaceAll('\r\n', '\n').replace(/\n$/, '')
    return { temperature, expected, passed: result?.error === null && text === expected }
  })
}

// The published exercise rule is a comparison target only. The stage reads stdout.
export function differsFromPracticeStarter(temperature: number, output: string) {
  const expected = temperature < 10 ? cold : temperature < 25 ? mild : warm
  return output.replaceAll('\r\n', '\n').replace(/\n$/, '') !== expected
}

export function weatherOutput(text: string) {
  const value = text.replaceAll('\r\n', '\n').replace(/\n$/, '')
  if (value === cold) return 'coat'
  if (value === regular) return 'regular'
  if (value === mild) return 'jacket'
  if (value === warm) return 'shirt'
  return null
}
