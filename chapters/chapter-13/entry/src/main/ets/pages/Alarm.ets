import { getAlarms, markRead, limit } from '../service/ApiClient'
import { AlarmItem } from '../model/Telemetry'
import { PageTitle, Notice, tint, green, ink, muted, line, amber, mint } from './FarmUI'

@Component
export struct Alarm {
  @State alarms: AlarmItem[] = []
  @State threshold: number = 32
  @State error: string = ''
  private timer: number = -1

  aboutToDisappear(): void {
    if (this.timer !== -1) clearInterval(this.timer)
  }

  aboutToAppear(): void {
    limit().then((value: number) => { this.threshold = value })
      .catch(() => { this.error = '阈值读取失败' })
    this.timer = setInterval(() => this.load(), 3000)
    this.load()
  }

  async load(): Promise<void> {
    try {
      this.alarms = await getAlarms('dev01')
      this.error = ''
    } catch {
      this.error = '告警同步失败，请检查模拟服务'
    }
  }

  unreadCount(): number {
    let count = 0
    this.alarms.forEach((item: AlarmItem) => { if (!item.read) count += 1 })
    return count
  }

  levelLabel(level: string): string {
    return level === 'critical' ? '严重' : level === 'warning' ? '警告' : '提示'
  }

  async readAlarm(item: AlarmItem): Promise<void> {
    if (item.read) return
    try {
      await markRead(item.id)
      await this.load()
    } catch {
      this.error = '标记已读失败，请重试'
    }
  }

  build() {
    Scroll() {
      Column({ space: 13 }) {
        PageTitle({ title: '告警中心', subtitle: '查看异常记录 · 阈值设置与已读管理', real: false })

        if (this.error) {
          Notice({ message: this.error })
        }

        Column({ space: 12 }) {
          Row() {
            Column({ space: 4 }) {
              Text('高温告警阈值').fontSize(15).fontWeight(FontWeight.Bold).fontColor(ink)
              Text('温度超过阈值后生成告警').fontSize(11).fontColor(muted)
            }.alignItems(HorizontalAlign.Start).layoutWeight(1)
            Text(`${this.threshold} ℃`).fontSize(18).fontWeight(FontWeight.Bold).fontColor(green)
          }.width('100%')

          Slider({ value: this.threshold, min: 25, max: 40, step: 1 })
            .width('100%')
            .onChange((value: number, mode: SliderChangeMode) => {
              this.threshold = value
              if (mode === SliderChangeMode.End) {
                limit(value).catch(() => { this.error = '阈值保存失败' })
              }
            })

          Row() {
            Text('25 ℃').fontSize(10).fontColor(muted)
            Blank()
            Text('40 ℃').fontSize(10).fontColor(muted)
          }.width('100%')
        }.width('100%').padding(15).backgroundColor(Color.White).borderRadius(17)
          .border({ width: 1, color: line })

        Row() {
          Text('告警记录').fontSize(16).fontWeight(FontWeight.Bold).fontColor(ink)
          Blank()
          Text(`${this.alarms.length} 条 · ${this.unreadCount()} 条未读`)
            .fontSize(11).fontColor(muted)
        }.width('100%')

        if (!this.alarms.length) {
          Column({ space: 8 }) {
            Image($r('app.media.farm_bell')).width(28).height(28).colorFilter(tint(muted))
            Text(this.error ? '告警暂不可用' : '暂无告警记录').fontSize(14).fontColor(muted)
            Text('新告警出现后会自动显示在这里').fontSize(11).fontColor(muted)
          }.width('100%').padding(24).alignItems(HorizontalAlign.Center)
            .backgroundColor(Color.White).borderRadius(17).border({ width: 1, color: line })
        } else {
          ForEach(this.alarms, (item: AlarmItem) => {
            Row({ space: 10 }) {
              Column({ space: 7 }) {
                Row({ space: 7 }) {
                  Text(item.type === 'highTemp' ? '高温告警' : '光照不足')
                    .fontSize(14).fontWeight(FontWeight.Medium).fontColor(ink)
                  Text(this.levelLabel(item.level)).fontSize(9).fontColor(amber)
                    .padding({ left: 7, right: 7, top: 3, bottom: 3 })
                    .backgroundColor('#FFF0DF').borderRadius(8)
                }
                Text(`${new Date(item.ts * 1000).toLocaleString()}  ·  ${item.value.toFixed(1)} ${item.type === 'highTemp' ? '℃' : 'lx'}`)
                  .fontSize(10).fontColor(muted)
                Text(item.read ? '已处理记录' : '点击标记为已读')
                  .fontSize(10).fontColor(item.read ? muted : green)
              }.alignItems(HorizontalAlign.Start).layoutWeight(1)

              Text(item.read ? '已读' : '未读').fontSize(11)
                .fontWeight(FontWeight.Medium).fontColor(item.read ? muted : green)
                .padding({ left: 9, right: 9, top: 5, bottom: 5 })
                .backgroundColor(item.read ? '#EEF2EF' : mint).borderRadius(10)
            }.width('100%').padding(14)
              .backgroundColor(item.read ? Color.White : '#F0F8F2')
              .border({ width: 1, color: item.read ? line : '#CFE8D8' }).borderRadius(16)
              .onClick(() => this.readAlarm(item))
          })
        }
      }.width('100%').padding({ left: 16, right: 16, top: 14, bottom: 18 })
    }.width('100%').height('100%').scrollBar(BarState.Off)
  }
}
