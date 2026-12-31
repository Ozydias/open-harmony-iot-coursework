// 自动操作实际本地页面并保存截图；运行前启动 run-lab.ps1 -Task web。
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'evidence');
async function main() {
  const context = await chromium.launchPersistentContext('F:/HarmonyLab4Cache/browser/profile', {
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    viewport: { width: 1440, height: 1080 }, deviceScaleFactor: 1,
    args: ['--disk-cache-dir=F:/HarmonyLab4Cache/browser/disk', '--disable-background-networking']
  });
  const page = await context.newPage();
  const failures=[]; page.on('pageerror', e=>failures.push(e.message));
  const shots=[];
  async function shot(name) { await page.screenshot({ path: path.join(out, name + '.png'), fullPage:true }); shots.push(name); }
  async function state() { return (await page.request.get('http://127.0.0.1:4173/api/state')).json(); }
  async function click(text, expected) {
    const response = page.waitForResponse(r=>r.url().endsWith('/api/'+expected));
    await page.getByRole('button',{name:text,exact:true}).first().click();
    await response; await page.waitForTimeout(80);
  }
  async function search(keyword) {
    const response = page.waitForResponse(r=>r.url().endsWith('/api/search'));
    await page.locator('#keyword').fill(keyword); await response; await page.waitForTimeout(80);
  }
  await page.goto('http://127.0.0.1:4173'); await page.waitForSelector('#message');
  await page.waitForFunction(()=>document.querySelector('#message').textContent.length>0);
  assert.equal((await state()).total,0,'证据采集请使用空数据目录，避免覆盖已有数据');
  await shot('02-component-mapping');
  await page.locator('[name=batteryText]').fill('101');
  await click('保存设备','save'); assert.match((await state()).errorMessage,/0–100/);
  await shot('03-validation-failure');
  await page.locator('[name=batteryText]').fill('86'); await click('保存设备','save');
  assert.equal((await state()).total,1); await shot('04-save');
  await search('东区'); assert.equal((await state()).items.length,1); await shot('05-search');
  await search('西区'); assert.equal((await state()).items.length,0); await shot('05-search-empty');
  await search('东区'); await page.reload(); await page.waitForFunction(()=>document.querySelector('#keyword').value==='东区');
  await click('恢复搜索词','restore'); await shot('05-preferences-restored');
  await click('设为维护','status'); assert.equal((await state()).items[0].status,'maintenance'); await shot('06-status-update');
  const before=await state(); await click('验证回滚','rollback');
  assert.deepEqual((await state()).items,before.items); assert.match((await state()).evidence,/true/); await shot('07-transaction-rollback');
  await search('');
  for (const [id,name,location,battery] of [['GH-E-02','西区温湿度传感器','西区 2 号田','19'],['GH-E-03','南区灌溉控制器','南区 3 号田','4']]) {
    await page.locator('[name=id]').fill(id); await page.locator('[name=name]').fill(name);
    await page.locator('[name=location]').fill(location); await page.locator('[name=batteryText]').fill(battery); await click('保存设备','save');
  }
  await shot('C-low-battery');
  await search('东区');
  let response=page.waitForResponse(r=>r.url().endsWith('/api/search')); await page.locator('#filter').selectOption('maintenance'); await response; await page.waitForTimeout(80);
  assert.equal((await state()).items.length,1); await shot('A-status-filter');
  response=page.waitForResponse(r=>r.url().endsWith('/api/search')); await page.locator('#filter').selectOption('online'); await response; await page.waitForTimeout(80);
  assert.equal((await state()).items.length,0); await shot('A-empty-result');
  response=page.waitForResponse(r=>r.url().endsWith('/api/search')); await page.locator('#filter').selectOption('all'); await response; await page.waitForTimeout(80);
  await click('删除','delete-request'); assert.equal((await state()).total,3); await shot('B-delete-confirmation');
  await click('取消','delete-cancel'); assert.equal((await state()).total,3); await shot('B-delete-cancelled');
  await click('删除','delete-request'); await click('确认删除','delete-confirm'); assert.equal((await state()).total,2); await shot('B-delete-completed');
  await search('');
  const previous=(await state()).items;
  await click('模拟更新失败','failure'); assert.deepEqual((await state()).items,previous); assert.equal((await state()).stale,true); await shot('E-failure-retained');
  await click('重试失败操作','retry'); assert.equal((await state()).stale,false); await shot('E-retry-success');
  const requests=[]; const onRequest=r=>{if(r.url().endsWith('/api/search'))requests.push(Date.now())};
  page.on('request',onRequest);
  await page.locator('#keyword').fill('西'); await page.waitForTimeout(60);
  await page.locator('#keyword').fill('西区'); await page.waitForTimeout(60);
  const lastInput=Date.now(); await page.locator('#keyword').fill('西区温');
  await page.waitForTimeout(500); page.off('request',onRequest);
  assert.equal(requests.length,1); assert.ok(requests[0]-lastInput>=280);
  const timing={inputs:3,requests:requests.length,delayMs:requests[0]-lastInput,thresholdMs:300};
  fs.writeFileSync(path.join(out,'debounce.json'),JSON.stringify(timing,null,2));
  await shot('D-debounced-search');
  const evidencePage = await context.newPage();
  for (const [name,file] of [['01-baseline','demo.txt'],['09-automated-tests','tests.txt'],['D-debounce-timing','debounce.json']]) {
    const text=fs.readFileSync(path.join(out,file),'utf8');
    await evidencePage.setContent('<meta charset="UTF-8"><style>body{font:16px/1.7 Consolas,"Microsoft YaHei";padding:35px;background:#f5f7f5;color:#20352b}pre{white-space:pre-wrap;font:inherit}</style><h1>实验实际运行日志</h1><p>2601027130 徐文彬 计算机技术05班 · '+file+'</p><pre></pre>');
    await evidencePage.locator('pre').evaluate((el,text)=>el.textContent=text,text);
    await evidencePage.screenshot({path:path.join(out,name+'.png'),fullPage:true}); shots.push(name);
  }
  fs.writeFileSync(path.join(out,'browser-verification.json'),JSON.stringify({passed:true,shots,consoleErrors:failures,debounce:timing,final:await state()},null,2));
  assert.deepEqual(failures,[]);
  await context.close(); console.log('浏览器验收通过，截图 '+shots.length+' 张');
}
main().catch(error=>{console.error(error);process.exitCode=1});
