export const ink = '#17362E'
export const muted = '#62766E'
export const green = '#08765B'
export const mint = '#E0F4E9'
export const paper = '#F3F7F4'
export const line = '#E4ECE7'
export const amber = '#A94B1B'
export const blue = '#416C92'

export function tint(hex: string): number[] {
  const rgb = parseInt(hex.slice(1), 16)
  return [0, 0, 0, 0, ((rgb >> 16) & 255) / 255, 0, 0, 0, 0, ((rgb >> 8) & 255) / 255,
    0, 0, 0, 0, (rgb & 255) / 255, 0, 0, 0, 1, 0]
}

@Component
export struct PageTitle {
  title: string = ''
  subtitle: string = ''
  real: boolean = false

  build() {
    Column({ space: 10 }) {
      Row({ space: 10 }) {
        Column({ space: 4 }) {
          Text(this.title).fontSize(23).fontWeight(FontWeight.Bold).fontColor(ink)
          Text(this.subtitle).fontSize(12).fontColor(muted)
        }.alignItems(HorizontalAlign.Start).layoutWeight(1)
        Row({ space: 5 }) {
          Image(this.real ? $r('app.media.farm_chip') : $r('app.media.farm_leaf'))
            .width(15).height(15).colorFilter(tint(this.real ? green : blue))
          Text(this.real ? '真机' : '模拟').fontSize(12).fontWeight(FontWeight.Medium)
            .fontColor(this.real ? green : blue)
        }.padding({ left: 10, right: 10, top: 6, bottom: 6 }).borderRadius(16)
          .backgroundColor(this.real ? mint : '#E3EDF8')
      }.width('100%')

      Row({ space: 9 }) {
        Image($r('app.media.farm_chip')).width(18).height(18).colorFilter(tint(green))
        Column({ space: 5 }) {
          Text('计算机技术  ·  05 班').fontSize(10).fontColor(muted)
          Row({ space: 12 }) {
            Row({ space: 4 }) {
              Text('姓名').fontSize(9).fontColor(muted)
              Text('徐文彬').fontSize(10).fontWeight(FontWeight.Medium).fontColor(ink)
            }.layoutWeight(1)
            Row({ space: 4 }) {
              Text('学号').fontSize(9).fontColor(muted)
              Text('2601027130').fontSize(9).fontWeight(FontWeight.Medium).fontColor(ink)
            }.layoutWeight(1)
          }.width('100%')
        }.alignItems(HorizontalAlign.Start).layoutWeight(1)
      }.width('100%').padding({ left: 12, right: 12, top: 9, bottom: 9 })
        .backgroundColor('#E4F2EB').borderRadius(14)
    }.width('100%')
  }
}

@Component
export struct Notice {
  message: string = ''

  build() {
    Row({ space: 8 }) {
      Image($r('app.media.farm_alert')).width(17).height(17).colorFilter(tint(amber))
      Text(this.message).fontSize(13).fontColor(amber).layoutWeight(1)
    }.width('100%').padding(12).borderRadius(14).backgroundColor('#FFF0DF')
  }
}
