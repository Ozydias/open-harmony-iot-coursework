import { Equipment, DashboardState, StatusFilter, getSummary, getStatusText,
  getStatusColor, getBatteryAlert, filterEquipments, demoEquipments } from '../model/Equipment';

@Component
struct EquipmentListItem {
  @Prop item: Equipment;

  build() {
    Column({ space: 7 }) {
      Row() {
        Text(this.item.name).fontSize(17).fontWeight(FontWeight.Medium).layoutWeight(1)
        Text(getStatusText(this.item.status)).fontSize(12)
          .fontColor(getStatusColor(this.item.status))
      }.width('100%')
      Text(`${this.item.location}  ·  ${this.item.id}`).fontSize(12).fontColor('#596773')
      Row({ space: 12 }) {
        Text(`温度 ${this.item.temperature.toFixed(1)} ℃`).fontSize(14)
        Text(`湿度 ${this.item.humidity.toFixed(0)} %`).fontSize(14)
      }
      Text(`电量 ${this.item.battery}%  ${getBatteryAlert(this.item.battery)}`)
        .fontSize(14).fontColor(this.item.battery < 20 ? '#B42318' : '#087443')
      Text(`设备快照 ${this.item.updatedAt}`).fontSize(11).fontColor('#596773')
    }
    .alignItems(HorizontalAlign.Start).width('100%').padding(14)
    .borderRadius(12).backgroundColor('#F3F6F5')
  }
}

@Entry
@Component
struct AgricultureDashboard {
  @State dashboard: DashboardState = new DashboardState();
  @State scenario: string = 'normal';
  @State requestCount: number = 0;
  private timer: number = -1;
  private readonly filters: StatusFilter[] = ['all', 'online', 'offline', 'maintenance'];

  aboutToDisappear(): void {
    if (this.timer !== -1) clearTimeout(this.timer);
  }

  private refresh(): void {
    // 服务调用前保护，reducer 风格的 startLoading() 再做一层保护。
    if (this.dashboard.loadState === 'loading') return;
    const scenario = this.scenario;
    this.dashboard = this.dashboard.startLoading();
    this.requestCount += 1;
    this.timer = setTimeout(() => {
      if (scenario === 'error') {
        this.dashboard = this.dashboard.loadFailure('网络暂不可用，请检查连接后重试');
      } else {
        this.dashboard = this.dashboard.loadSuccess(
          scenario === 'empty' ? [] : demoEquipments(), new Date().toLocaleString());
      }
      this.scenario = 'normal';
      this.timer = -1;
    }, 1500);
  }

  @Builder
  metric(label: string, value: number, color: string) {
    Column({ space: 4 }) {
      Text(value.toString()).fontSize(24).fontWeight(FontWeight.Bold).fontColor(color)
      Text(label).fontSize(12).fontColor('#596773')
    }.layoutWeight(1)
  }

  @Builder
  equipmentList() {
    if (filterEquipments(this.dashboard.equipments, this.dashboard.statusFilter).length === 0) {
      Text(this.dashboard.equipments.length === 0 ? '暂无设备' : '暂无匹配设备')
        .fontSize(16).fontColor('#596773').padding(18)
    } else {
      ForEach(filterEquipments(this.dashboard.equipments, this.dashboard.statusFilter),
        (item: Equipment) => { EquipmentListItem({ item: item }) },
        (item: Equipment) => item.id)
    }
  }

  build() {
    Scroll() {
      Column({ space: 14 }) {
        Text('实验三  元服务基础功能开发（二）').fontSize(12).fontColor('#596773')
        Column({ space: 16 }) {
          Row() {
            Text('智慧农业设备').fontSize(23).fontWeight(FontWeight.Bold).layoutWeight(1)
            Button(this.dashboard.mode === 'detail' ? '收起' : '详情')
              .fontSize(13).height(32).backgroundColor('#E8F4ED').fontColor('#087443')
              .onClick(() => { this.dashboard = this.dashboard.toggleMode(); })
          }.width('100%')
          Text('教学模拟数据，不连接真实农田设备').fontSize(12).fontColor('#596773')

          if (this.dashboard.loadState === 'loading') {
            Column({ space: 12 }) {
              LoadingProgress().width(36).height(36).color('#087443')
              Text('正在加载设备数据……').fontSize(16)
              Text('加载期间隐藏旧数据，重复刷新不会发起请求').fontSize(11).fontColor('#596773')
            }.width('100%').padding({ top: 24, bottom: 24 })
          } else {
            Row() {
              this.metric('设备总数', getSummary(this.dashboard.equipments).total, '#1B2932')
              this.metric('在线', getSummary(this.dashboard.equipments).online, '#087443')
              this.metric('离线', getSummary(this.dashboard.equipments).offline, '#B42318')
              this.metric('维护中', getSummary(this.dashboard.equipments).maintenance, '#B54708')
            }.width('100%')

            if (this.dashboard.loadState === 'idle') {
              Text('尚未加载数据，请点击刷新').fontSize(15).fontColor('#596773').padding(20)
            } else if (this.dashboard.loadState === 'error') {
              Text(`加载失败：${this.dashboard.errorMessage}`).fontSize(14).fontColor('#B42318')
              if (this.dashboard.lastRefreshAt.length > 0) {
                Text('以下数据可能已过期（上次成功刷新时的缓存）')
                  .fontSize(13).fontColor('#B54708')
                if (this.dashboard.mode === 'detail') { this.equipmentList() }
              }
            } else if (this.dashboard.mode === 'detail') {
              Row({ space: 5 }) {
                ForEach(this.filters, (filter: StatusFilter) => {
                  Button(filter === 'all' ? '全部' : getStatusText(filter))
                    .fontSize(12).height(30).layoutWeight(1)
                    .backgroundColor(this.dashboard.statusFilter === filter ? '#087443' : '#EDF1EF')
                    .fontColor(this.dashboard.statusFilter === filter ? '#FFFFFF' : '#365147')
                    .onClick(() => { this.dashboard = this.dashboard.filterBy(filter); })
                }, (filter: StatusFilter) => filter)
              }.width('100%')
              this.equipmentList()
            } else if (this.dashboard.equipments.length === 0) {
              Text('暂无设备').fontSize(16).fontColor('#596773').padding(18)
            }
          }

          Row({ space: 10 }) {
            Column({ space: 4 }) {
              Text('最近成功刷新').fontSize(11).fontColor('#596773')
              Text(this.dashboard.lastRefreshAt.length > 0 ? this.dashboard.lastRefreshAt : '尚无成功记录')
                .fontSize(11).fontColor('#365147')
            }.alignItems(HorizontalAlign.Start).layoutWeight(1)
            Button(this.dashboard.loadState === 'error' ? '重试' :
              (this.dashboard.loadState === 'loading' ? '加载中' : '刷新'))
              .fontSize(14).height(38).backgroundColor('#087443')
              .enabled(this.dashboard.loadState !== 'loading').onClick(() => { this.refresh(); })
          }.width('100%')
        }.width('100%').padding(18).borderRadius(18).backgroundColor('#FFFFFF')

        Column({ space: 9 }) {
          Text('实验场景控制').fontSize(13).fontWeight(FontWeight.Medium)
          Row({ space: 8 }) {
            Button('下次失败').fontSize(12).height(32).backgroundColor('#B54708')
              .enabled(this.dashboard.loadState !== 'loading')
              .onClick(() => { this.scenario = 'error'; })
            Button('下次空数据').fontSize(12).height(32).backgroundColor('#596773')
              .enabled(this.dashboard.loadState !== 'loading')
              .onClick(() => { this.scenario = 'empty'; })
          }
          Text(`下次请求：${this.scenario}  ·  实际服务调用数：${this.requestCount}`)
            .fontSize(11).fontColor('#596773')
          Text('设备快照时间为固定教学数据，刷新时间为本次操作时间。')
            .fontSize(11).fontColor('#596773')
        }.width('100%').padding(12).alignItems(HorizontalAlign.Start)
      }.width('100%').padding(16).alignItems(HorizontalAlign.Start)
    }.width('100%').height('100%').backgroundColor('#EEF3F0')
  }
}
