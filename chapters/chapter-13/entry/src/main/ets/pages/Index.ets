import { Board } from './Board'
import { Overview } from './Overview'
import { Control } from './Control'
import { Alarm } from './Alarm'
import { tint, green, muted, paper, mint, line } from './FarmUI'

@Entry
@Component
struct Index {
  @State current: number = 0

  @Builder
  nav(index: number, label: string, icon: Resource) {
    Column({ space: 3 }) {
      Row() {
        Image(icon).width(21).height(21).colorFilter(tint(this.current === index ? green : muted))
      }.width(52).height(30).justifyContent(FlexAlign.Center).borderRadius(18)
        .backgroundColor(this.current === index ? mint : Color.Transparent)
      Text(label).fontSize(12).fontWeight(this.current === index ? FontWeight.Bold : FontWeight.Normal)
        .fontColor(this.current === index ? green : muted)
    }.width('100%').height('100%').justifyContent(FlexAlign.Center)
  }

  build() {
    Tabs({ barPosition: BarPosition.End, index: this.current }) {
      TabContent() {
        Overview()
      }.tabBar(this.nav(0, '总览', $r('app.media.farm_grid')))
      TabContent() {
        Control()
      }.tabBar(this.nav(1, '控制', $r('app.media.farm_sliders')))
      TabContent() {
        Alarm()
      }.tabBar(this.nav(2, '告警', $r('app.media.farm_bell')))
      TabContent() {
        Board()
      }.tabBar(this.nav(3, '真机', $r('app.media.farm_chip')))
    }
    .onChange((index: number) => { this.current = index })
    .barHeight(64).barBackgroundColor(Color.White).divider({ strokeWidth: 1, color: line })
    .width('100%').height('100%').backgroundColor(paper)
  }
}
