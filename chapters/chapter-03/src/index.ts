import { getBatteryAlert, renderDashboard } from "./binding";
import { DashboardController } from "./controller";
import { demoEquipments, initialDashboardState } from "./model";
import { reduceDashboard } from "./reducer";

async function main(): Promise<void> {
  let state = initialDashboardState;
  const show = (title: string): void => {
    console.log(`\n=== ${title} ===\n${renderDashboard(state)}`);
  };
  show("1. 初始状态");
  state = reduceDashboard(state, { type: "startLoad" });
  show("2. 加载状态（不展示旧列表）");
  const loading = state;
  state = reduceDashboard(state, {
    type: "loadSuccess", equipments: demoEquipments,
    refreshedAt: "2026-09-20 09:35:00"
  });
  show("3. 数据绑定后的摘要卡片");
  console.log(`不可变证据：新旧状态不同=${state !== loading}，旧状态=${loading.loadState}，旧设备数=${loading.equipments.length}`);
  state = reduceDashboard(state, { type: "toggleMode" });
  show("4. 详情列表与低电量告警");
  state = reduceDashboard(state, { type: "setStatusFilter", filter: "online" });
  show("5. 在线筛选（全量摘要仍为 3/1/1/1）");
  state = reduceDashboard(state, { type: "setStatusFilter", filter: "all" });
  state = reduceDashboard(state, { type: "loadFailure", message: "网络暂不可用，请检查连接后重试" });
  show("6. 失败保留刷新时间，并显式标记缓存可能过期");
  state = reduceDashboard(state, { type: "retry" });
  show("7. 重试进入 loading 并清空错误");
  state = reduceDashboard(state, { type: "loadSuccess", equipments: [], refreshedAt: "2026-09-20 09:36:00" });
  show("8. 详情空数据");
  state = reduceDashboard(state, { type: "toggleMode" });
  show("9. 收起后回到摘要");
  console.log("\n=== 10. 电量边界与非法输入 ===");
  for (const battery of [0, 4, 5, 19, 20, 100, -1, 101, NaN, Infinity]) {
    try { console.log(`${battery}%：${getBatteryAlert(battery)}`); }
    catch (error: unknown) { console.log(`${battery}%：拒绝，${error instanceof Error ? error.message : String(error)}`); }
  }
  const controller = new DashboardController(
    () => new Promise(resolve => setTimeout(() => resolve(demoEquipments), 30)),
    () => "2026-09-20 09:37:00"
  );
  const first = controller.refresh();
  const second = await controller.refresh();
  const third = await controller.refresh();
  const firstAccepted = await first;
  console.log("\n=== 11. 连续三次刷新验证 ===");
  console.log(`首次已执行=${firstAccepted}，第二次已执行=${second}，第三次已执行=${third}`);
  console.log(`实际服务调用数=${controller.requestCount}，最终状态=${controller.state.loadState}`);
  console.log("\n教学时间均为固定模拟数据时间，并非真实农田采集时间。");
}

void main();
