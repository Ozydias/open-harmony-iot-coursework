// 仅供 DevEco Studio / ArkTS 工程参考，不参与 Node.js 编译。
// 云函数调用、认证、Cloud DB 和 @ohos/cloud 的真实 API
// 请以当前 HarmonyOS SDK 与 AGC 工程模板为准。

interface DeviceView {
  deviceId: string;
  name: string;
  irrigationOn: boolean;
  temperature: number;
  soilMoisture: number;
  version: number;
}

@Entry
@Component
struct CloudControlPage {
  @State loading: boolean = false;
  @State errorMessage: string = '';
  @State device: DeviceView | undefined = undefined;

  private async reportAndRefresh(): Promise<void> {
    if (this.loading) {
      return;
    }
    this.loading = true;
    this.errorMessage = '';
    try {
      // 真实工程中：
      // 1. 生成 commandId；
      // 2. 调用云函数；
      // 3. 校验统一响应；
      // 4. 重新查询 Cloud DB 或应用返回数据刷新 @State。
    } catch (error: unknown) {
      this.errorMessage = error instanceof Error ? error.message : '云函数调用失败';
    } finally {
      this.loading = false;
    }
  }

  build() {
    Column({ space: 12 }) {
      Text('温室设备控制').fontSize(22).fontWeight(FontWeight.Bold)
      if (this.loading) {
        Text('云端处理中……')
      } else if (this.errorMessage.length > 0) {
        Text(this.errorMessage)
        Button('重试').onClick(() => { void this.reportAndRefresh() })
      } else if (this.device === undefined) {
        Text('暂无设备状态')
      } else {
        Text(`温度：${this.device.temperature} ℃`)
        Text(`土壤湿度：${this.device.soilMoisture}%`)
        Text(this.device.irrigationOn ? '灌溉：运行中' : '灌溉：已停止')
        Row({ space: 10 }) {
          Button('启动灌溉').onClick(() => { void this.reportAndRefresh() })
          Button('停止灌溉').onClick(() => { void this.reportAndRefresh() })
        }
      }
    }
    .padding(16)
    .width('100%')
  }
}
