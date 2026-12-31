// 仅供 DevEco Studio / ArkTS 工程参考，不参与 Node.js 编译。
// FormExtensionAbility、formProvider、Want 与卡片更新 API 以当前 SDK 类型提示为准。

import FormExtensionAbility from '@ohos.app.form.FormExtensionAbility';

export default class GreenhouseFormExtension extends FormExtensionAbility {
  onAddForm(want: Want) {
    // 真实工程中：
    // 1. 从 want.parameters 读取并校验温室 ID；
    // 2. 调用统一数据服务获取温湿度与设备状态；
    // 3. 返回或更新卡片所需的初始数据。
    return {
      name: '东区一号大棚',
      temperature: '26.4 ℃',
      humidity: '68 %',
      status: '运行正常'
    };
  }

  onFormEvent(formId: string, message: string): void {
    // 真实工程中先验证 message，再执行刷新或跳转；
    // 不在卡片中直接执行高风险设备控制。
  }

  onRemoveForm(formId: string): void {
    // 释放定时器、订阅或其他与该卡片实例相关的资源。
  }
}
