const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildInitializationChecklist,
  validateCloudProjectConfig
} = require("../dist/config.js");
const {
  MockCloudDbClient,
  assertCloudRecord
} = require("../dist/cloud-db.js");
const {
  cloudRecords,
  projectConfig
} = require("../dist/model.js");
const { renderCard, toCardState } = require("../dist/mapper.js");
const {
  applyCloudEvent,
  failLoading,
  loadEquipmentCard,
  startLoading
} = require("../dist/service.js");

test("端云项目配置通过初始化检查", () => {
  assert.deepEqual(validateCloudProjectConfig(projectConfig), []);
  assert.match(buildInitializationChecklist(projectConfig)[0], /通过/);
});

test("开发项目和包名配置错误会被拦截", () => {
  const errors = validateCloudProjectConfig({
    ...projectConfig,
    projectId: "Bad Project",
    packageName: "BadName"
  });
  assert.equal(errors.length, 2);
});

test("Cloud DB 查询按大棚过滤并按更新时间排序", async () => {
  const client = new MockCloudDbClient(cloudRecords);
  const records = await client.query("GH-E-01");
  assert.equal(records.length, 2);
  assert.equal(records[0].id, "GH-E-01-TEMP");
});

test("云端记录先校验再进入端侧模型", () => {
  assert.equal(assertCloudRecord(cloudRecords[0]).id, "GH-E-01-TEMP");
  assert.throws(() => assertCloudRecord({ id: "bad", humidity: 101 }));
});

test("查询结果可映射为成功卡片状态", async () => {
  const state = await loadEquipmentCard(
    new MockCloudDbClient(cloudRecords),
    "GH-E-01",
    "2026-09-20 18:01:00"
  );
  assert.equal(state.loadState, "success");
  assert.equal(state.items.length, 2);
  assert.match(renderCard(state), /东区一号大棚温度传感器/);
});

test("空查询返回空状态", async () => {
  const state = await loadEquipmentCard(
    new MockCloudDbClient(cloudRecords),
    "GH-NONE",
    "now"
  );
  assert.equal(state.loadState, "empty");
  assert.match(renderCard(state), /暂无设备/);
});

test("云端事件更新设备卡片数据", async () => {
  const state = await loadEquipmentCard(
    new MockCloudDbClient(cloudRecords),
    "GH-E-01",
    "now"
  );
  const next = applyCloudEvent(state, {
    type: "equipmentChanged",
    record: { ...cloudRecords[0], status: "maintenance" }
  });
  assert.equal(next.items.find((item) => item.id === "GH-E-01-TEMP").statusText, "维护中");
});

test("加载中重复触发不会改变已有状态对象", () => {
  const state = { loadState: "loading", items: [], errorMessage: "" };
  assert.deepEqual(startLoading(state), {
    loadState: "loading",
    items: [],
    errorMessage: ""
  });
});

test("错误状态保留可读错误信息", () => {
  const state = toCardState([], "now");
  const failed = failLoading(state, new Error("权限不足"));
  assert.equal(failed.loadState, "error");
  assert.equal(failed.errorMessage, "权限不足");
});

test("扩展 B 同时按大棚、状态和时间范围筛选，边界包含在内", async () => {
  const client = new MockCloudDbClient(cloudRecords);
  const result = await client.query("GH-E-01", {
    status: "maintenance", updatedFrom: "2026-09-20T09:58:00Z",
    updatedTo: "2026-09-20T18:00:00+08:00", limit: 5
  });
  assert.deepEqual(result.map(x => x.id), ["GH-E-01-SOIL"]);
  const none = await client.query("GH-E-01", { status: "offline", updatedFrom: "2026-09-20T00:00:00Z" });
  assert.equal(none.length, 0);
  await assert.rejects(client.query("GH-E-01", { updatedFrom: "2026-09-21T00:00:00Z", updatedTo: "2026-09-20T00:00:00Z" }), /起点/);
  await assert.rejects(client.query("GH-E-01", { updatedFrom: "invalid" }), /ISO 8601/);
});

test("时间排序按实际时刻进行且返回副本", async () => {
  const client = new MockCloudDbClient([
    { ...cloudRecords[0], id: "later", updatedAt: "2026-09-20T10:30:00Z" },
    { ...cloudRecords[0], id: "earlier", updatedAt: "2026-09-20T18:00:00+08:00" }
  ]);
  const result = await client.query("GH-E-01", { limit: 1 });
  assert.equal(result[0].id, "later");
  result[0].name = "修改副本";
  assert.notEqual((await client.query("GH-E-01"))[0].name, "修改副本");
  await assert.rejects(client.query("GH-E-01", { limit: 0 }), /正整数/);
  await assert.rejects(client.query("GH-E-01", { limit: -1 }), /正整数/);
});

test("事件更新不改变其他设备的显示状态", async () => {
  const state = await loadEquipmentCard(new MockCloudDbClient(cloudRecords), "GH-E-01", "now");
  const next = applyCloudEvent(state, { type: "equipmentChanged", record: { ...cloudRecords[0], status: "maintenance" } });
  assert.equal(next.items.find(x => x.id === "GH-E-01-TEMP").statusText, "维护中");
  assert.deepEqual(next.items.find(x => x.id === "GH-E-01-SOIL"), state.items.find(x => x.id === "GH-E-01-SOIL"));
});

test("查询服务拒绝非法外部数据", async () => {
  const client = { query: async () => [{ ...cloudRecords[0], humidity: NaN }] };
  await assert.rejects(loadEquipmentCard(client, "GH-E-01", "now"), /字段不合法/);
  assert.throws(() => assertCloudRecord({ ...cloudRecords[0], updatedAt: "not-a-date" }), /字段不合法/);
});
