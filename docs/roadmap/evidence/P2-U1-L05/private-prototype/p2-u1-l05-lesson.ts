import type { PythonUnitLesson, UnitCase } from './p0-u2-unit-model'
import fixtures from './p2-u1-l05-fixtures.json'

// Early private experiment only. Actual timings never form an exact-output
// grading assertion; the gate checks deterministic counts and fair samples.
const source=String.raw`from random import Random
from time import perf_counter
from statistics import median

def make_data(n, seed, ordered):
    rng = Random(seed)
    values = [rng.randrange(-1000, 1001) for _ in range(n)]
    if ordered:
        values.sort()
    return values

def bubble_sort(a):
    comparisons = 0
    for end in range(len(a) - 1, 0, -1):
        for j in range(end):
            comparisons += 1
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]
    return comparisons

def insertion_sort(a):
    comparisons = 0
    for i in range(1, len(a)):
        item = a[i]
        j = i - 1
        while j >= 0:
            comparisons += 1
            if a[j] <= item:
                break
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = item
    return comparisons

def trial(algorithm, original, repeats):
    expected = sorted(original)
    counts, timings, outputs = [], [], []
    for _ in range(repeats):
        copy = original.copy()
        start = perf_counter()
        count = algorithm(copy)
        elapsed = perf_counter() - start
        counts.append(count)
        timings.append(elapsed)
        outputs.append(copy == expected)
    return counts, timings, all(outputs), median(timings)

def elapsed_text(samples):
    return "[" + ", ".join(f"{t:.6f}" for t in samples) + "]"

def draw_counts(groups):
    scale = max(max(pair) for pair in groups) or 1
    print("LINE 20 285 460 285")
    for j, (bubble, insertion) in enumerate(groups):
        for k, count in enumerate([bubble, insertion]):
            x = 45 + j * 140 + k * 56
            h = 12 + 210 * count // scale
            y = 285 - h
            print(f"POLYGON {x},285 {x},{y} {x+44},{y} {x+44},285")

def experiment(base, seed, ordered, show_time):
    if not 5 <= base <= 20 or ordered not in (0, 1) or show_time not in (0, 1):
        print("基础规模请输入5到20，已有序和显示实测时间请输入0或1。")
        return
    groups = []
    for n in (base, 2 * base, 4 * base):
        original = make_data(n, seed, ordered)
        untouched = original.copy()
        second = original.copy()
        second_before = second.copy()
        repeats = 3
        bc, bt, ok_b, bm = trial(bubble_sort, original, repeats)
        ic, it, ok_i, im = trial(insertion_sort, second, repeats)
        correct = ok_b and ok_i and len(set(bc)) == len(set(ic)) == 1
        preserved = original == untouched and second == second_before
        same = original == second
        groups.append((bc[0], ic[0]))
        print(f"规模 {n} | 冒泡输入 {len(original)} | 插入输入 {len(second)} | 同一输入：{'是' if same else '否'}")
        print(f"比较次数：冒泡 {bc[0]} | 插入 {ic[0]} | 重复：{len(bt)}/{len(it)} | 结果正确：{'是' if correct else '否'} | 原始保留：{'是' if preserved else '否'}")
        if show_time:
            print(f"实测秒：冒泡 {elapsed_text(bt)} 中位数 {bm:.6f}；插入 {elapsed_text(it)} 中位数 {im:.6f}")
    draw_counts(groups)

experiment(base, seed, ordered, show_time)`
export const p2U1L05Reference=source
const unfair=source.replace('second = original.copy()','second = make_data(n + 1, seed + 1, ordered)')
const once=source.replace('repeats = 3','repeats = 1')
export const p2U1L05PracticeStarter=source.replace('if show_time:','if False:  # TODO: 根据显示实测时间开关输出真实样本')
const [gate1,gate2]=fixtures as UnitCase[][]
export const p2U1L05Lesson:PythonUnitLesson={
 id:'P2-U1-L05',title:'算法耗时实验',minutes:35,theme:'geometry',
 recap:'上一课比较选择与插入排序，发现同一份数据才能公平比较。本节用固定随机种子，比较冒泡与插入在三种规模上的工作量与真实测量时间。',
 objectives:['用相同随机种子生成三组规模，分别复制同一份数据给两种排序。','统计实际比较次数，使用 perf_counter 重复测三次并取中位数，而不是用一次时间下结论。','比较随机和已有序输入的次数，理解小规模的测量波动；用自己设计的实验解释结果。'],
 story:'科学小组准备三只不同大小的数字箱，每只箱用固定种子生成匿名数字。让两个排序程序拿相同的副本，比较实际工作量和耗时。',
 concept:'先生成固定种子数据并保留原始，再把副本分别传给冒泡和插入，每次都重新复制。只在排序前后用 perf_counter 计时，三次取中位数；不把生成和复制时间算在排序内。基础规模 n、2n、4n；无提前停止的冒泡比较 n(n−1)/2 次，插入次数依输入顺序变化。实测秒数含课堂逐行跟踪开销，会因设备和计时精度波动，可能显示零，不能单次断言更快。为遵守现有课堂运行预算，基础规模限制为5至20。图从左到右为三组规模，每组左冒泡右插入，柱高是实际比较次数，不是耗时。关卡用可重复的次数和公平性验收，实测时钟不做固定秒数判题。',
 summary:'先控制输入，再重复测量；比较次数可重现，秒数会波动。用同一份数据的独立副本，多次取中位数，观察规模翻倍和已有序数据的差异，而不把单次耗时当绝对结论。',
 next:{id:'P2-U1-L06',title:'整理全班成绩'},
 fields:[{key:'base',label:'基础规模（5–20，实验 n/2n/4n）',kind:'number',initial:'10'},{key:'seed',label:'随机种子',kind:'number',initial:'42'},{key:'ordered',label:'已有序数据（0随机，1有序）',kind:'number',initial:'0'},{key:'show_time',label:'显示实测时间（0关，1开）',kind:'number',initial:'1'}],
 demo:{source,inputs:{base:10,seed:42,ordered:0,show_time:1}},
 gates:[
  {title:'两组算法要拿同一份数据',prompt:'错误版给插入排序重新随机生成了不同规模和种子的数字。修复为同一份输入的副本，检查三种规模的输入长度、同一输入、结果和比较次数。',starter:unfair,
   hints:['不同箱子大小和初始数字会改变比较次数。','每个规模只需要一份原始输入。','将 second = make_data(n + 1, seed + 1, ordered) 改为 second = original.copy()；每次 trial 内仍复制。'],cases:gate1},
  {title:'一次计时不能代表实验',prompt:'错误版每种算法只运行一次。改为三次独立排序，保留中位数计算。关卡比较确定的重复次数和比较次数，不要求时间等于固定数。',starter:once,
   hints:['时钟和设备状态会让一次测量偏离通常情况。','每次都应从未排序的独立副本开始。','将 repeats = 1 改为 repeats = 3；保留 trial 中的 perf_counter 和 median(timings)。'],cases:gate2}
 ],
 practice:{prompt:'给科学实验取名，修复 if False，使显示开关能输出每组算法三次实际耗时和中位数。固定同一随机种子，先测随机数据，再改已有序为1，观察三组规模的比较次数和计时波动；自选一个基础规模再比较。不承诺哪种算法一定更快。',starter:p2U1L05PracticeStarter}
}
