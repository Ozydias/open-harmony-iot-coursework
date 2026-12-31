# 端云一体化开发（一）实验代码

本项目对应第七课，围绕智慧农业设备完成端云一体化的最小闭环：

- 项目、应用包名和开发环境配置检查；
- Cloud DB 设备对象模型；
- 端侧查询、条件过滤、排序和数量限制；
- 云端记录到卡片 UI 模型的转换；
- loading、success、empty、error 状态；
- 云端变化事件触发端侧卡片更新；
- `CloudEquipmentCard.ets` ArkTS/ArkUI 参考页面。

## 运行

```bash
npm install
npm run build
npm start
npm test
```

代码使用 `MockCloudDbClient` 模拟 Cloud DB，不访问真实 AGC 或网络；
真实端云联调时，请根据当前 DevEco Studio、HarmonyOS SDK 和课程 AGC 环境替换
SDK 初始化、认证、查询和订阅代码。
