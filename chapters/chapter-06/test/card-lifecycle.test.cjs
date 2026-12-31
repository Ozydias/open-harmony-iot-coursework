const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildReleaseChecklist,
  validateCardConfig,
  validateFeatureAbilityConfig
} = require("../dist/config.js");
const { createCardState, getActionTarget } = require("../dist/card.js");
const {
  demoAbilityConfig,
  demoCardConfig,
  demoSnapshot
} = require("../dist/model.js");
const {
  MemoryCardCache,
  MockGreenhouseDataService,
  parseSnapshot,
  refreshCard
} = require("../dist/refresh.js");

test("Feature Ability 与卡片配置通过校验", () => {
  assert.deepEqual(validateFeatureAbilityConfig(demoAbilityConfig), []);
  assert.deepEqual(validateCardConfig(demoCardConfig, demoAbilityConfig), []);
  assert.match(buildReleaseChecklist(demoAbilityConfig, demoCardConfig)[0], /通过/);
});

test("能力名称、卡片尺寸和刷新周期错误会被拦截", () => {
  const abilityErrors = validateFeatureAbilityConfig({
    ...demoAbilityConfig,
    name: "greenhouse form"
  });
  const cardErrors = validateCardConfig(
    {
      ...demoCardConfig,
      dimensions: [],
      updateDurationMinutes: 10,
      abilityName: "WrongAbility"
    },
    demoAbilityConfig
  );
  assert.equal(abilityErrors.length, 1);
  assert.equal(cardErrors.length, 3);
});

test("远程快照转换为可显示的卡片状态", () => {
  const card = createCardState(demoSnapshot, false);
  assert.equal(card.title, "东区一号大棚");
  assert.equal(card.stale, false);
  assert.match(card.temperatureText, /26\.4/);
});

test("卡片事件只传递必要的跳转或刷新参数", () => {
  assert.deepEqual(getActionTarget("refresh", demoSnapshot), {
    action: "refresh",
    greenhouseId: "GH-E-01"
  });
  assert.equal(getActionTarget("openDetail", demoSnapshot).equipmentId, "GH-E-01");
});

test("远程成功刷新写入缓存", async () => {
  const cache = new MemoryCardCache();
  const result = await refreshCard(
    "GH-E-01",
    new MockGreenhouseDataService(demoSnapshot),
    cache
  );
  assert.equal(result.source, "remote");
  assert.equal(result.state.stale, false);
  assert.equal(cache.read("GH-E-01").id, "GH-E-01");
});

test("远程失败后使用最近一次成功缓存并标记过期", async () => {
  const cache = new MemoryCardCache();
  cache.write(demoSnapshot);
  const result = await refreshCard(
    "GH-E-01",
    new MockGreenhouseDataService(demoSnapshot, true),
    cache
  );
  assert.equal(result.source, "cache");
  assert.equal(result.state.stale, true);
  assert.match(result.state.statusText, /缓存/);
});

test("无缓存且远程失败应将错误暴露给调用方", async () => {
  const cache = new MemoryCardCache();
  await assert.rejects(
    refreshCard(
      "GH-E-01",
      new MockGreenhouseDataService(demoSnapshot, true),
      cache
    ),
    /远程数据暂不可用/
  );
});

test("非法卡片数据不能进入显示层", () => {
  assert.throws(() => parseSnapshot({ id: "GH-E-01", humidity: 101 }));
  assert.throws(() => parseSnapshot({ ...demoSnapshot, humidity: NaN }));
  assert.throws(() => parseSnapshot({ ...demoSnapshot, lightLux: Infinity }));
});

test("不同温室的缓存互相隔离，失败时只回退各自数据", async () => {
  const cache = new MemoryCardCache();
  const east = demoSnapshot;
  const west = { ...demoSnapshot, id: "GH-W-02", name: "西区二号大棚", temperature: 19 };
  const service = { load: async id => id === east.id ? east : west };
  await refreshCard(east.id, service, cache);
  await refreshCard(west.id, service, cache);
  const failing = { load: async () => { throw new Error("离线"); } };
  const eastFallback = await refreshCard(east.id, failing, cache);
  const westFallback = await refreshCard(west.id, failing, cache);
  assert.equal(eastFallback.state.title, east.name);
  assert.equal(westFallback.state.title, west.name);
  assert.equal(eastFallback.source, "cache");
  assert.equal(westFallback.source, "cache");
  await assert.rejects(refreshCard("GH-N-03", failing, cache), /离线/);
});

test("响应 ID 不匹配时不写入其他温室的缓存", async () => {
  const cache = new MemoryCardCache();
  const wrong = { ...demoSnapshot, id: "GH-W-02" };
  await assert.rejects(refreshCard(demoSnapshot.id, { load: async () => wrong }, cache), /ID 与请求不一致/);
  assert.equal(cache.read(demoSnapshot.id), undefined);
  assert.equal(cache.read(wrong.id), undefined);
});
