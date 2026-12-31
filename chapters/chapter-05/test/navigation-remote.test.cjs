const test = require("node:test");
const assert = require("node:assert/strict");
const { initialListPageState, remotePayload } = require("../dist/model.js");
const { AppRouter, isValidEquipmentId } = require("../dist/router.js");
const {
  fetchEquipments,
  MockTransport,
  parseEquipmentResponse,
  parseRealtimeMessage
} = require("../dist/remote.js");
const {
  applyRealtimeMessage,
  refreshFailed,
  refreshSucceeded,
  setPageVisible,
  shouldPoll,
  startRefresh
} = require("../dist/state.js");

test("路由只允许携带合法设备ID进入详情页", () => {
  const router = new AppRouter();
  router.push("EquipmentDetail", { equipmentId: "GH-E-01" });
  assert.equal(router.current().page, "EquipmentDetail");
  assert.throws(() => router.push("EquipmentDetail", { equipmentId: "bad" }));
  assert.equal(isValidEquipmentId("GH-E-01"), true);
});

test("详情页可携带结果返回列表页", () => {
  const router = new AppRouter();
  router.push("EquipmentDetail", { equipmentId: "GH-E-01" });
  const result = router.backWithResult({ updated: true, equipmentId: "GH-E-01" });
  assert.equal(result.route.page, "EquipmentList");
  assert.equal(result.result.updated, true);
});

test("远程响应必须先校验再转换为设备数组", async () => {
  const items = await fetchEquipments(new MockTransport(remotePayload));
  assert.equal(items.length, 2);
  assert.equal(items[0].id, "GH-E-01");
  assert.throws(() => parseEquipmentResponse({ code: 0, data: [{}] }));
});

test("刷新成功返回新状态，刷新失败保留可读错误", () => {
  const loading = startRefresh(initialListPageState);
  const success = refreshSucceeded(loading, remotePayload.data, "2026-09-20 16:01:00");
  assert.equal(success.loadState, "success");
  assert.notEqual(success, initialListPageState);
  const failed = refreshFailed(loading, new Error("请求超时"));
  assert.equal(failed.loadState, "error");
  assert.equal(failed.errorMessage, "请求超时");
});

test("实时消息按sequence去重并更新设备", () => {
  const ready = refreshSucceeded(initialListPageState, remotePayload.data, "now");
  const message = parseRealtimeMessage({
    type: "equipmentChanged",
    sequence: 2,
    equipment: { ...remotePayload.data[0], status: "maintenance" }
  });
  const updated = applyRealtimeMessage(ready, message);
  assert.equal(updated.items[0].status, "maintenance");
  const stale = applyRealtimeMessage(updated, { ...message, sequence: 1 });
  assert.equal(stale, updated);
});

test("页面隐藏或加载中时不应继续轮询", () => {
  const hidden = setPageVisible(initialListPageState, false);
  assert.equal(shouldPoll(hidden), false);
  assert.equal(shouldPoll(startRefresh(initialListPageState)), false);
});

test("实时消息格式错误会被拦截", () => {
  assert.throws(() => parseRealtimeMessage({ type: "equipmentChanged", sequence: "1" }));
});
