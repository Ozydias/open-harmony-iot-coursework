const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { EquipmentRepository, MemoryPreferences } = require('./dist/local-store');
const { EquipmentController, batteryWarning } = require('./dist/controller');
const { validateDraft } = require('./dist/interaction');

// 实验使用文件快照模拟关系型仓库，不宣称为真实 SQLite 或 HarmonyOS RDB。
const dataDir = process.env.LAB_DATA_DIR || 'F:/HarmonyLab4Cache/data';
fs.mkdirSync(dataDir, { recursive: true });
function read(file, fallback) {
  const target = path.join(dataDir, file);
  return fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : fallback;
}
function atomic(file, value) {
  const target = path.join(dataDir, file);
  const temp = target + '.tmp';
  try { fs.writeFileSync(temp, JSON.stringify(value, null, 2)); fs.renameSync(temp, target); }
  finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}
class FileRepository extends EquipmentRepository {
  inTransaction = false;
  failNext = false;
  constructor() { super(read('equipment.json', [])); }
  upsert(item) {
    if (this.failNext) { this.failNext = false; throw new Error('模拟本地存储写入失败'); }
    if (this.inTransaction) return super.upsert(item);
    this.runInTransaction(() => super.upsert(item));
  }
  remove(id) {
    if (this.inTransaction) return super.remove(id);
    let removed = false;
    this.runInTransaction(() => { removed = super.remove(id); });
    return removed;
  }
  runInTransaction(work) {
    if (this.inTransaction) return work(this);
    super.runInTransaction(() => {
      this.inTransaction = true;
      try { work(this); atomic('equipment.json', this.list()); }
      finally { this.inTransaction = false; }
    });
  }
}
class FilePreferences extends MemoryPreferences {
  constructor() { super(); super.putString('last_keyword', read('preferences.json', {}).last_keyword || ''); }
  putString(key, value) {
    if (key !== 'last_keyword') throw new Error('Preferences 只允许保存关键词');
    atomic('preferences.json', { last_keyword: value });
    super.putString(key, value);
  }
}
const repository = new FileRepository();
const preferences = new FilePreferences();
const controller = new EquipmentController(repository, preferences);
let evidence = '本地实验演示数据，不代表实时设备遥测';
const snapshot = () => ({ ...controller.state, filter: controller.filter,
  stale: controller.stale, pendingDeleteId: controller.pendingDeleteId, evidence,
  items: controller.state.items.map(item => ({ ...item, warning: batteryWarning(item.battery) })),
  preferences: { last_keyword: preferences.getString('last_keyword', '') }, total: repository.list().length });
async function handle(action, body) {
  const now = new Date().toISOString();
  switch (action) {
    case 'search': controller.refresh(body.keyword, body.filter); evidence = '查询完成；关键词已写入 Preferences'; break;
    case 'restore': controller.refresh(preferences.getString('last_keyword', ''), controller.filter); evidence = '已恢复上次保存的关键词'; break;
    case 'save': {
      const errors = validateDraft(body);
      if (errors.length) { controller.state = { ...controller.state, errorMessage: errors.join('；') }; evidence = '输入校验失败，未写入设备表'; break; }
      if (await controller.save(body, now)) evidence = '设备写入成功，已重新查询并刷新列表';
      break;
    }
    case 'status': if (await controller.updateStatus(body.id, body.status, now)) evidence = '状态写入成功，更新时间已更新'; break;
    case 'delete-request': controller.requestDelete(body.id); evidence = '请确认删除；尚未写入数据库'; break;
    case 'delete-cancel': controller.cancelDelete(); evidence = '已取消删除，设备仍然保留'; break;
    case 'delete-confirm': if (await controller.confirmDelete()) evidence = '确认删除成功，列表已刷新'; break;
    case 'rollback': {
      const before = JSON.stringify(repository.list());
      try { repository.runInTransaction(tx => { tx.remove(body.id); throw new Error('模拟第二条写入失败'); }); }
      catch (error) { evidence = `事务已回滚：${error.message}；前后数据一致：${before === JSON.stringify(repository.list())}`; }
      controller.refresh(); break;
    }
    case 'failure': repository.failNext = true; await controller.updateStatus(body.id, 'offline', now); evidence = '失败注入：保留原状态与原更新时间，可点击重试'; break;
    case 'retry': if (await controller.retry()) evidence = '重试成功，数据与列表同步'; break;
    default: throw new Error('未知操作');
  }
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) {
      if (req.method === 'POST' && req.headers.origin && req.headers.origin !== `http://127.0.0.1:${server.address().port}`) throw new Error('不允许跨站写入');
      if (url.pathname !== '/api/state') {
        if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
        let text = ''; for await (const chunk of req) { text += chunk; if (text.length > 16384) throw new Error('请求过大'); }
        await handle(url.pathname.slice(5), JSON.parse(text || '{}'));
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(snapshot()));
    }
    const files = { '/': ['web/index.html', 'text/html'], '/app.js': ['web/app.js', 'text/javascript'], '/style.css': ['web/style.css', 'text/css'], '/greenhouse.svg': ['web/greenhouse.svg', 'image/svg+xml'] };
    const entry = files[url.pathname];
    if (!entry) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': entry[1] + '; charset=utf-8' });
    res.end(fs.readFileSync(path.join(__dirname, entry[0])));
  } catch (error) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: error.message }));
  }
});
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => console.log(`本地实验页面 http://127.0.0.1:${server.address().port}`));
