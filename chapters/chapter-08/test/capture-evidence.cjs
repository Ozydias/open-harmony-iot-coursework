// Render genuine command output in a browser for a readable report screenshot.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const out = path.resolve(root, '..', '报告截图');
fs.mkdirSync(out, { recursive: true });
const run = args => execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
const scenario = run(['test/scenario-verification.cjs']);
const tests = run(['--test', '--test-reporter=tap', 'test/cloud-function-control.test.cjs', 'test/extensions.test.cjs']);
const extensions = run(['test/extensions-demo.cjs']);
fs.writeFileSync(path.join(out, '场景验收日志.txt'), scenario);
fs.writeFileSync(path.join(out, '自动化测试日志.txt'), tests);
fs.writeFileSync(path.join(out, '扩展验收日志.txt'), extensions);

async function capture(name, title, command, log) {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 200 }, deviceScaleFactor: 1 });
  await page.setContent('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>body{margin:0;padding:40px 50px;background:#f5f7fa;color:#17212e;font:22px "Microsoft YaHei",sans-serif}h1{font-size:30px;margin:0 0 14px}.cmd{color:#435e78;margin-bottom:18px}pre{background:#172332;color:#eaf1fa;padding:24px 28px;border-radius:8px;font:20px/1.55 Consolas,"Microsoft YaHei",monospace;white-space:pre-wrap;overflow-wrap:anywhere;margin:0}</style><h1></h1><div class="cmd"></div><pre></pre></html>');
  await page.locator('h1').textContent();
  await page.locator('h1').evaluate((e, v) => e.textContent = v, title);
  await page.locator('.cmd').evaluate((e, v) => e.textContent = v, '实际执行命令：' + command + '（日志浏览画面）');
  await page.locator('pre').evaluate((e, v) => e.textContent = v, log);
  await page.screenshot({ path: path.join(out, name), fullPage: true });
  await browser.close();
}
(async () => {
  await capture('场景验收.png', '本地端云模拟场景验收', 'node test/scenario-verification.cjs', scenario);
  await capture('全部扩展验收.png', 'A～F 全部扩展运行结果', 'node test/extensions-demo.cjs', extensions);
  const compact = tests.split(/\r?\n/).filter(line => /^ok \d|^# (tests|pass|fail|skipped|cancelled|todo)\b|^1\.\./.test(line)).join('\n');
  await capture('自动化测试.png', '全部自动化测试结果', 'npm test（含基础和扩展测试）', compact);
})().catch(error => { console.error(error); process.exitCode = 1; });
