import { getLatest, getHistory } from '../service/ApiClient'
import { Telemetry } from '../model/Telemetry'
import { PageTitle, Notice, tint, green, ink, muted, line } from './FarmUI'

@Component
export struct Overview {
  @State latest: Telemetry = { ts: 0, seq: 0, devId: 'dev01', temp: 0, humi: 0, lux: 0, fan: 0, light: 0 }
  @State history: Telemetry[] = []
  @State loading: boolean = true
  @State error: string = ''
  private timer: number = -1

  aboutToAppear(): void {
    this.load()
    this.timer = setInterval(() => this.load(), 30000)
  }

  aboutToDisappear(): void {
    if (this.timer !== -1) clearInterval(this.timer)
  }

  async load(): Promise<void> {
    try {
      this.latest = await getLatest('dev01')
      this.history = await getHistory('dev01', 24)
      this.error = ''
    } catch (e) {
      this.error = (e as Error).message
    } finally {
      this.loading = false
    }
  }

  reading(item: Telemetry, index: number): number {
    return index === 0 ? item.temp : index === 1 ? item.humi : item.lux
  }

  barHeight(value: number): number {
    return Math.min(100, Math.max(8, (value - 18) * 8))
  }

  @Builder
  metric(index: number, icon: Resource, color: string) {
    Column({ space: 8 }) {
      Row({ space: 5 }) {
        Image(icon).width(16).height(16).colorFilter(tint(color))
        Text(index === 0 ? '温度' : index === 1 ? '湿度' : '光照')
          .fontSize(12).fontColor(muted)
      }
      Text(this.latest.ts ? this.reading(this.latest, index).toFixed(index === 2 ? 0 : 1) : '—')
        .fontSize(25).fontWeight(FontWeight.Bold).fontColor(ink)
      Text(index === 0 ? '℃' : index === 1 ? '%RH' : 'lx').fontSize(11).fontColor(muted)
    }.alignItems(HorizontalAlign.Start).layoutWeight(1).padding(12)
      .backgroundColor(Color.White).borderRadius(17)
      .border({ width: 1, color: line })
  }

  build() {
    Refresh({ refreshing: $$this.loading }) {
      Scroll() {
        Column({ space: 13 }) {
          PageTitle({ title: '温室环境总览', subtitle: '实时指标与近 24 小时趋势 · 30 秒刷新', real: false })

          Stack({ alignContent: Alignment.TopStart }) {
            Image($r('app.media.farm_hills')).width('100%').height(112).objectFit(ImageFit.Fill)
            Column({ space: 6 }) {
              Text('1 号棚 · 东侧').fontSize(19).fontWeight(FontWeight.Bold).fontColor('#164C3B')
              Text(this.latest.ts ? `更新于 ${new Date(this.latest.ts * 1000).toLocaleTimeString()}` : '等待环境数据')
                .fontSize(11).fontColor('#496A5D')
              Text('温度  /  湿度  /  光照').fontSize(10).fontColor('#496A5D')
            }.alignItems(HorizontalAlign.Start).width('100%')
              .padding({ left: 16, right: 15, top: 14, bottom: 14 })
          }.width('100%').borderRadius(18).clip(true)

          if (this.error.length > 0) {
            Notice({ message: `读取失败：${this.error}` })
          }

          Row({ space: 8 }) {
            this.metric(0, $r('app.media.farm_temp'), green)
            this.metric(1, $r('app.media.farm_water'), '#286CA3')
            this.metric(2, $r('app.media.farm_sun'), '#AD6217')
          }.width('100%')

          Column({ space: 12 }) {
            Row() {
              Column({ space: 3 }) {
                Text('24 小时温度趋势').fontSize(16).fontWeight(FontWeight.Bold).fontColor(ink)
                Text('每个柱形代表一段温度采样').fontSize(11).fontColor(muted)
              }.alignItems(HorizontalAlign.Start).layoutWeight(1)
              Text('℃').fontSize(12).fontColor(muted)
            }.width('100%')

            if (this.history.length > 0) {
              Row({ space: 3 }) {
                ForEach(this.history.slice(-24), (item: Telemetry) => {
                  Column() {
                    Blank().layoutWeight(1)
                    Column().width(7).height(this.barHeight(item.temp))
                      .backgroundColor(green).borderRadius(4)
                  }.height(106).layoutWeight(1).justifyContent(FlexAlign.End)
                })
              }.width('100%').height(106).alignItems(VerticalAlign.Bottom)
              Divider().color(line)
              Row() {
                Text('24 小时前').fontSize(10).fontColor(muted)
                Blank()
                Text(this.latest.ts ? new Date(this.latest.ts * 1000).toLocaleTimeString() : '现在')
                  .fontSize(10).fontColor(muted)
              }.width('100%')
            } else {
              Column({ space: 6 }) {
                Text(this.loading ? '正在加载趋势…' : '暂无历史趋势数据').fontSize(13).fontColor(muted)
                Text('下拉页面可立即刷新').fontSize(11).fontColor(muted)
              }.width('100%').height(106).justifyContent(FlexAlign.Center)
            }
          }.width('100%').padding(15).backgroundColor(Color.White).borderRadius(18)
            .border({ width: 1, color: line })
        }.width('100%').padding({ left: 16, right: 16, top: 14, bottom: 18 })
      }.width('100%').height('100%').align(Alignment.Top).scrollBar(BarState.Off)
    }.onRefreshing(() => this.load())
  }

}
