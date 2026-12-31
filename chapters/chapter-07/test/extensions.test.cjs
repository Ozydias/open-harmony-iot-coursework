const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { MockCloudDbClient } = require('../dist/cloud-db');
const { EquipmentCache } = require('../dist/cache');
const { EquipmentController, MockEventSource } = require('../dist/controller');
const { adaptEquipmentRecord } = require('../dist/model-sync');
const { cloudRecords } = require('../dist/model');
const now = () => '2026-11-09T09:00:00+08:00';
function storage() {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}

test('A 分页返回总数、页数并覆盖最后一页和越界页', async () => {
  const client = new MockCloudDbClient(cloudRecords);
  const first = await client.queryPage('GH-E-01', { page: 1, pageSize: 1 });
  const second = await client.queryPage('GH-E-01', { page: 2, pageSize: 1 });
  assert.equal(first.total, 2); assert.equal(first.totalPages, 2);
  assert.equal(first.page, 1); assert.equal(first.pageSize, 1);
  assert.equal(first.records[0].id, 'GH-E-01-TEMP');
  assert.equal(second.records[0].id, 'GH-E-01-SOIL');
  assert.equal((await client.queryPage('GH-E-01', {page:3,pageSize:1})).records.length, 0);
  assert.equal((await client.queryPage('NONE', {page:1,pageSize:5})).totalPages, 0);
});
test('A 分页支持 B 的筛选条件并拒绝非法页参数', async () => {
  const client = new MockCloudDbClient(cloudRecords);
  assert.equal((await client.queryPage('GH-E-01', {page:1,pageSize:2,status:'online'})).total, 1);
  for (const [page, pageSize] of [[0,1],[1,0],[1,101],[1.5,2]])
    await assert.rejects(client.queryPage('GH-E-01',{page,pageSize}), /page/);
});
test('C 先发布缓存再发布云端结果，成功后保存新缓存', async () => {
  const store = storage(); const cache = new EquipmentCache(store);
  cache.write('GH-E-01', [cloudRecords[0]], '2026-09-20T18:01:00+08:00');
  const states = [];
  const ctl = new EquipmentController(new MockCloudDbClient(cloudRecords),'GH-E-01',cache,s=>states.push(s),now);
  await ctl.load();
  assert.deepEqual(states.map(s=>s.source), ['cache','cloud']);
  assert.equal(states[0].isStale, true); assert.equal(states[1].isStale, false);
  assert.equal(new EquipmentCache(store).read('GH-E-01').records.length,2);
});
test('C 离线保留缓存并明确提示数据可能过期，按大棚隔离', async () => {
  const cache = new EquipmentCache(storage());
  cache.write('GH-E-01',[cloudRecords[0]],now());
  const fail = { query: async () => {throw new Error('网络不可用')} };
  const state = await new EquipmentController(fail,'GH-E-01',cache,()=>{},now).load();
  assert.equal(state.items.length,1); assert.equal(state.loadState,'error');
  assert.match(state.errorMessage,/缓存.*可能过期/); assert.equal(state.source,'cache');
  assert.equal((await new EquipmentController(fail,'GH-W-01',cache).load()).items.length,0);
});
test('C 损坏或版本不匹配的缓存不会进入界面', async () => {
  const store=storage(); store.setItem('equipment:GH-E-01','not-json');
  const cache=new EquipmentCache(store); assert.equal(cache.read('GH-E-01'),undefined);
  store.setItem('equipment:GH-E-01',JSON.stringify({schemaVersion:99,records:cloudRecords,syncedAt:now()}));
  assert.equal(cache.read('GH-E-01'),undefined);
});
test('D 字段改名实际触发 TypeScript 缺失 humidity 编译错误', () => {
  const result = spawnSync(process.execPath,[path.resolve('node_modules/typescript/bin/tsc'),
    '--noEmit','--strict','--skipLibCheck','test/fixtures/renamed-model.ts'],{encoding:'utf8'});
  assert.equal(result.status,2); assert.match(result.stdout,/TS2741/); assert.match(result.stdout,/humidity/);
});
test('D 运行时拒绝未适配模型，版本适配后恢复数值', () => {
  const {humidity,...rest}=cloudRecords[0]; const renamed={...rest,moisture:humidity};
  assert.throws(()=>adaptEquipmentRecord(renamed,1),/字段不合法/);
  assert.equal(adaptEquipmentRecord(renamed,2).humidity,68);
  assert.throws(()=>adaptEquipmentRecord(renamed,3),/版本/);
});
test('E 重复订阅保持一个监听器，按事件 ID 和时间戳去重', async () => {
  const ctl=new EquipmentController(new MockCloudDbClient(cloudRecords),'GH-E-01',new EquipmentCache(storage()),()=>{},now);
  await ctl.load(); const source=new MockEventSource(); ctl.watch(source); ctl.watch(source);
  assert.equal(source.listenerCount,1);
  const event={type:'equipmentChanged',eventId:'evt-1',record:{...cloudRecords[0],status:'maintenance',updatedAt:'2026-09-20T18:02:00+08:00'}};
  assert.equal(ctl.apply(event),true); const state=ctl.state;
  assert.equal(ctl.apply(event),false); assert.equal(ctl.state,state);
  assert.equal(ctl.apply({...event,eventId:'evt-2'}),false);
  assert.equal(ctl.apply({...event,eventId:'old',record:cloudRecords[0]}),false);
  assert.equal(ctl.state.items.find(x=>x.id===event.record.id).statusText,'维护中');
  ctl.dispose(); assert.equal(source.listenerCount,0);
  source.emit({...event,eventId:'later',record:{...event.record,status:'offline',updatedAt:'2026-09-20T18:03:00+08:00'}});
  assert.equal(ctl.state,state);
});
test('E 拦截其他大棚、非法记录，并允许追加当前大棚的新设备', async () => {
  const ctl=new EquipmentController(new MockCloudDbClient(cloudRecords),'GH-E-01',new EquipmentCache(storage()),()=>{},now);
  await ctl.load();
  assert.equal(ctl.apply({type:'equipmentChanged',record:cloudRecords[2]}),false);
  assert.equal(ctl.apply({type:'equipmentChanged',record:{...cloudRecords[0],humidity:NaN}}),false);
  assert.equal(ctl.apply({type:'equipmentChanged',record:{...cloudRecords[0],id:'new'}}),true);
  assert.equal(ctl.state.items.length,3);
});
test('加载去重只发起一次请求，销毁后忽略尚未返回的结果', async () => {
  let calls=0; let resolve;
  const client={query:()=>{calls++; return new Promise(r=>{resolve=r})}};
  const ctl=new EquipmentController(client,'GH-E-01',new EquipmentCache(storage()));
  const first=ctl.load(); const second=ctl.load(); assert.equal(first,second);
  await Promise.resolve(); assert.equal(calls,1);
  ctl.dispose(); const old=ctl.state; resolve(cloudRecords.slice(0,2)); await first;
  assert.equal(ctl.state,old); await assert.rejects(ctl.load(),/已释放/);
});
