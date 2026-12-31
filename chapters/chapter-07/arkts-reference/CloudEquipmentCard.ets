import { CloudService, EquipmentRecord } from './CloudService';
@Entry
@Component
struct Index {
  @State loadState: string = 'idle';
  @State items: EquipmentRecord[] = [];
  @State errorMessage: string = '';
  @State lastSyncAt: string = '';
  private client: CloudService = new CloudService();
  private unsubscribe: (() => void) | undefined = undefined;
  private active: boolean = false;
  aboutToAppear(): void {
    this.active = true;
    this.unsubscribe?.();
    this.unsubscribe = this.client.subscribe((record: EquipmentRecord) => {
      if (!this.active || record.greenhouseId !== 'GH-E-01') return;
      const current = this.items.find((item: EquipmentRecord) => item.id === record.id);
      if (current && Date.parse(current.updatedAt) >= Date.parse(record.updatedAt)) return;
      if (current) {
        current.status = record.status;
        current.temperature = record.temperature;
        current.humidity = record.humidity;
        current.updatedAt = record.updatedAt;
      } else {
        this.items = this.items.concat([record]);
      }
      this.loadState = 'success'; this.lastSyncAt = new Date().toLocaleTimeString();
    });
    this.load('GH-E-01');
  }
  aboutToDisappear(): void {
    this.active = false; this.unsubscribe?.(); this.unsubscribe = undefined;
  }
  private async load(greenhouseId: string): Promise<void> {
    if (this.loadState === 'loading') return;
    this.loadState = 'loading'; this.errorMessage = '';
    try {
      const records = await this.client.query(greenhouseId);
      if (!this.active) return;
      for (const record of records) {
        if (!Number.isFinite(record.temperature) || !Number.isFinite(record.humidity) ||
          record.humidity < 0 || record.humidity > 100 || !Number.isFinite(Date.parse(record.updatedAt))) {
          throw new Error('设备记录不合法');
        }
      }
      this.items = records; this.lastSyncAt = new Date().toLocaleTimeString();
      this.loadState = records.length === 0 ? 'empty' : 'success';
    } catch {
      this.errorMessage = '查询失败，请重试'; this.loadState = 'error';
    }
  }
  private statusText(status: string): string {
    if (status === 'online') return '在线';
    if (status === 'maintenance') return '维护中';
    return '离线';
  }
  build() {
    Scroll() {
      Column({ space: 16 }) {
        Text('农业设备卡片').fontSize(26).fontWeight(FontWeight.Bold).width('100%')
        Text('东区一号大棚  GH-E-01').fontSize(16).width('100%')
        Text('本地模拟数据').fontSize(13).fontColor('#666666').width('100%')
        if (this.loadState === 'loading') {
          LoadingProgress().width(40).height(40)
          Text('正在查询云端数据……')
        } else if (this.loadState === 'empty') {
          Text('当前大棚暂无设备数据').padding(24)
        } else if (this.loadState === 'error') {
          Text(this.errorMessage).fontColor('#B3261E').padding(24)
          Button('重试').onClick(() => { this.load('GH-E-01'); })
        } else {
          ForEach(this.items, (item: EquipmentRecord) => {
            EquipmentTile({ item: item })
          }, (item: EquipmentRecord) => item.id)
          Text(`最近同步 ${this.lastSyncAt}`).fontSize(12).fontColor('#666666')
        }
        Row({ space: 8 }) {
          Button('重新查询').fontSize(13).onClick(() => { this.load('GH-E-01'); })
          Button('模拟更新').fontSize(13).onClick(() => { this.client.simulateChange(); })
        }
        Row({ space: 8 }) {
          Button('空结果').fontSize(13).onClick(() => { this.load('GH-NONE'); })
          Button('模拟权限错误').fontSize(13).onClick(() => {
            this.loadState = 'error'; this.errorMessage = '加载失败：权限不足';
          })
        }
      }.padding(20).width('100%')
    }.width('100%').height('100%').backgroundColor('#F3F5F7')
  }
}

@Component
struct EquipmentTile {
  @ObjectLink item: EquipmentRecord;
  private statusText(status: string): string {
    if (status === 'online') return '在线';
    if (status === 'maintenance') return '维护中';
    return '离线';
  }
  build() {
    Column({ space: 10 }) {
      Text(this.item.name).fontSize(18).fontWeight(FontWeight.Medium).width('100%')
      Row() {
        Text(this.statusText(this.item.status)).fontColor(this.item.status === 'online' ? '#18774A' : '#996000')
        Blank()
        Text(`${this.item.temperature.toFixed(1)} ℃   ${this.item.humidity.toFixed(0)} %`)
      }.width('100%')
      Text(`更新于 ${this.item.updatedAt}`).fontSize(11).fontColor('#666666').width('100%')
    }.padding(16).backgroundColor(Color.White).borderRadius(12).width('100%')
  }
}
