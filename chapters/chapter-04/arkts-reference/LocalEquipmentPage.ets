import { common } from '@kit.AbilityKit';
import { Equipment, EquipmentDraft, EquipmentStore, StatusFilter } from './EquipmentStore';

@Observed
class EquipmentView implements Equipment {
  id: string;
  name: string;
  location: string;
  imageUri: string;
  status: 'online' | 'offline' | 'maintenance';
  battery: number;
  updatedAt: string;
  constructor(item: Equipment) {
    this.id = item.id; this.name = item.name; this.location = item.location;
    this.imageUri = item.imageUri; this.status = item.status;
    this.battery = item.battery; this.updatedAt = item.updatedAt;
  }
}

@Component
struct EquipmentItem {
  @Prop item: EquipmentView;
  @Link selectedId: string;
  build() {
    Column({ space: 6 }) {
      Row({ space: 12 }) {
        Image($r('app.media.greenhouse')).width(64).height(64).objectFit(ImageFit.Cover)
        Column({ space: 4 }) {
          Text(this.item.name).fontSize(18)
          Text(`${this.item.id} ${this.item.location}`).fontSize(12)
          Text(`状态 ${this.item.status === 'online' ? '在线' : this.item.status === 'offline' ? '离线' : '维护中'} 电量 ${this.item.battery}%`)
          Text(`最后成功时间 ${this.item.updatedAt}`).fontSize(11)
          if (this.item.battery < 20) {
            Text(this.item.battery < 5 ? '需立即处理' : '低电量提醒').fontColor(Color.Red)
          }
        }.layoutWeight(1)
      }
      Row() {
        Button('详情').onClick(() => { this.selectedId = this.item.id })
      }
    }.padding(12).width('100%').backgroundColor('#EDF4EE').borderRadius(8)
  }
}

@Entry
@Preview
@Component
struct LocalEquipmentPage {
  @State keyword: string = '';
  @State selectedId: string = '';
  @State loading: boolean = false;
  @State errorMessage: string = '';
  @State message: string = '本地实验演示数据 并非实时遥测';
  @State items: EquipmentView[] = [];
  @State filter: StatusFilter = 'all';
  @State draftId: string = 'GH-E-01';
  @State name: string = '东区一号大棚';
  @State location: string = '东区 1 号田';
  @State batteryText: string = '86';
  @State pendingDeleteId: string = '';
  @State showForm: boolean = true;
  @State savedKeyword: string = '';
  @State searchDelay: string = '输入停止 300 ms 后查询';
  // 本轮使用预览器，不访问设备上下文和设备文件系统。
  private store: EquipmentStore = new EquipmentStore(true);
  private timer: number = -1;
  private retryAction: (() => Promise<void>) | undefined = undefined;
  aboutToAppear(): void { this.perform(async () => {
    this.keyword = await this.store.open();
  }); }
  aboutToDisappear(): void { clearTimeout(this.timer); }
  async refresh(): Promise<void> {
    const next = await this.store.query(this.keyword, this.filter);
    this.items = next.map((item: Equipment) => {
      const current = this.items.find((row: EquipmentView) => row.id === item.id);
      if (current === undefined) return new EquipmentView(item);
      current.name = item.name; current.location = item.location;
      current.imageUri = item.imageUri; current.status = item.status;
      current.battery = item.battery; current.updatedAt = item.updatedAt;
      return current;
    });
    this.savedKeyword = this.store.restoreKeyword();
  }
  async perform(action: () => Promise<void>): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    this.errorMessage = '';
    try {
      await action();
      await this.refresh();
      this.retryAction = undefined;
      this.message = '操作成功 已重新查询并刷新列表';
    } catch (error) {
      this.errorMessage = `${(error as Error).message} 保留最后一次成功数据 可能已过期`;
      this.retryAction = action;
    } finally { this.loading = false; }
  }
  async save(): Promise<void> {
    const draft: EquipmentDraft = { id: this.draftId, name: this.name, location: this.location,
      imageUri: "$r('app.media.greenhouse')", status: 'online', batteryText: this.batteryText };
    await this.perform(async () => { await this.store.save(draft) });
    if (!this.errorMessage) this.showForm = false;
  }
  queueSearch(value: string): void {
    this.keyword = value;
    clearTimeout(this.timer);
    const enteredAt = Date.now();
    this.timer = setTimeout(() => {
      this.searchDelay = `末次输入后 ${Date.now() - enteredAt} ms 执行查询`;
      this.perform(async () => {});
    }, 300);
  }
  async changeStatus(id: string, fail: boolean = false): Promise<void> {
    await this.perform(async () => { await this.store.updateStatus(id, 'maintenance', fail) });
    if (fail && this.errorMessage) this.retryAction = async () => { await this.store.updateStatus(id, 'maintenance') };
  }
  async rollback(id: string): Promise<void> {
    await this.perform(async () => {
      try { await this.store.verifyRollback(id) }
      catch (error) { if ((error as Error).message !== '模拟第二步失败') throw new Error((error as Error).message); }
    });
    if (!this.errorMessage) this.message = '事务已回滚 设备仍可查询';
  }
  build() {
    Scroll() {
      Column({ space: 12 }) {
        Text('智慧农业设备本地管理').fontSize(22).fontWeight(FontWeight.Bold)
        Text('预览器内存演示 刷新预览后重置 非实时遥测').fontSize(12)
        Button(this.showForm ? '收起录入' : '展开录入').onClick(() => { this.showForm = !this.showForm })
        if (this.showForm) {
        TextInput({ placeholder: '设备编号', text: this.draftId }).onChange(value => { this.draftId = value })
        TextInput({ placeholder: '设备名称', text: this.name }).onChange(value => { this.name = value })
        TextInput({ placeholder: '安装位置', text: this.location }).onChange(value => { this.location = value })
        TextInput({ placeholder: '电量 0 至 100', text: this.batteryText }).onChange(value => { this.batteryText = value })
        Row() {
          Button('电量 101 样例').onClick(() => { this.batteryText = '101' })
          Button('电量 86 样例').onClick(() => { this.batteryText = '86' })
        }
        Button('保存设备').enabled(!this.loading).onClick(() => { this.save() })
        if (this.errorMessage) { Text(this.errorMessage).fontColor(Color.Red).fontSize(12) }
        }
        TextInput({ placeholder: '搜索设备名称或位置', text: this.keyword })
          .onChange((value: string) => {
            // 控件随状态重绘时不将程序赋值当作新的用户输入。
            if (value !== this.keyword) this.queueSearch(value);
          })
        Row() {
          Button('东区').onClick(() => { this.queueSearch('东区') })
          Button('北区').onClick(() => { this.queueSearch('北区') })
          Button('全部').onClick(() => { this.queueSearch('') })
        }
        Text(`上次搜索词 ${this.savedKeyword || '空'}  ${this.searchDelay}`).fontSize(11)
        Row() {
          Button('清空输入').onClick(() => { clearTimeout(this.timer); this.keyword = '' })
          Button('恢复搜索词').onClick(() => {
            clearTimeout(this.timer);
            this.keyword = this.store.restoreKeyword();
            this.perform(async () => {});
          })
        }
        Select([{ value: '全部状态' }, { value: '在线' }, { value: '离线' }, { value: '维护中' }])
          .onSelect((index: number) => {
            const filters: StatusFilter[] = ['all', 'online', 'offline', 'maintenance'];
            this.filter = filters[index];
            this.perform(async () => {});
          })
        Text(this.message).fontSize(13)
        if (this.loading) { Text('正在操作本地数据') }
        if (this.errorMessage) {
          if (!this.showForm) { Text(this.errorMessage).fontColor(Color.Red) }
          Button('重试').enabled(!this.loading).onClick(() => {
            const action = this.retryAction;
            if (action !== undefined) this.perform(action);
          })
        }
        if (this.pendingDeleteId) {
          Text(`确定删除 ${this.pendingDeleteId} 吗`)
          Row() {
            Button('确认删除').enabled(!this.loading).onClick(() => {
              const id = this.pendingDeleteId;
              this.perform(async () => { await this.store.remove(id); this.pendingDeleteId = '' });
            })
            Button('取消').onClick(() => { this.pendingDeleteId = '' })
          }
        }
        if (this.items.length === 0) { Text('暂无符合条件的设备') }
        ForEach(this.items, (item: EquipmentView) => {
          Column({ space: 6 }) {
            EquipmentItem({ item: item, selectedId: $selectedId })
            Row() {
              Button('维护').onClick(() => { this.changeStatus(item.id) })
              Button('删除').onClick(() => { this.pendingDeleteId = item.id })
            }
            Row() {
              Button('验证回滚').onClick(() => { this.rollback(item.id) })
              Button('模拟失败').onClick(() => { this.changeStatus(item.id, true) })
            }
          }
        }, (item: EquipmentView) => item.id)
        if (this.selectedId) { Text(`选中设备 ${this.selectedId}`) }
      }.padding(16).width('100%')
    }.width('100%').height('100%')
  }
}

