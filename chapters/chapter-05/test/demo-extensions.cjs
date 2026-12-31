const {ListController,DetailController,MemoryCache,RecoverableError}=require('../dist/controller');
const {remotePayload,initialListPageState}=require('../dist/model');
const {applyRealtimeMessage,refreshSucceeded,renderListState}=require('../dist/state');
const {parseRealtimeMessage}=require('../dist/remote');
(async()=>{
 let calls=0;const delays=[];
 const cache=new MemoryCache();cache.write({items:remotePayload.data,at:'2026-10-19T00:00:00Z'});
 const list=new ListController({request:async()=>{if(++calls<3)throw new RecoverableError('模拟超时');return remotePayload;}},cache,async ms=>{delays.push(ms);});
 const pending=list.show();console.log('缓存优先：',renderListState(list.state));await pending;
 console.log('重试次数与间隔：',calls,delays);console.log(renderListState(list.state));
 let state=refreshSucceeded(initialListPageState,remotePayload.data,'now');
 for(const sequence of [5,4,6]){state=applyRealtimeMessage(state,parseRealtimeMessage({type:'equipmentChanged',sequence,equipment:{...remotePayload.data[0],status:sequence===6?'maintenance':'online'}}));console.log('收到序列',sequence,'本地序列',state.lastSequence,'状态',state.items[0].status);}
 const detail=new DetailController('GH-E-01',{fetch:async()=>remotePayload.data[0],maintain:async()=>({...remotePayload.data[0],status:'maintenance'}),delete:async()=>{throw new Error('模拟服务器拒绝删除');}});
 await detail.refresh();await detail.maintain();console.log('维护确认：',detail.item.status,detail.result());await detail.delete();console.log('删除失败保留设备：',detail.deleted,detail.item.id,detail.errorMessage);
 list.hide();list.dispose();
})().catch(error=>{console.error(error);process.exitCode=1;});
