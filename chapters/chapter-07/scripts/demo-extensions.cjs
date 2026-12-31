const fs=require('node:fs'); const path=require('node:path');
const {MockCloudDbClient}=require('../dist/cloud-db');
const {EquipmentCache}=require('../dist/cache');
const {EquipmentController,MockEventSource}=require('../dist/controller');
const {adaptEquipmentRecord}=require('../dist/model-sync');
const {cloudRecords}=require('../dist/model');
const {renderCard}=require('../dist/mapper');
const dir=path.resolve(__dirname,'../evidence/cache'); fs.mkdirSync(dir,{recursive:true});
const storage={
  getItem:key=>{const file=path.join(dir,encodeURIComponent(key)+'.json');return fs.existsSync(file)?fs.readFileSync(file,'utf8'):null},
  setItem:(key,value)=>fs.writeFileSync(path.join(dir,encodeURIComponent(key)+'.json'),value,'utf8')
};
(async()=>{
 const client=new MockCloudDbClient(cloudRecords);
 console.log('A 分页查询');
 for(const page of [1,2,3]) {
  const result=await client.queryPage('GH-E-01',{page,pageSize:1});
  console.log(`第 ${result.page} 页 / 共 ${result.totalPages} 页，总数 ${result.total}：${result.records.map(x=>x.id).join(', ')||'空页'}`);
 }
 console.log('\nB 多条件筛选');
 const rows=await client.query('GH-E-01',{status:'maintenance',updatedFrom:'2026-09-20T17:58:00+08:00',updatedTo:'2026-09-20T18:00:00+08:00'});
 console.log(rows.map(x=>`${x.id} | ${x.status} | ${x.updatedAt}`).join('\n'));
 const cache=new EquipmentCache(storage);
 await new EquipmentController(client,'GH-E-01',cache).load();
 console.log('\nC 重新创建控制器后从磁盘缓存读取，再模拟网络错误');
 const offline={query:async()=>{throw new Error('网络不可用')}};
 await new EquipmentController(offline,'GH-E-01',new EquipmentCache(storage),state=>{
  console.log(`状态 ${state.loadState}，来源 ${state.source}，可能过期 ${state.isStale}`);
  if(state.loadState==='error') console.log(renderCard(state));
 }).load();
 console.log('\nD 字段 humidity 改为 moisture');
 const {humidity,...rest}=cloudRecords[0];const v2={...rest,moisture:humidity};
 try{adaptEquipmentRecord(v2,1)}catch(e){console.log('未适配：'+e.message)}
 console.log('按版本 2 适配：humidity = '+adaptEquipmentRecord(v2,2).humidity);
 console.log('\nE 重复订阅、重复事件、旧事件及释放');
 const ctl=new EquipmentController(client,'GH-E-01',cache); await ctl.load();
 const source=new MockEventSource();ctl.watch(source);ctl.watch(source);
 console.log('连续订阅两次，实际监听器数：'+source.listenerCount);
 const event={type:'equipmentChanged',eventId:'event-1',record:{...cloudRecords[0],status:'maintenance',updatedAt:'2026-09-20T18:02:00+08:00'}};
 console.log('首次事件是否应用：'+ctl.apply(event));
 console.log('重复事件是否应用：'+ctl.apply(event));
 console.log('旧事件是否应用：'+ctl.apply({...event,eventId:'old',record:cloudRecords[0]}));
 console.log(renderCard(ctl.state));
 ctl.dispose(); console.log('释放后监听器数：'+source.listenerCount);
})().catch(e=>{console.error(e);process.exit(1)});
