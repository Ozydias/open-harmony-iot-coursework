const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
(async () => {
  const root = path.resolve(__dirname, '..');
  const context = await chromium.launchPersistentContext('F:/HarmonyLab4Cache/browser/profile', {
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    viewport: { width: 1440, height: 1080 }, args: ['--disk-cache-dir=F:/HarmonyLab4Cache/browser/disk']
  });
  try {
    const page = await context.newPage();
    await page.goto(pathToFileURL(path.join(root, '2601027130-徐文彬-元服务基础功能三实验报告.html')).href);
    const result = await page.evaluate(() => ({
      imageCount: document.images.length,
      allImagesLoaded: [...document.images].every(image => image.complete && image.naturalWidth > 0),
      overflow: document.documentElement.scrollWidth > innerWidth
    }));
    assert.equal(result.imageCount, 24); assert.equal(result.allImagesLoaded, true); assert.equal(result.overflow, false);
    await page.locator('img[alt^="图 10a"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'F:/HarmonyLab4Cache/tmp/report-preview-update.png' });
    fs.writeFileSync(path.join(root, 'evidence/report-check.json'), JSON.stringify({
      passed: true, scope: '更新报告的图片加载与布局检查，未重跑程序测试', ...result
    }, null, 2));
    console.log('报告24张图片均正常加载，预览器截图已嵌入，无横向溢出');
  } finally { await context.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
