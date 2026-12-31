import { getBoard } from '../service/ApiClient'
import { Telemetry } from '../model/Telemetry'
import { PageTitle, Notice, tint, green, ink, muted, line } from './FarmUI'

@Component
export struct Board {
  @State data: Telemetry[] = []
  @State note: string = '正在读取设备数据…'
  private timer: number = -1
  private busy: boolean = false

  aboutToAppear(): void {
    this.load()
    this.timer = setInterval(() => this.load(), 30000)
  }

  aboutToDisappear(): void {
    if (this.timer !== -1) clearInterval(this.timer)
  }

  async load(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      this.data = await getBoard()
      this.note = !this.data.length ? '暂无设备记录' :
        (Date.now() / 1000 - this.data[0].ts > 75 ? '上报延迟，请检查板端连接' : '最近 75 秒收到设备上报')
    } catch {
      this.note = '平台读取失败，请检查第十二章服务和本地连接'
    } finally {
      this.busy = false
    }
  }

  build() {
    Scroll() {
      Column({ space: 13 }) {
        PageTitle({ title: '真机数据看板', subtitle: 'BearPi dev01 · 第十二章 MySQL 遥测', real: true })

        if (!this.data.length) {
          Notice({ message: this.note })
        } else {
          Column({ space: 13 }) {
            Row({ space: 8 }) {
              Image($r('app.media.farm_chip')).width(16).height(16).colorFilter(tint(green))
              Text(this.note).fontSize(11).fontColor('#D7F3E2').layoutWeight(1)
            }.width('100%')

            Text(this.data[0].temp.toFixed(1) + ' ℃').fontSize(36)
              .fontWeight(FontWeight.Bold).fontColor(Color.White)
            Row() {
              Column({ space: 4 }) {
                Text('湿度').fontSize(10).fontColor('#C6E5D4')
                Text(this.data[0].humi.toFixed(1) + ' %RH').fontSize(14).fontColor(Color.White)
              }.alignItems(HorizontalAlign.Start).layoutWeight(1)
              Column({ space: 4 }) {
                Text('光照').fontSize(10).fontColor('#C6E5D4')
                Text(this.data[0].lux.toFixed(0) + ' lx').fontSize(14).fontColor(Color.White)
              }.alignItems(HorizontalAlign.Start).layoutWeight(1)
              Column({ space: 4 }) {
                Text('执行器').fontSize(10).fontColor('#C6E5D4')
                Text(`风扇 ${this.data[0].fan ? '开' : '关'} · 补光 ${this.data[0].light ? '开' : '关'}`)
                  .fontSize(12).fontColor(Color.White)
              }.alignItems(HorizontalAlign.Start).layoutWeight(1)
            }.width('100%')
          }.width('100%').padding(17).alignItems(HorizontalAlign.Start)
            .backgroundColor('#105E51').borderRadius(18)
        }

        Row() {
          Text('最近上报').fontSize(16).fontWeight(FontWeight.Bold).fontColor(ink)
          Blank()
          Text(`${this.data.length} 条`).fontSize(11).fontColor(muted)
        }.width('100%')

        if (this.data.length) {
          Column({ space: 0 }) {
            ForEach(this.data, (item: Telemetry) => {
              Column({ space: 8 }) {
                Row() {
                  Text(new Date(item.ts * 1000).toLocaleTimeString()).fontSize(11).fontColor(muted)
                  Blank()
                  Text(item.temp.toFixed(1) + ' ℃').fontSize(13).fontWeight(FontWeight.Medium).fontColor(ink)
                }.width('100%')
                Row() {
                  Text(item.humi.toFixed(1) + ' %RH').fontSize(10).fontColor(muted)
                  Blank()
                  Text(item.lux.toFixed(0) + ' lx').fontSize(10).fontColor(muted)
                }.width('100%')
              }.width('100%').padding({ left: 13, right: 13, top: 11, bottom: 11 })
              Divider().color(line)
            })
          }.width('100%').backgroundColor(Color.White).borderRadius(16)
            .border({ width: 1, color: line })
        }

        Button('刷新真机数据').width('100%').backgroundColor(green).onClick(() => this.load())
      }.width('100%').padding({ left: 16, right: 16, top: 14, bottom: 18 })
    }.width('100%').height('100%').scrollBar(BarState.Off)
  }

}
