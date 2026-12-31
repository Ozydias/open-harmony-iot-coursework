// 仅供 DevEco Studio / ArkTS 工程参考，不参与 Node.js 编译。
// Cloud DB SDK 的真实导入、初始化、对象类型和订阅 API
// 请以当前 HarmonyOS SDK、AGC 项目模板和类型提示为准。

interface EquipmentCardItem {
  id: string;
  title: string;
  statusText: string;
  temperatureText: string;
  humidityText: string;
  updatedText: string;
}

@Entry
@Component
struct CloudEquipmentCard {
  @State loadState: 'idle' | 'loading' | 'success' | 'empty' | 'error' = 'idle';
  @State items: EquipmentCardItem[] = [];
  @State errorMessage: string = '';
  @State lastSyncAt: string = '';

  aboutToAppear() {
    void this.loadFromCloud();
  }

  private async loadFromCloud(): Promise<void> {
    if (this.loadState === 'loading') {
      return;
    }
    this.loadState = 'loading';
    this.errorMessage = '';
    try {
      // 真实工程中：初始化 Cloud DB SDK、认证并查询 equipment 对象类型。
      // 查询结果先校验，再映射到 EquipmentCardItem。
      this.items = [];
      this.lastSyncAt = new Date().toISOString();
      this.loadState = this.items.length === 0 ? 'empty' : 'success';
    } catch (error: unknown) {
      this.errorMessage = error instanceof Error ? error.message : '云端查询失败';
      this.loadState = 'error';
    }
  }

  build() {
    Column({ space: 10 }) {
      Text('云端设备卡片').fontSize(20).fontWeight(FontWeight.Bold)
      if (this.loadState === 'loading') {
        Text('正在查询云端数据……')
      } else if (this.loadState === 'error') {
        Text(this.errorMessage)
        Button('重试').onClick(() => { void this.loadFromCloud() })
      } else if (this.loadState === 'empty') {
        Text('当前大棚暂无设备数据')
      } else {
        ForEach(this.items, (item: EquipmentCardItem) => {
          Row() {
            Text(item.title).layoutWeight(1)
            Text(item.statusText)
          }.width('100%')
        }, (item: EquipmentCardItem) => item.id)
        Text(`同步时间：${this.lastSyncAt}`).fontSize(12).opacity(0.65)
      }
    }
    .padding(16)
    .width('100%')
  }
}
