// 仅供 DevEco Studio / ArkTS 工程参考，不参与 Node.js 编译。
// router、HTTP 和 WebSocket 的导入/API 以当前 HarmonyOS SDK 类型提示为准。

import router from '@ohos.router';

type EquipmentStatus = 'online' | 'offline' | 'maintenance';

interface Equipment {
  id: string;
  name: string;
  status: EquipmentStatus;
  temperature: number;
  humidity: number;
  updatedAt: string;
}

@Entry
@Component
struct EquipmentListPage {
  @State loading: boolean = false;
  @State errorMessage: string = '';
  @State items: Equipment[] = [];

  onPageShow(): void {
    // 页面可见时：按需要刷新或启动轮询。
    void this.refresh();
  }

  onPageHide(): void {
    // 页面不可见时：停止轮询、关闭 WebSocket 或取消无效请求。
  }

  private async refresh(): Promise<void> {
    if (this.loading) {
      return;
    }
    this.loading = true;
    this.errorMessage = '';
    try {
      // 真实工程中：请求 HTTPS 接口，校验响应后更新 this.items。
    } catch (error: unknown) {
      this.errorMessage = error instanceof Error ? error.message : '加载失败';
    } finally {
      this.loading = false;
    }
  }

  build() {
    Column({ space: 12 }) {
      Text('农业设备列表').fontSize(22).fontWeight(FontWeight.Bold)
      if (this.loading) {
        Text('正在加载远程设备数据……')
      } else if (this.errorMessage.length > 0) {
        Text(this.errorMessage)
        Button('重试').onClick(() => { void this.refresh() })
      } else {
        ForEach(this.items, (item: Equipment) => {
          Row() {
            Text(item.name).layoutWeight(1)
            Button('详情').onClick(() => {
              router.pushUrl({
                url: 'pages/EquipmentDetail',
                params: { equipmentId: item.id }
              })
            })
          }.width('100%')
        }, (item: Equipment) => item.id)
      }
    }
    .padding(16)
    .width('100%')
  }
}

@Entry
@Component
struct EquipmentDetailPage {
  @State equipmentId: string = '';

  aboutToAppear(): void {
    const params = router.getParams() as Record<string, unknown>;
    const id = params.equipmentId;
    if (typeof id === 'string' && /^GH-[A-Z]-\d{2}$/.test(id)) {
      this.equipmentId = id;
    }
  }

  build() {
    Column({ space: 12 }) {
      Text(`设备详情：${this.equipmentId || '参数错误'}`)
      Button('返回列表').onClick(() => {
        router.back({ result: { updated: true, equipmentId: this.equipmentId } })
      })
    }.padding(16)
  }
}
