import { remotePayload, initialListPageState } from "./model";
import { AppRouter } from "./router";
import {
  fetchEquipments,
  MockTransport,
  parseRealtimeMessage
} from "./remote";
import {
  applyRealtimeMessage,
  refreshFailed,
  refreshSucceeded,
  renderListState,
  setPageVisible,
  shouldPoll,
  startRefresh
} from "./state";

async function main(): Promise<void> {
  const router = new AppRouter();
  let state = initialListPageState;

  console.log("=== 1. 路由：从设备列表进入设备详情 ===");
  router.push("EquipmentDetail", { equipmentId: "GH-E-01" });
  console.log(router.history().map((entry) => entry.page).join(" → "));
  console.log(`当前详情页参数：${String(router.current().params.equipmentId)}`);

  console.log("\n=== 2. 页面显示后请求远程数据 ===");
  state = startRefresh(state);
  console.log(renderListState(state));
  try {
    const items = await fetchEquipments(new MockTransport(remotePayload));
    state = refreshSucceeded(state, items, "2026-09-20 16:01:00");
  } catch (error) {
    state = refreshFailed(state, error);
  }
  console.log(renderListState(state));

  console.log("\n=== 3. 实时消息更新单台设备 ===");
  const event = parseRealtimeMessage({
    type: "equipmentChanged",
    sequence: 1,
    equipment: {
      ...remotePayload.data[0],
      status: "maintenance",
      updatedAt: "2026-09-20T16:02:00+08:00"
    }
  });
  state = applyRealtimeMessage(state, event);
  console.log(renderListState(state));

  console.log("\n=== 4. 页面隐藏时停止轮询 ===");
  state = setPageVisible(state, false);
  console.log(`是否继续轮询：${shouldPoll(state) ? "是" : "否"}`);

  console.log("\n=== 5. 返回列表并携带更新结果 ===");
  const result = router.backWithResult({
    updated: true,
    equipmentId: "GH-E-01"
  });
  console.log(`返回页面：${result.route.page}，是否刷新：${result.result.updated}`);
}

void main();
