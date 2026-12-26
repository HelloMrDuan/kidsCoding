import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Historical #332 contract, restricted to fixed fictional fixtures; no
// os.environ read, no real secret input fields, no actual network calls.
const source=String.raw`import json

FIXTURES={
    1:'{"WEATHER_KEY":"abc12345"}',
    2:'{"API_KEY":"1234"}',
    3:'不是 JSON',
    4:'{"WEATHER_KEY":""}',
    5:'{"WEATHER_KEY":123}',
    6:'{"WEATHER_KEY":"xy-demo-99","API_KEY":"7"}',
}

def lookup(env_json,key):
    data=json.loads(env_json)
    if not isinstance(data,dict) or not key.strip():raise ValueError("模拟配置无效")
    value=data.get(key.strip())
    if not isinstance(value,str) or not value:raise ValueError("模拟值缺失或无效")
    return value

def safe_secret(env_json,key):
    value=lookup(env_json,key)
    if len(value)<=4:return "***"
    return value[:2]+"***"+value[-2:]

def experiment(scenario,key):
    if scenario not in FIXTURES or key not in ("WEATHER_KEY","API_KEY","MISSING_KEY"):
        print("请选择固定虚构配置1至6和示例变量名，不输入真实密钥。");return
    env_json=FIXTURES[scenario]
    try:
        value=lookup(env_json,key)
        masked=safe_secret(env_json,key)
    except ValueError:
        print("模拟环境变量不存在或配置无效。");return
    expected="***" if len(value)<=4 else value[:2]+"***"+value[-2:]
    # Fail closed: never show an unmasked value, even in this dummy exercise.
    if masked!=expected or masked==value:
        print("脱敏检查失败：已阻止显示。");return
    print("固定虚构环境变量（不读取真实环境，不联网）")
    print("示例变量存在；真实系统仅在受控服务侧读取。")
    print("脱敏结果："+masked)
    print("从左到右：模拟存储、按名称读取、仅掩码输出。")
    for i in range(3):
        x=30+i*145;print(f"POLYGON {x},110 {x+110},110 {x+110},210 {x},210")
    print("LINE 140 160 175 160")
    print("LINE 285 160 320 160")
    print("DOT 375 85 12")

experiment(scenario,key)`
export const p3U3L04Reference=source
const wrongRaw=source.replace('if len(value)<=4:return "***"\n    return value[:2]+"***"+value[-2:]','return value')
const wrongShort=source.replace('if len(value)<=4:return "***"','if len(value)<=4:return value[:2]+"***"+value[-2:]')
export const p3U3L04PracticeStarter=source.replace('print("DOT 375 85 12")','print("DOT 85 85 12")  # TODO: 标出安全输出')
const invalid='请选择固定虚构配置1至6和示例变量名，不输入真实密钥。'
function oracle(input:UnitInputs){
 const scenario=input.scenario as number,key=input.key as string
 if(![1,2,3,4,5,6].includes(scenario)||!['WEATHER_KEY','API_KEY','MISSING_KEY'].includes(key))return invalid
 const fixtures:Record<number,Record<string,unknown>>={1:{WEATHER_KEY:'abc12345'},2:{API_KEY:'1234'},3:{},4:{WEATHER_KEY:''},5:{WEATHER_KEY:123},6:{WEATHER_KEY:'xy-demo-99',API_KEY:'7'}}
 const value=fixtures[scenario][key]
 if(typeof value!=='string'||!value)return '模拟环境变量不存在或配置无效。'
 const masked=value.length<=4?'***':value.slice(0,2)+'***'+value.slice(-2)
 return ['固定虚构环境变量（不读取真实环境，不联网）','示例变量存在；真实系统仅在受控服务侧读取。','脱敏结果：'+masked,'从左到右：模拟存储、按名称读取、仅掩码输出。','POLYGON 30,110 140,110 140,210 30,210','POLYGON 175,110 285,110 285,210 175,210','POLYGON 320,110 430,110 430,210 320,210','LINE 140 160 175 160','LINE 285 160 320 160','DOT 375 85 12'].join('\n')
}
const make=(scenario:number,key:string):UnitInputs=>({scenario,key})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U3L04Lesson:PythonUnitLesson={
 id:'P3-U3-L04',title:'使用环境变量保管密钥',minutes:35,theme:'geometry',
 recap:'真实服务可能使用密钥，密钥不应放进学生代码、页面、作品或日志。本课只采用预置虚构JSON环境变量，不读真实操作系统环境，不联网。',
 objectives:['区分变量名和变量值，从固定虚构配置查找名称；缺失或非法值要报错。','按旧教案对虚构值脱敏，短值全部遮盖，长值仅示例掩码，并验证错误版不能直接输出。','真实系统默认不应展示密钥任何一部分；课堂掩码只用于虚构示例，不输入真实凭证。'],
 story:'虚构天气工具有一个模拟配置柜。学生只选择配置号和示例变量名，程序展示掩码并阻止错误解法输出原值。',
 concept:'真正的密钥在服务侧环境变量或秘密管理系统保管，代码引用变量名，不把值写进源码或浏览器。课堂用固定假值：短值***，长值前2+***+后2。示例掩码不是现实密钥分享许可，真实系统宜不输出密钥。错误掩码独立校验并阻止展示。',
 summary:'从名称读取模拟配置、检查类型、仅显示虚构掩码。真实密钥不要进入课堂输入、截图、日志或作业，不做实际网络调用。',
 next:{id:'P3-U3-L05',title:'遵守网站访问规则'},
 fields:[{key:'scenario',label:'固定虚构配置编号（1至6）',kind:'number',initial:'1'},{key:'key',label:'示例名 WEATHER_KEY、API_KEY 或 MISSING_KEY',kind:'text',initial:'WEATHER_KEY'}],
 demo:{source,inputs:make(1,'WEATHER_KEY')},
 gates:[
  {title:'只展示虚构掩码，不显示原值',prompt:'错误版试图直接返回假值，独立检查阻止它。修复掩码函数，检查长短值、缺失及非法配置。',starter:wrongRaw,hints:['不能直接return value。','短值全部用***，长值使用课内假值掩码。','恢复长度判断与掩码return；切勿打印真实值。'],cases:cases([make(1,'WEATHER_KEY'),make(2,'API_KEY'),make(6,'WEATHER_KEY'),make(1,'MISSING_KEY'),make(3,'WEATHER_KEY'),make(4,'WEATHER_KEY')])},
  {title:'短值必须全部遮盖',prompt:'错误版短值仍拼前后字符。修复短值规则，再测试4字符、1字符、长值与非法类型。',starter:wrongShort,hints:['长度不超过4不能保留首尾。','短值只返回三个星号。','恢复 if len(value)<=4:return "***"。'],cases:cases([make(2,'API_KEY'),make(6,'API_KEY'),make(1,'WEATHER_KEY'),make(6,'WEATHER_KEY'),make(5,'WEATHER_KEY'),make(1,'MISSING_KEY')])}
 ],
 practice:{prompt:'为模拟配置观察器取名，修复安全输出标记。只使用固定虚构配置号，测试长值、短值、缺失、非法类型。说明真实密钥为什么不应该出现在代码、浏览器或日志中。',starter:p3U3L04PracticeStarter}
}
