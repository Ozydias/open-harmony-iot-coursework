const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getStatusColor,
  getSummary,
  renderDashboard
} = require("../dist/binding.js");
const {
  demoEquipments,
  initialDashboardState
} = require("../dist/model.js");
const { reduceDashboard } = require("../dist/reducer.js");
const { getBatteryAlert, filterEquipments, getStatusText } = require("../dist/binding.js");
const { DashboardController } = require("../dist/controller.js");

test("摘要数据按状态正确汇总", () => {
  assert.deepEqual(getSummary(demoEquipments), {
    total: 3,
    online: 1,
    offline: 1,
    maintenance: 1
  });
});

test("状态颜色由字面量联合类型映射", () => {
  assert.equal(getStatusColor("online"), "#087443");
  assert.equal(getStatusColor("offline"), "#B42318");
});

test("加载成功生成新状态而不修改初始状态", () => {
  const next = reduceDashboard(initialDashboardState, {
    type: "loadSuccess",
    equipments: demoEquipments,
    refreshedAt: "2026-09-20 09:35:00"
  });
  assert.notEqual(next, initialDashboardState);
  assert.equal(next.loadState, "success");
  assert.equal(next.equipments.length, 3);
  assert.equal(initialDashboardState.equipments.length, 0);
});

test("切换详情模式后渲染设备列表", () => {
  const ready = reduceDashboard(initialDashboardState, {
    type: "loadSuccess",
    equipments: demoEquipments,
    refreshedAt: "2026-09-20 09:35:00"
  });
  const detail = reduceDashboard(ready, { type: "toggleMode" });
  assert.equal(detail.mode, "detail");
  assert.match(renderDashboard(detail), /东区一号大棚/);
});

test("加载失败显示可读错误信息", () => {
  const failed = reduceDashboard(initialDashboardState, {
    type: "loadFailure",
    message: "网络不可用"
  });
  assert.equal(failed.loadState, "error");
  assert.match(renderDashboard(failed), /网络不可用/);
});

test("重试动作清空错误并进入加载状态", () => {
  const failed = reduceDashboard(initialDashboardState, {
    type: "loadFailure",
    message: "网络不可用"
  });
  const retrying = reduceDashboard(failed, { type: "retry" });
  assert.equal(retrying.loadState, "loading");
  assert.equal(retrying.errorMessage, "");
});

const ready = () => reduceDashboard(initialDashboardState, {
  type: "loadSuccess", equipments: demoEquipments, refreshedAt: "2026-09-20 09:35:00"
});

test("电量阈值严格使用低于 5 与低于 20", () => {
  for (const battery of [0, 4]) assert.equal(getBatteryAlert(battery), "需立即处理");
  for (const battery of [5, 19]) assert.equal(getBatteryAlert(battery), "低电量");
  for (const battery of [20, 100]) assert.equal(getBatteryAlert(battery), "电量正常");
});

test("非法电量在写入成功状态之前被拒绝", () => {
  for (const battery of [-1, 101, NaN, Infinity, -Infinity]) {
    assert.throws(() => getBatteryAlert(battery), RangeError);
    assert.throws(() => reduceDashboard(initialDashboardState, {
      type: "loadSuccess", equipments: [{ ...demoEquipments[0], battery }], refreshedAt: "now"
    }), RangeError);
  }
  assert.equal(initialDashboardState.equipments.length, 0);
});

test("全部与三种状态筛选返回正确设备且不修改原数组", () => {
  const snapshot = structuredClone(demoEquipments);
  assert.equal(filterEquipments(demoEquipments, "all").length, 3);
  for (const status of ["online", "offline", "maintenance"]) {
    const filtered = filterEquipments(demoEquipments, status);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].status, status);
  }
  assert.deepEqual(demoEquipments, snapshot);
});

test("筛选只影响详情列表，摘要仍统计全部设备", () => {
  const detail = reduceDashboard(ready(), { type: "toggleMode" });
  const online = reduceDashboard(detail, { type: "setStatusFilter", filter: "online" });
  const output = renderDashboard(online);
  assert.match(output, /设备总数：3 \| 在线：1 \| 离线：1 \| 维护：1/);
  assert.match(output, /东区一号大棚/);
  assert.doesNotMatch(output, /东区二号大棚|西区一号大棚/);
  assert.equal(detail.statusFilter, "all");
});

test("筛选无结果与真实空数据有明确提示", () => {
  const onlyOnline = { ...ready(), mode: "detail", equipments: [demoEquipments[0]], statusFilter: "offline" };
  assert.match(renderDashboard(onlyOnline), /暂无匹配设备/);
  for (const mode of ["summary", "detail"]) {
    assert.match(renderDashboard({ ...onlyOnline, mode, equipments: [] }), /暂无设备/);
  }
});

test("加载期间重复 startLoad 或 retry 返回同一状态", () => {
  const loading = reduceDashboard(ready(), { type: "startLoad" });
  assert.equal(reduceDashboard(loading, { type: "startLoad" }), loading);
  assert.equal(reduceDashboard(loading, { type: "retry" }), loading);
});

test("loading 隐藏旧列表、旧摘要和刷新时间", () => {
  const loading = reduceDashboard({ ...ready(), mode: "detail" }, { type: "startLoad" });
  assert.match(renderDashboard(loading), /正在加载/);
  assert.doesNotMatch(renderDashboard(loading), /东区|西区|最近刷新|设备总数/);
});

test("失败保留缓存与最后成功时间，并标记过期而不改变旧状态", () => {
  const before = ready();
  const failed = reduceDashboard(before, { type: "loadFailure", message: "网络不可用" });
  assert.equal(failed.lastRefreshAt, before.lastRefreshAt);
  assert.equal(failed.equipments, before.equipments);
  assert.equal(before.loadState, "success");
  assert.equal(before.errorMessage, "");
  assert.match(renderDashboard(failed), /以下数据可能已过期/);
  assert.match(renderDashboard(failed), /2026-09-20 09:35:00/);
  assert.match(renderDashboard(failed), /重试/);
});

test("首次加载失败没有伪造成功时间或缓存", () => {
  const failed = reduceDashboard(initialDashboardState, { type: "loadFailure", message: "首次失败" });
  assert.equal(failed.lastRefreshAt, undefined);
  assert.doesNotMatch(renderDashboard(failed), /最近成功刷新|可能已过期|东区/);
});

test("详情可收起且状态动作不修改冻结的输入", () => {
  const before = Object.freeze(ready());
  const detail = reduceDashboard(before, { type: "toggleMode" });
  const summary = reduceDashboard(detail, { type: "toggleMode" });
  assert.equal(before.mode, "summary");
  assert.equal(detail.mode, "detail");
  assert.equal(summary.mode, "summary");
  assert.notEqual(summary, before);
  assert.doesNotMatch(renderDashboard(summary), /设备详情：/);
});

test("加载成功复制设备对象，隔离后续外部数组和对象修改", () => {
  const input = demoEquipments.map(item => ({ ...item }));
  const state = reduceDashboard(initialDashboardState, {
    type: "loadSuccess", equipments: input, refreshedAt: "now"
  });
  input[0].battery = 1;
  input.pop();
  assert.equal(state.equipments.length, 3);
  assert.equal(state.equipments[0].battery, 68);
});

test("空或重复 id 被拒绝，保证列表 key 稳定且唯一", () => {
  for (const items of [[{ ...demoEquipments[0], id: " " }], [demoEquipments[0], demoEquipments[0]]]) {
    assert.throws(() => reduceDashboard(initialDashboardState, {
      type: "loadSuccess", equipments: items, refreshedAt: "now"
    }), /id/);
  }
});

test("异步刷新连点三次仅调用一次服务，完成后允许再刷新", async () => {
  let resolveLoad;
  let calls = 0;
  const controller = new DashboardController(() => {
    calls += 1;
    return new Promise(resolve => { resolveLoad = resolve; });
  }, () => "fixed-time");
  const first = controller.refresh();
  assert.equal(controller.state.loadState, "loading");
  assert.equal(await controller.refresh(), false);
  assert.equal(await controller.refresh(), false);
  assert.equal(calls, 1);
  resolveLoad(demoEquipments);
  assert.equal(await first, true);
  assert.equal(controller.state.loadState, "success");
  const again = controller.refresh();
  assert.equal(calls, 2);
  resolveLoad(demoEquipments);
  await again;
  assert.equal(controller.requestCount, 2);
});

test("真实异步失败保留时间，重试成功后清空错误并更新时间", async () => {
  let fail = false;
  let time = "first-time";
  const controller = new DashboardController(async () => {
    if (fail) throw new Error("网络不可用");
    return demoEquipments;
  }, () => time);
  await controller.refresh();
  fail = true;
  await controller.refresh();
  assert.equal(controller.state.loadState, "error");
  assert.equal(controller.state.lastRefreshAt, "first-time");
  fail = false;
  time = "retry-time";
  await controller.refresh();
  assert.equal(controller.state.loadState, "success");
  assert.equal(controller.state.errorMessage, "");
  assert.equal(controller.state.lastRefreshAt, "retry-time");
});

test("服务返回非法电量时转为可见错误，不污染旧缓存", async () => {
  let invalid = false;
  const controller = new DashboardController(async () => invalid ?
    [{ ...demoEquipments[0], battery: 101 }] : demoEquipments, () => "valid-time");
  await controller.refresh();
  invalid = true;
  await controller.refresh();
  assert.equal(controller.state.loadState, "error");
  assert.equal(controller.state.equipments[0].battery, 68);
  assert.equal(controller.state.lastRefreshAt, "valid-time");
  assert.match(controller.state.errorMessage, /0–100/);
});

test("三种状态均具有中文文本与颜色映射", () => {
  assert.equal(getStatusText("online"), "在线");
  assert.equal(getStatusText("offline"), "离线");
  assert.equal(getStatusText("maintenance"), "维护中");
  assert.equal(getStatusColor("maintenance"), "#B54708");
});
