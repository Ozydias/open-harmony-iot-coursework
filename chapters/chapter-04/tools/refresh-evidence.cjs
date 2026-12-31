const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
(async()=>{
  const context=await chromium.launchPersistentContext('F:/HarmonyLab4Cache/browser/profile',{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,viewport:{width:1440,height:1080},args:['--disk-cache-dir=F:/HarmonyLab4Cache/browser/disk']});
  const page=await context.newPage();
  for(const [name,title,text] of [
    ['01-baseline','实际 Node.js 演示日志',fs.readFileSync(path.join(root,'evidence/demo.txt'),'utf8')],
    ['D-debounce-timing','实际搜索防抖计时记录',fs.readFileSync(path.join(root,'evidence/debounce.json'),'utf8')],
    ['09-automated-tests','实际自动化测试日志',fs.readFileSync(path.join(root,'evidence/tests.txt'),'utf8')],
    ['08-arkts-code-record','ArkTS 迁移代码记录 未进行 SDK 编译或真机运行',fs.readFileSync(path.join(root,'arkts-reference/LocalEquipmentPage.ets'),'utf8').split('\n').slice(0,45).join('\n')],
    ['08-arkdata-code-record','ArkData 存储迁移代码记录 未进行 SDK 编译',fs.readFileSync(path.join(root,'arkts-reference/EquipmentStore.ets'),'utf8').split('\n').slice(29,74).join('\n')]
  ]) {
    await page.setContent('<meta charset="utf-8"><style>body{padding:30px;font:17px/1.65 Consolas,"Microsoft YaHei";color:#20352b;background:#f4f7f4}pre{white-space:pre-wrap;font:inherit}h1{font-size:26px}</style><h1></h1><p>2601027130 徐文彬 计算机技术05班</p><pre></pre>');
    await page.locator('h1').evaluate((el,t)=>el.textContent=t,title);
    await page.locator('pre').evaluate((el,t)=>el.textContent=t,text);
    await page.locator('body').screenshot({path:path.join(root,'evidence',name+'.png')});
  }
  await context.close();console.log('测试日志与迁移代码记录截图已更新');
})().catch(e=>{console.error(e);process.exit(1)});
