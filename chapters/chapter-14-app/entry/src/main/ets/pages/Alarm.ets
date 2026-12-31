import { getAlarms, markRead, limit } from '../service/ApiClient'
import { AlarmItem } from '../model/Telemetry'
import { tint, PageTitle, Notice, ink, muted, green, mint, amber, stamp } from './FarmUI'

@Component
export struct Alarm {
  @State alarms: AlarmItem[] = []
  @State threshold: number = 32
  @State unreadOnly: boolean = false
  @State error: string = ''
  @State settingError: string = ''
  @State settingReady: boolean = false
  @State hasLimit: boolean = false
  @State loaded: boolean = false
  private timer: number = -1
  private saved: number = 32

  aboutToAppear(): void {
    this.loadLimit()
    this.load()
    this.timer = setInterval(() => this.load(), 3000)
  }

  aboutToDisappear(): void { clearInterval(this.timer) }

  async loadLimit(): Promise<void> {
    try {
      this.saved = await limit()
      this.threshold = this.saved
      this.hasLimit = true
      this.settingReady = true
      this.settingError = ''
    } catch { this.settingError = '阈值读取失败，点击重试' }
  }

  async saveLimit(v: number): Promise<void> {
    this.settingReady = false
    try {
      this.saved = await limit(v)
      this.settingError = ''
    } catch { this.settingError = '保存失败，已恢复原阈值' }
    this.threshold = this.saved
    this.settingReady = true
  }

  async load(): Promise<void> {
    try {
      this.alarms = await getAlarms('dev01')
      this.loaded = true
      this.error = ''
    } catch { this.error = '告警同步失败，正在重试' }
  }

  async read(item: AlarmItem): Promise<void> {
    if (item.read) return
    try {
      await markRead(item.id)
      this.load()
    } catch { this.error = '未能标记已读，请重试' }
  }

  unread(): AlarmItem[] {
    return this.alarms.filter((item: AlarmItem): boolean => !item.read)
  }

  @Builder
  filter(only: boolean) {
    Text(only ? '未读 ' + this.unread().length : '全部 ' + this.alarms.length).fontSize(13).fontWeight(FontWeight.Medium)
      .fontColor(only === this.unreadOnly ? Color.White : muted)
      .backgroundColor(only === this.unreadOnly ? green : Color.White)
      .padding({ left: 12, right: 12, top: 7, bottom: 7 }).borderRadius(16)
      .onClick(() => { this.unreadOnly = only })
  }

  @Builder
  alarmRow(item: AlarmItem) {
    Row({ space: 11 }) {
      Row() {
        Image(item.type === 'highTemp' ? $r('app.media.farm_temp') : $r('app.media.farm_sun'))
          .width(22).height(22).colorFilter(tint(item.type === 'highTemp' ? amber : '#9A701A'))
      }.width(40).height(40).justifyContent(FlexAlign.Center).borderRadius(13)
        .backgroundColor(item.type === 'highTemp' ? '#FFEBE0' : '#FFF4CA')
      Column({ space: 5 }) {
        Row() {
          Text(item.type === 'highTemp' ? '高温告警' : '光照不足').fontSize(15).fontWeight(FontWeight.Bold).fontColor(ink)
          Blank()
          Text(item.read ? '已读' : '标为已读').fontSize(12).fontColor(item.read ? muted : green)
            .fontWeight(item.read ? FontWeight.Normal : FontWeight.Bold)
        }.width('100%')
        Text(item.value.toFixed(1) + (item.type === 'highTemp' ? ' ℃' : ' lx') +
          '  ·  阈值 ' + item.threshold + (item.type === 'highTemp' ? ' ℃' : ' lx'))
          .fontSize(13).fontColor(ink)
        Text(stamp(item.ts) + (item.level === 'warning' ? '  ·  警告' : '  ·  提示')).fontSize(12).fontColor(muted)
      }.alignItems(HorizontalAlign.Start).layoutWeight(1)
    }.width('100%').padding(14).borderRadius(16).backgroundColor(Color.White)
      .border({ width: 1, color: item.read ? Color.Transparent : '#91CFB4' })
      .onClick(() => this.read(item))
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        PageTitle({ title: '告警中心', subtitle: '1 号棚  /  环境告警' })
        Column({ space: 10 }) {
          Row() {
            Image($r('app.media.farm_temp')).width(19).height(19).colorFilter(tint(green))
            Text(' 高温阈值').fontSize(16).fontWeight(FontWeight.Bold).fontColor(ink)
            Blank()
            Text(this.hasLimit ? this.threshold + ' ℃' : '—')
              .fontSize(23).fontWeight(FontWeight.Bold).fontColor(green)
          }.width('100%')
          Slider({ value: this.threshold, min: 25, max: 40, step: 1 })
            .width('100%').selectedColor(green).trackColor(mint)
            .blockStyle({ type: SliderBlockType.IMAGE, image: $r('app.media.farm_knob') })
            .blockSize({ width: 24, height: 24 })
            .enabled(this.settingReady)
            .onChange((v: number, mode: SliderChangeMode) => {
              this.threshold = v
              if (mode === SliderChangeMode.End || mode === SliderChangeMode.Click) this.saveLimit(v)
            })
          Row() {
            Text('25 ℃').fontSize(12).fontColor(muted)
            Blank()
            Text('40 ℃').fontSize(12).fontColor(muted)
          }.width('100%')
          if (this.settingError) {
            Text(this.settingError).fontSize(13).fontColor(amber).onClick(() => this.loadLimit())
          }
        }.width('100%').padding(16).borderRadius(20).backgroundColor(Color.White)
        Row({ space: 6 }) {
          Text('告警记录').fontSize(17).fontWeight(FontWeight.Bold).fontColor(ink)
          Blank()
          this.filter(false)
          this.filter(true)
        }.width('100%').margin({ top: 6, bottom: 2 })
        if (this.error) { Notice({ message: this.error }) }
        if (this.loaded && !(this.unreadOnly ? this.unread() : this.alarms).length) {
          Column({ space: 12 }) {
            Image($r('app.media.farm_check')).width(32).height(32).colorFilter(tint(green))
            Text(this.unreadOnly ? '告警已全部读完' : '暂无告警').fontSize(14).fontColor(muted)
          }.width('100%').padding(30).backgroundColor(Color.White).borderRadius(18)
        }
        ForEach(this.unreadOnly ? this.unread() : this.alarms, (item: AlarmItem) => {
          this.alarmRow(item)
        }, (item: AlarmItem) => item.id.toString() + '-' + item.read.toString())
      }.alignItems(HorizontalAlign.Start).width('100%').padding(16)
    }.height('100%').width('100%').align(Alignment.Top).scrollBar(BarState.Auto)
  }
}
