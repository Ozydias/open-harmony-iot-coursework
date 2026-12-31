export const ink = '#142F29'
export const muted = '#5F756D'
export const green = '#08765B'
export const mint = '#E0F4E9'
export const paper = '#F3F7F4'
export const line = '#E4ECE7'
export const amber = '#A94B1B'

// 保持 SVG 的透明区域和描边，只替换图标颜色。
export function tint(hex: string): number[] {
  const rgb = parseInt(hex.slice(1), 16)
  return [0, 0, 0, 0, ((rgb >> 16) & 255) / 255, 0, 0, 0, 0, ((rgb >> 8) & 255) / 255,
    0, 0, 0, 0, (rgb & 255) / 255, 0, 0, 0, 1, 0]
}

function pair(v: number): string {
  return (v < 10 ? '0' : '') + v
}

export function clock(ts: number, seconds: boolean = true): string {
  const d = new Date(ts * 1000)
  return pair(d.getHours()) + ':' + pair(d.getMinutes()) + (seconds ? ':' + pair(d.getSeconds()) : '')
}

export function stamp(ts: number): string {
  const d = new Date(ts * 1000)
  return pair(d.getMonth() + 1) + '/' + pair(d.getDate()) + '  ' + clock(ts)
}

@Component
export struct PageTitle {
  title: string = ''
  subtitle: string = ''
  real: boolean = false
  build() {
    Row({ space: 10 }) {
      Column({ space: 4 }) {
        Text(this.title).fontWeight(FontWeight.Bold).fontSize(24).fontColor(ink)
        Text(this.subtitle).fontSize(12).fontColor(muted)
      }.alignItems(HorizontalAlign.Start).layoutWeight(1)
      Row({ space: 5 }) {
        Image(this.real ? $r('app.media.farm_chip') : $r('app.media.farm_leaf'))
          .width(15).height(15).colorFilter(tint(this.real ? green : '#416C92'))
        Text(this.real ? '真机' : '模拟').fontSize(12).fontWeight(FontWeight.Medium)
          .fontColor(this.real ? green : '#416C92')
      }.padding({ left: 10, right: 10, top: 6, bottom: 6 }).borderRadius(16)
        .backgroundColor(this.real ? mint : '#E3EDF8')
    }.width('100%').padding({ top: 5, bottom: 3 })
  }
}

@Component
export struct Notice {
  @Prop message: string = ''
  build() {
    Row({ space: 8 }) {
      Image($r('app.media.farm_alert')).width(17).height(17).colorFilter(tint(amber))
      Text(this.message).fontSize(13).fontColor(amber).layoutWeight(1)
    }.width('100%').padding(12).borderRadius(14).backgroundColor('#FFF0DF')
  }
}
