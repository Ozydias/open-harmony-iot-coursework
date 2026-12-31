import { getLatest, getHistory } from '../service/ApiClient'
import { Telemetry } from '../model/Telemetry'
import { tint, PageTitle, Notice, clock, green, ink, muted, mint, line } from './FarmUI'

@Component
export struct Overview {
  @State latest: Telemetry = { ts: 0, seq: 0, devId: 'dev01', temp: 0, humi: 0, lux: 0, fan: 0, light: 0 }
  @State history: Telemetry[] = []
  @State loading: boolean = false
  @State error: string = ''
  @State selected: number = 0
  private labels: string[] = ['温度', '湿度', '光照']
  private units: string[] = ['℃', '%RH', 'lx']
  private colors: string[] = [green, '#286CA3', '#AD6217']
  private timer: number = -1
  private busy: boolean = false
  private ctx: CanvasRenderingContext2D = new CanvasRenderingContext2D(new RenderingContextSettings(true))

  aboutToAppear(): void {
    this.load()
    this.timer = setInterval(() => this.load(), 30000)
  }

  aboutToDisappear(): void { clearInterval(this.timer) }

  async load(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      const latest = await getLatest('dev01')
      this.latest = latest
      this.history = (await getHistory('dev01', 24)).slice(-24)
      this.error = ''
      this.draw()
    } catch {
      this.error = this.latest.ts ? '刷新失败，已保留上次数据' : '暂时无法获取数据，请下拉重试'
    } finally {
      this.busy = false
      this.loading = false
    }
  }

  reading(d: Telemetry, index: number): number {
    return index === 0 ? d.temp : index === 1 ? d.humi : d.lux
  }

  values(): number[] {
    return this.history.map((d: Telemetry): number => this.reading(d, this.selected))
  }

  draw(): void {
    const c = this.ctx
    const w = c.width
    const h = c.height
    const v = this.values()
    if (!w || !h || v.length < 2) return
    c.clearRect(0, 0, w, h)
    const low = Math.floor(Math.min(...v))
    const step = Math.max(1, Math.ceil((Math.max(...v) - low) / 3))
    const high = low + step * 3
    const bottom = h - 26
    const left = 32
    const dx = (w - left - 8) / (v.length - 1)
    const y = (val: number): number => 10 + (high - val) / (high - low) * (bottom - 10)
    c.font = '11vp sans-serif'
    c.textAlign = 'right'
    c.textBaseline = 'middle'
    for (let i = 0; i < 4; i++) {
      const n = low + i * step
      c.fillStyle = muted
      c.fillText(n.toString(), left - 8, y(n))
      c.beginPath()
      c.moveTo(left, y(n))
      c.lineTo(w - 5, y(n))
      c.strokeStyle = line
      c.lineWidth = 1
      c.stroke()
    }
    for (let i = 0; i < 5; i++) {
      const idx = Math.round((v.length - 1) * i / 4)
      c.textAlign = i === 0 ? 'left' : i === 4 ? 'right' : 'center'
      c.fillText(clock(this.history[idx].ts, false), left + dx * idx, h - 9)
    }
    const color = this.colors[this.selected]
    c.beginPath()
    c.moveTo(left, y(v[0]))
    for (let i = 1; i < v.length; i++) {
      const center = left + (i - 0.5) * dx
      c.bezierCurveTo(center, y(v[i - 1]), center, y(v[i]), left + i * dx, y(v[i]))
    }
    c.lineWidth = 2.5
    c.strokeStyle = color
    c.stroke()
    c.lineTo(left + dx * (v.length - 1), bottom)
    c.lineTo(left, bottom)
    c.closePath()
    const fade = c.createLinearGradient(0, 10, 0, bottom)
    fade.addColorStop(0, color)
    fade.addColorStop(1, '#FFFFFF')
    c.globalAlpha = 0.21
    c.fillStyle = fade
    c.fill()
    c.globalAlpha = 1
    c.beginPath()
    c.arc(left + dx * (v.length - 1), y(v[v.length - 1]), 4, 0, 2 * Math.PI)
    c.fillStyle = color
    c.fill()
    c.strokeStyle = '#FFFFFF'
    c.lineWidth = 1.5
    c.stroke()
  }

  @Builder
  metric(index: number, icon: Resource) {
    Column({ space: 9 }) {
      Row({ space: 4 }) {
        Image(icon).width(17).height(17).colorFilter(tint(this.colors[index]))
        Text(this.labels[index]).fontSize(13).fontColor(muted)
      }
      Text(this.latest.ts ? this.reading(this.latest, index).toFixed(index === 2 ? 0 : 1) : '—')
        .fontSize(26).fontWeight(FontWeight.Bold).fontColor(ink)
      Row() {
        Text(this.units[index]).fontSize(12).fontColor(muted)
        Blank()
        if (this.selected === index) {
          Row().width(16).height(4).backgroundColor(this.colors[index]).borderRadius(2)
        }
      }.width('100%')
    }.alignItems(HorizontalAlign.Start).padding(12).layoutWeight(1)
      .backgroundColor(Color.White).borderRadius(17)
      .border({ width: 1.5, color: this.selected === index ? this.colors[index] : Color.Transparent })
      .onClick(() => { this.selected = index; this.draw() })
  }

  statistic(index: number): number {
    const v = this.values()
    if (index === 0) return Math.min(...v)
    if (index === 2) return Math.max(...v)
    return v.reduce((a: number, b: number): number => a + b, 0) / v.length
  }

  @Builder
  stat(label: string, index: number) {
    Column({ space: 5 }) {
      Text(label).fontSize(12).fontColor(muted)
      Text(this.statistic(index).toFixed(this.selected === 2 ? 0 : 1)).fontSize(17).fontWeight(FontWeight.Medium).fontColor(ink)
    }.layoutWeight(1)
  }

  build() {
    Refresh({ refreshing: $$this.loading }) {
      Scroll() {
        Column({ space: 14 }) {
          PageTitle({ title: '田间日记', subtitle: '温室环境总览' })
          Stack({ alignContent: Alignment.TopStart }) {
            Image($r('app.media.farm_hills')).width('100%').height(134).objectFit(ImageFit.Fill)
            Column({ space: 7 }) {
              Text('1 号棚 · 东侧').fontSize(20).fontWeight(FontWeight.Bold).fontColor('#124C3C')
              Text(this.latest.ts ? clock(this.latest.ts) + ' 更新' : '等待数据')
                .fontSize(12).fontColor('#3D675B')
            }.alignItems(HorizontalAlign.Start).padding(18)
          }.width('100%').borderRadius(20).clip(true).backgroundColor(mint)
          if (this.error) { Notice({ message: this.error }) }
          Row({ space: 9 }) {
            this.metric(0, $r('app.media.farm_temp'))
            this.metric(1, $r('app.media.farm_water'))
            this.metric(2, $r('app.media.farm_sun'))
          }.width('100%')
          Column({ space: 14 }) {
            Row() {
              Text(this.labels[this.selected] + '趋势').fontSize(17).fontWeight(FontWeight.Bold).fontColor(ink)
              Text('  / ' + this.units[this.selected]).fontSize(12).fontColor(muted)
              Blank()
              Text('近 24 小时').fontSize(12).fontColor(muted)
            }.width('100%')
            if (this.history.length >= 2) {
              Canvas(this.ctx).width('100%').height(146).onReady(() => this.draw())
              Divider().color(line)
              Row() {
                this.stat('最低', 0)
                this.stat('平均', 1)
                this.stat('最高', 2)
              }.width('100%')
            } else {
              Text(this.latest.ts ? '暂无趋势数据' : '等待环境数据').height(115).fontSize(14).fontColor(muted)
            }
          }.width('100%').padding(16).backgroundColor(Color.White).borderRadius(20)
        }.width('100%').padding(16)
      }.width('100%').height('100%').align(Alignment.Top).scrollBar(BarState.Off)
    }.onRefreshing(() => this.load())
  }
}
