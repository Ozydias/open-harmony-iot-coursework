import { control, getBoardState } from '../service/ApiClient'
import { tint, PageTitle, green, muted, ink, mint, line, amber } from './FarmUI'

interface Receipt {
  label: string
  ms: number
  id: string
}

@Component
export struct Control {
  @State fan: boolean = false
  @State light: boolean = false
  @State pending: string = ''
  @State records: Receipt[] = []
  @State times: number[] = []
  @State result: string = '正在同步设备状态'
  @State detail: string = ''
  @State ready: boolean = false
  @State syncing: boolean = false
  @State failed: boolean = false

  aboutToAppear(): void { this.sync() }

  async sync(): Promise<void> {
    if (this.pending || this.syncing) return
    this.syncing = true
    this.ready = false
    this.failed = false
    this.result = '正在同步设备状态'
    this.detail = ''
    try {
      const d = await getBoardState()
      this.fan = d.fan === 1
      this.light = d.light === 1
      this.ready = Date.now() / 1000 - d.ts < 75
      this.failed = !this.ready
      this.result = this.ready ? '设备在线' : '遥测已超时'
      this.detail = this.ready ? '等待控制指令' : '请检查开发板连接'
    } catch {
      this.failed = true
      this.result = '设备状态暂不可用'
      this.detail = '请检查平台连接后重新同步'
    } finally { this.syncing = false }
  }

  record(action: string, value: boolean, ms: number, id: string): void {
    if (this.records.length >= 10) return
    const label = (action === 'fan' ? '风扇' : '补光') + (value ? '开' : '关')
    this.records.push({ label: label, ms: ms, id: id })
    console.info('FARM14 ' + this.records.length + ' ' + action + ' ' + (value ? 1 : 0) + ' ' + ms + ' ms ' + id)
    if (id !== 'FAIL') this.times = this.times.concat([ms]).sort((a: number, b: number): number => a - b)
  }

  async send(action: string, value: boolean): Promise<void> {
    if (this.pending || !this.ready) return
    const start = Date.now()
    this.pending = action
    this.failed = false
    this.result = '等待设备回执'
    this.detail = (value ? '正在开启' : '正在关闭') + (action === 'fan' ? '风扇' : '补光')
    try {
      const ack = await control('dev01', action, value ? 1 : 0)
      if (ack.code !== 0) throw new Error(ack.msg)
      if (action === 'fan') this.fan = value
      else this.light = value
      this.record(action, value, Date.now() - start, ack.cmdId)
      this.result = '设备已执行'
      this.detail = 'ACK  ' + ack.cmdId
    } catch {
      this.failed = true
      this.record(action, value, Date.now() - start, 'FAIL')
      this.result = '未收到成功回执'
      this.detail = '开关保留原状态，请核对真机'
    } finally { this.pending = '' }
  }

  confirm(action: string, title: string, value: boolean): void {
    if (!this.ready || this.pending) return
    this.getUIContext().showAlertDialog({
      title: (value ? '开启' : '关闭') + title + '？',
      message: '将操作 1 号棚的 dev01 真机',
      primaryButton: { value: '取消', action: () => {} },
      secondaryButton: { value: '确认', fontColor: green, action: () => { this.send(action, value) } }
    })
  }

  isOn(action: string): boolean {
    return action === 'fan' ? this.fan : this.light
  }

  @Builder
  device(title: string, icon: Resource, action: string) {
    Row({ space: 12 }) {
      Row() {
        Image(icon).width(24).height(24).colorFilter(tint(action === 'fan' ? green : '#AD6217'))
      }.width(44).height(44).borderRadius(14).backgroundColor(action === 'fan' ? mint : '#FFF2D6')
        .justifyContent(FlexAlign.Center)
      Column({ space: 4 }) {
        Text(title).fontSize(16).fontColor(ink).fontWeight(FontWeight.Bold)
        Text(this.pending === action ? '执行中…' : !this.ready ? '状态未知' : this.isOn(action) ? '已开启' : '已关闭')
          .fontSize(12).fontColor(this.isOn(action) && this.ready ? green : muted)
      }.layoutWeight(1).alignItems(HorizontalAlign.Start)
      Toggle({ type: ToggleType.Switch, isOn: action === 'fan' ? this.fan : this.light })
        .selectedColor(green).hitTestBehavior(HitTestMode.None)
        .opacity(this.ready && !this.pending ? 1 : 0.45)
    }.width('100%').height(73).enabled(this.ready && !this.pending)
      .onClick(() => this.confirm(action, title, !(action === 'fan' ? this.fan : this.light)))
  }

  statistic(index: number): string {
    const n = this.times.length
    if (index === 0) return n.toString()
    if (!n) return '—'
    if (index === 1) return (this.times.reduce((a: number, b: number): number => a + b, 0) / n).toFixed(1)
    return this.times[Math.ceil(n * 0.95) - 1].toString()
  }

  @Builder
  figure(label: string, index: number) {
    Column({ space: 4 }) {
      Text(label).fontSize(11).fontColor(muted)
      Text(this.statistic(index)).fontWeight(FontWeight.Bold).fontSize(18).fontColor(ink)
    }.layoutWeight(1)
  }

  build() {
    Scroll() {
      Column({ space: 14 }) {
        PageTitle({ title: '远程控制', subtitle: '1 号棚  /  BearPi dev01', real: true })
        Row({ space: 9 }) {
          Image(this.failed ? $r('app.media.farm_alert') : this.pending || this.syncing ?
            $r('app.media.farm_clock') : $r('app.media.farm_check')).width(20).height(20)
            .colorFilter(tint(this.failed ? amber : green))
          Column({ space: 4 }) {
            Text(this.result).fontSize(15).fontColor(this.failed ? amber : green).fontWeight(FontWeight.Bold)
            if (this.detail) { Text(this.detail).fontSize(12).fontColor(ink) }
          }.alignItems(HorizontalAlign.Start).layoutWeight(1)
          if (this.failed) {
            Button('重新同步').fontSize(12).height(34).backgroundColor(Color.White)
              .fontColor(green).onClick(() => this.sync())
          }
        }.width('100%').padding(14).borderRadius(16).backgroundColor(this.failed ? '#FFF0DF' : mint)
        Column() {
          this.device('风扇', $r('app.media.farm_fan'), 'fan')
          Divider().color(line)
          this.device('补光', $r('app.media.farm_sun'), 'light')
        }.width('100%').padding({ left: 16, right: 16 }).backgroundColor(Color.White).borderRadius(20)
        Column({ space: 12 }) {
          Row() {
            Text('控制回执').fontSize(17).fontColor(ink).fontWeight(FontWeight.Bold)
            Blank()
            Text(this.records.length + ' / 10').fontSize(14).fontColor(green).fontWeight(FontWeight.Bold)
          }.width('100%')
          Progress({ value: this.records.length, total: 10, type: ProgressType.Linear })
            .color(green).backgroundColor(line).width('100%')
          Row() {
            this.figure('成功次数', 0)
            this.figure('平均 / ms', 1)
            this.figure('P95 / ms', 2)
          }.width('100%')
          Divider().color(line)
          if (this.records.length === 0) {
            Column({ space: 8 }) {
              Image($r('app.media.farm_clock')).width(26).height(26).colorFilter(tint(muted))
              Text('暂无控制记录').fontSize(14).fontWeight(FontWeight.Medium).fontColor(ink)
              Text('操作设备后可查看回执编号和耗时').fontSize(12).fontColor(muted)
            }.padding(16)
          } else {
            Column() {
              ForEach(this.records, (row: Receipt, i: number) => {
                Row({ space: 5 }) {
                  Text((i + 1).toString()).width(17).fontColor(muted).fontSize(11)
                  Text(row.label).fontSize(12).fontColor(ink)
                  Text(row.id === 'FAIL' ? '未确认' : row.id).fontSize(11).minFontSize(9).maxFontSize(11)
                    .maxLines(1).layoutWeight(1).fontColor(row.id === 'FAIL' ? amber : muted)
                  Text(row.ms + ' ms').fontSize(12).fontColor(row.id === 'FAIL' ? amber : green)
                }.height(25).width('100%')
              })
            }
          }
          if (this.records.length === 10) {
            Button('开始新一组').height(40).width('100%').fontSize(14).backgroundColor(green)
              .enabled(!this.pending).onClick(() => { this.records = []; this.times = [] })
          }
        }.width('100%').padding(16).borderRadius(20).backgroundColor(Color.White)
      }.width('100%').padding(16)
    }.height('100%').width('100%').align(Alignment.Top).scrollBar(BarState.Auto)
  }
}
