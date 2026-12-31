import { control, getBoardState } from '../service/ApiClient'
import { promptAction } from '@kit.ArkUI'
import { PageTitle, Notice, tint, green, ink, muted, line, amber } from './FarmUI'

@Component
export struct Control {
  @State fan: boolean = false
  @State light: boolean = false
  @State pump: boolean = false
  @State pending: string = ''
  @State result: string = '正在同步设备状态'
  @State ready: boolean = false
  @State hasDevice: boolean = false

  async aboutToAppear(): Promise<void> {
    await this.syncState()
  }

  async syncState(): Promise<void> {
    try {
      const d = await getBoardState()
      this.fan = d.fan === 1
      this.light = d.light === 1
      this.hasDevice = Date.now() / 1000 - d.ts < 75
      if (!this.hasDevice) throw new Error('遥测已超时')
      this.ready = true
      this.result = '设备在线，可接收控制指令'
    } catch {
      this.ready = false
      this.result = '同步失败，请检查设备连接后重试'
    }
  }

  current(action: string): boolean {
    return action === 'fan' ? this.fan : action === 'light' ? this.light : this.pump
  }

  update(action: string, value: boolean): void {
    if (action === 'fan') this.fan = value
    if (action === 'light') this.light = value
    if (action === 'pump') this.pump = value
  }

  async send(action: string, value: boolean): Promise<void> {
    if (this.pending) return
    this.pending = action
    this.result = '指令已下发，等待设备 ACK…'
    this.update(action, value)
    try {
      const ack = await control('dev01', action, value ? 1 : 0)
      if (ack.code !== 0) throw new Error(ack.msg)
      this.result = `执行成功 · ${ack.cmdId}`
      promptAction.showToast({ message: value ? '设备已开启' : '设备已关闭' })
    } catch (e) {
      this.update(action, !value)
      this.result = '执行失败，开关已恢复原状态'
      promptAction.showToast({ message: `控制失败：${(e as Error).message}` })
    } finally {
      this.pending = ''
    }
  }

  @Builder
  switchRow(title: string, desc: string, action: string, icon: Resource) {
    Row({ space: 12 }) {
      Image(icon).width(22).height(22).colorFilter(tint(action === 'pump' ? amber : green))
      Column({ space: 5 }) {
        Text(title).fontSize(16).fontWeight(FontWeight.Medium).fontColor(ink)
        Text(desc).fontSize(11).fontColor(muted)
      }.alignItems(HorizontalAlign.Start).layoutWeight(1)
      Column({ space: 5 }) {
        Text(action === 'pump' ? '暂不可用' : this.current(action) ? '已开启' : '已关闭')
          .fontSize(10).fontColor(action === 'pump' ? muted : this.current(action) ? green : muted)
        Toggle({ type: ToggleType.Switch, isOn: this.current(action) }).hitTestBehavior(HitTestMode.None)
      }.alignItems(HorizontalAlign.End)
    }.width('100%').padding({ left: 14, right: 13, top: 14, bottom: 14 })
      .backgroundColor(Color.White).border({ width: 1, color: line }).borderRadius(17)
      .enabled(this.ready && !this.pending && action !== 'pump')
      .onClick(() => {
        const next = !this.current(action)
        if (this.pending) return
        AlertDialog.show({
          title: '确认设备操作',
          message: `${next ? '开启' : '关闭'}${title}？设备收到 ACK 后页面才显示成功。`,
          primaryButton: { value: '取消', action: () => {} },
          secondaryButton: { value: '确认', action: () => this.send(action, next) }
        })
      })
  }

  build() {
    Scroll() {
      Column({ space: 13 }) {
        PageTitle({ title: '设备远程控制', subtitle: '二次确认 · 等待设备 ACK · 失败自动回滚', real: true })

        Row({ space: 10 }) {
          Image($r('app.media.farm_chip')).width(19).height(19).colorFilter(tint(this.ready ? green : amber))
          Column({ space: 4 }) {
            Text(this.ready ? '连接状态' : '连接未就绪').fontSize(11).fontColor(muted)
            Text(this.result).fontSize(13).fontWeight(FontWeight.Medium)
              .fontColor(this.ready ? ink : amber)
          }.alignItems(HorizontalAlign.Start).layoutWeight(1)
          if (!this.ready) {
            Button('重试').fontSize(11).onClick(() => this.syncState())
              .backgroundColor(green).fontColor(Color.White)
          }
        }.width('100%').padding(13).backgroundColor(this.ready ? '#EAF5EE' : '#FFF0DF')
          .borderRadius(16)

        if (this.result.includes('失败')) {
          Notice({ message: this.result })
        }

        Row() {
          Text('设备开关').fontSize(16).fontWeight(FontWeight.Bold).fontColor(ink)
          Blank()
          Text('操作前需确认').fontSize(11).fontColor(muted)
        }.width('100%')

        this.switchRow('风扇', '真实设备 · 收到 ACK 后更新状态', 'fan', $r('app.media.farm_fan'))
        this.switchRow('补光', '真实设备 · 收到 ACK 后更新状态', 'light', $r('app.media.farm_sun'))
        this.switchRow('水泵', '当前固件未实现水泵服务', 'pump', $r('app.media.farm_water'))

        if (this.pending) {
          Row({ space: 7 }) {
            Image($r('app.media.farm_refresh')).width(15).height(15).colorFilter(tint(amber))
            Text('等待设备确认，请勿重复操作').fontSize(11).fontColor(amber)
          }.width('100%').padding({ left: 2, top: 2 })
        }
      }.width('100%').padding({ left: 16, right: 16, top: 14, bottom: 18 })
    }.width('100%').height('100%').scrollBar(BarState.Off)
  }
}
