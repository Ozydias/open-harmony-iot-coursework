# 端云一体化开发二实验代码

本项目使用本地 TypeScript/Node.js 模拟云函数、Cloud DB 和设备回报，不访问真实 AGC 或物理设备。

## 已完成内容

- 基础：趋势模拟读数、来源标识、数据校验上报、控制闭环、幂等及异常处理。
- A：停止指令与模拟时钟驱动的到期自动停止，区分接受和完成。
- B：viewer、operator、admin 三种角色；云函数校验控制、上报和配置权限。
- C：控制、拒绝、重放、配置和设备反馈的审计记录；字段白名单不保存令牌。
- D：高温、低土壤湿度告警及按设备、采集时间和类型去重。
- E：网络超时和网络中断有限重试，指数退避，业务错误不重试。
- F：commandAccepted、deviceExecuting、deviceSucceeded、deviceFailed；云端期望与设备回报状态分开。

## 运行

```bash
npm ci
npm run build
npm start
npm test
node test/scenario-verification.cjs
node test/extensions-demo.cjs
```

自动化测试共 28 项。前一份测试文件覆盖基础与 D，后一份覆盖其余扩展及交叉场景。

## 主要文件

- `src/cloud-functions.ts`：上报、告警及控制入口导出。
- `src/control-service.ts`：认证上下文检查、角色、控制、反馈、自动停止模拟。
- `src/database.ts`：模拟设备、指令、任务、告警和审计存储，可注入测试时钟。
- `src/edge-client.ts`：端侧响应映射及有限重试。
- `test/extensions-demo.cjs`：A～F 全部扩展演示。
- `arkts-reference/CloudControlPage.ets`：ArkUI 迁移参考，未纳入 Node.js 编译，接入真实云服务需补充适配。

`AuthContext` 和设备身份在本地由测试程序提供，真实部署必须由可信认证服务与设备网关生成，不能信任请求体中的角色。`simulateAutoStops` 是本地巡检和设备反馈模拟；真实定时触发、设备通信及物理安全停止需单独实现。进程内 Map 不具备跨实例持久性，真实并发去重需数据库事务或唯一约束。

报告截图由 `test/capture-evidence.cjs` 将实际命令输出放入浏览器日志页后截取。该辅助脚本需要 Playwright 与 Chrome，运行核心实验和测试不需要它。
