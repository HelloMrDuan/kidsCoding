# G0-U1 六课完整原课堂生产模式回归（2026-12-26）
源版本 19a1b00fe5f0a2bdb949dce9080abda4c9c8be7e；应用同前轮本地build基线 ab056314ad1d4144eb0c7a933e7b493b29664649，源码未改、仅验收文档变动。使用上一轮严格本地production-mode build结果（exit0,55/55页）用独立本地Next start测试，不连接生产。
 
原测试文件 apps/web/tests/e2e/grid-lab.spec.ts 未改原断言，临时副本只加本地来源请求守卫。桌面10/10：6原完整五关（错误实验、两练习、创意、复盘、作品保存重开），OPS-052六课V3入口、鼠标真实拖接删运行、同浏览器访客A/B隔离、三视口 1440/768/375 原完整入口/L05运行；Pixel7触控模拟6/6原完整五关。两批独立服务器，0外部请求记录，真实连接关闭。8个原定向单测文件143/143（课程、课后练习、grid-v3、指针、坐标标签）。
 
仅本地实际产品回归，未改源/原课堂/正式开放范围，未真实移动设备或注册账号、未独立教研/儿童试学，无新配音及生产部署。逐课保留in_review，102不变。详日志和receipt.json。复跑原测试 grep 'G0-U1-L0[1-6].*formal course|OPS-052 (entry matrix|real Blockly editing|save, refresh|three breakpoints)'（desktop）；mobile六课grep 'G0-U1-L0[1-6].*formal course'，锁定本地依赖与Chrome、禁外部/真服务。
