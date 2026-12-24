import type { PythonUnitLesson } from './p0-u2-unit-model'

export const U1_PROJECT_ID = 'P0-U1-PROJECT'

const card = `name = nickname.strip()
interest = hobby.strip()
shade = color.strip()
print("昵称：" + name)
print("爱好：" + interest)
print("喜欢的颜色：" + shade)`
const checkedCard = `name = nickname.strip()
interest = hobby.strip()
shade = color.strip()
# 老师给的检查：三个字段都非空、每项不超过 20 字，不能含换行和制表符。
if not name or not interest or not shade or len(name) > 20 or len(interest) > 20 or len(shade) > 20 or "\\n" in nickname + hobby + color or "\\t" in nickname + hobby + color:
    print("请重新填写名片")
else:
    print("昵称：" + name)
    print("爱好：" + interest)
    print("喜欢的颜色：" + shade)`

export const p0U1Project = {
  id: U1_PROJECT_ID, title:'制作个人名片生成器', theme:'profile', minutes:35,
  recap:'你已经用 print 打招呼、用变量拼接文字，也试过清除名字前后的空白。现在把这些能力做成名片。',
  story:'读书小组准备做一批虚构人物的兴趣名片。请让同一份程序为不同的人生成不同名片。',
  objectives:['使用三个变量输出三行名片。','替换输入仍能正确排版。','试一次空白输入，再保存一张有自己风格的名片。'],
  concept:'输入卡给出昵称、爱好和颜色。先猜猜带空格的昵称会显示成什么，再看程序如何输出。',
  summary:'不同输入用同一份代码生成名片。你已经会处理输入并输出作品，接下来根据温度选择不同建议。',
  next:{id:'P0-U2-L01',title:'判断今天穿什么'},
  demo:{source:checkedCard,inputs:{nickname:' 小雨 ',hobby:'画画',color:'蓝色'}},
  fields:[{key:'nickname',label:'虚构昵称',kind:'raw-text',initial:' 小雨 '},{key:'hobby',label:'爱好',kind:'raw-text',initial:'画画'},{key:'color',label:'喜欢的颜色',kind:'raw-text',initial:'蓝色'}],
  gates:[
    {title:'把三项资料放进名片',prompt:'第一行已经能读昵称。再用变量打印爱好和喜欢的颜色，并保留老师给的空白清理代码。',
      starter:card.replace('print("爱好：" + interest)\nprint("喜欢的颜色：" + shade)','print("爱好：画画")\nprint("喜欢的颜色：蓝色")'),
      hints:['换一个爱好和颜色，再运行看哪行没改变。','interest 和 shade 保存两张输入卡的值。','最后两行分别拼接 interest 和 shade。'],
      cases:[{inputs:{nickname:' 小雨 ',hobby:'画画',color:'蓝色'},output:'昵称：小雨\n爱好：画画\n喜欢的颜色：蓝色'},{inputs:{nickname:'星星',hobby:' 拼图 ',color:'黄色'},output:'昵称：星星\n爱好：拼图\n喜欢的颜色：黄色'}]},
    {title:'检查不能印的名片',prompt:'保留老师给的检查规则。请把不合格时的提示改成「请重新填写名片」，再比较空白与正常输入。',
      starter:checkedCard.replace('请重新填写名片',''),
      hints:['爱好只填空格时会打印什么？','检查失败只要给一句清楚的提示。','在老师准备的检查下面改写那句 print。'],
      cases:[{inputs:{nickname:'小雨',hobby:'  ',color:'蓝色'},output:'请重新填写名片'},{inputs:{nickname:' 一只猫 ',hobby:'读书',color:'橙色'},output:'昵称：一只猫\n爱好：读书\n喜欢的颜色：橙色'},{inputs:{nickname:'星\n星',hobby:'读书',color:'橙色'},output:'请重新填写名片'}]},
  ],
  practice:{starter:checkedCard,prompt:'用虚构昵称制作自己的兴趣名片。改写一项标签或增加一句邀请，再用你自选的输入运行并保存。'},
} satisfies PythonUnitLesson
