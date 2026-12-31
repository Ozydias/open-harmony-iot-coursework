import { getBoard } from '../service/ApiClient'
import { Telemetry } from '../model/Telemetry'
import { tint, PageTitle, Notice, ink, muted, mint, green, line, clock, stamp } from './FarmUI'

@Component
export struct Board {
  @State data: Telemetry[] = []
  @State busy: boolean = false
  @State error: string = ''
  @State recent: boolean = false
  private timer: number = -1

  aboutToAppear(): void {
    this.load()
    this.timer = setInterval(() => this.load(), 30000)
  }

  aboutToDisappear(): void { clearInterval(this.timer) }

  async load(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      this.data = await getBoard()
      this.error = ''
      this.recent = this.data.length > 0 && Date.now() / 1000 - this.data[0].ts <= 75
    } catch {
      this.recent = false
      this.error = '读取失败，请检查本地服务和 MySQL 连接'
    } finally { this.busy = false }
  }

  reading(index: number): string {
    if (!this.data.length) return '—'
    const d = this.data[0]
    return index === 0 ? d.temp.toFixed(1) : index === 1 ? d.humi.toFixed(1) : d.lux.toString()
  }

  @Builder
  metric(name: string, index: number) {
    Column({ space: 7 }) {
      Text(name).fontSize(12).fontColor('#C5E8D8')
      Text(this.reading(index)).fontSize(26).fontColor(Color.White).fontWeight(FontWeight.Bold)
        .minFontSize(18).maxFontSize(26).maxLines(1)
    }.alignItems(HorizontalAlign.Start).layoutWeight(1)
  }

  active(fan: boolean): boolean {
    return this.data.length > 0 && (fan ? this.data[0].fan : this.data[0].light) === 1
  }

  @Builder
  device(icon: Resource, name: string, fan: boolean) {
    Row({ space: 8 }) {
      Image(icon).width(20).height(20).colorFilter(tint(this.active(fan) ? green : muted))
      Text(name).fontSize(14).fontColor(ink)
      Blank()
      Text(this.active(fan) ? '开' : '关').fontSize(14).fontWeight(FontWeight.Bold).fontColor(this.active(fan) ? green : muted)
    }.layoutWeight(1).padding(14).backgroundColor(this.active(fan) ? mint : Color.White).borderRadius(16)
  }

  @Builder
  item(time: string, temp: string, humi: string, lux: string, header: boolean) {
    Row() {
      Text(time).fontSize(13).fontColor(header ? muted : ink).layoutWeight(1.25)
      Text(temp).fontSize(13).fontColor(header ? muted : ink).layoutWeight(1).textAlign(TextAlign.End)
      Text(humi).fontSize(13).fontColor(header ? muted : ink).layoutWeight(1).textAlign(TextAlign.End)
      Text(lux).fontSize(13).fontColor(header ? muted : ink).layoutWeight(1).textAlign(TextAlign.End)
    }.width('100%').height(39)
  }

  build() {
    Scroll() {
      Column({ space: 14 }) {
        PageTitle({ title: '真机遥测', subtitle: '1 号棚  /  BearPi dev01', real: true })
        Column({ space: 22 }) {
          Row({ space: 7 }) {
            Text('●').fontSize(11).fontColor(this.recent ? '#98F5C3' : '#FFCE88')
            Text(this.error ? (this.data.length ? '上次记录' : '连接异常') :
              this.data.length ? (this.recent ? '上报正常' : '上报延迟') : this.busy ? '正在读取' : '暂无上报')
              .fontColor(Color.White).fontSize(14).fontWeight(FontWeight.Medium)
            Blank()
            if (this.data.length) {
              Text(stamp(this.data[0].ts)).fontSize(12).fontColor('#D6F1E8')
            }
          }.width('100%')
          Row() {
            this.metric('温度 / ℃', 0)
            this.metric('湿度 / %RH', 1)
            this.metric('光照 / lx', 2)
          }.width('100%')
        }.width('100%').padding(20).borderRadius(20).backgroundColor('#125D4D')
        if (this.error) {
          Notice({ message: this.error })
        } else if (this.data.length && !this.recent) {
          Notice({ message: '超过 75 秒未收到新数据，当前显示上次上报的状态' })
        }
        if (this.data.length) {
          Row({ space: 12 }) {
            this.device($r('app.media.farm_fan'), '风扇', true)
            this.device($r('app.media.farm_sun'), '补光', false)
          }.width('100%')
        }
        Column() {
          Row() {
            Text('最近上报').fontSize(17).fontColor(ink).fontWeight(FontWeight.Bold)
            Blank()
            Button({ type: ButtonType.Capsule }) {
              Row({ space: 5 }) {
                Image($r('app.media.farm_refresh')).width(15).height(15).colorFilter(tint(green))
                Text(this.busy ? '读取中' : '刷新').fontSize(13).fontColor(green)
              }
            }.height(34).padding({ left: 12, right: 12 }).backgroundColor(mint)
              .enabled(!this.busy).onClick(() => this.load())
          }.width('100%').margin({ bottom: 8 })
          if (this.data.length) {
            this.item('时间', '温度 ℃', '湿度 %', '光照 lx', true)
            ForEach(this.data, (d: Telemetry) => {
              Divider().color(line)
              this.item(clock(d.ts), d.temp.toFixed(1), d.humi.toFixed(1), d.lux.toString(), false)
            })
          } else {
            Column({ space: 10 }) {
              Image($r('app.media.farm_chip')).width(34).height(34).colorFilter(tint(muted))
              Text(this.error ? '真机数据暂不可用' : '等待设备上报').fontSize(15).fontColor(ink)
              Text('每 30 秒自动刷新').fontSize(12).fontColor(muted)
            }.width('100%').padding({ top: 38, bottom: 38 })
          }
        }.width('100%').padding(16).backgroundColor(Color.White).borderRadius(20)
      }.width('100%').padding(16)
    }.height('100%').width('100%').align(Alignment.Top).scrollBar(BarState.Auto)
  }
}
