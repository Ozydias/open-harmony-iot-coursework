const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { applyAlertRules } = require("../dist/alert.js");
const { createCardState, getActionTarget } = require("../dist/card.js");
const { demoSnapshot } = require("../dist/model.js");
const { MemoryCardCache, ManualRefreshController } = require("../dist/refresh.js");

test("手动刷新限频：间隔内不发请求，到期可刷新，不同温室独立", async () => {
  let now = 1000, calls = 0;
  const controller = new ManualRefreshController(30000, () => now);
  const service = { load: async id => { calls++; return { ...demoSnapshot, id }; } };
  const cache = new MemoryCardCache();
  assert.equal((await controller.request("GH-E-01", service, cache)).accepted, true);
  const denied = await controller.request("GH-E-01", service, cache);
  assert.equal(denied.accepted, false);
  assert.match(denied.message, /频繁/);
  assert.equal(calls, 1);
  assert.equal((await controller.request("GH-W-02", service, cache)).accepted, true);
  now += 30000;
  assert.equal((await controller.request("GH-E-01", service, cache)).accepted, true);
  assert.equal(calls, 3);
});

test("同一温室正在刷新时，不产生并发重复请求", async () => {
  let resolve, calls = 0;
  const service = { load: () => { calls++; return new Promise(r => { resolve = r; }); } };
  const controller = new ManualRefreshController(0, () => 0);
  const cache = new MemoryCardCache();
  const first = controller.request(demoSnapshot.id, service, cache);
  const second = await controller.request(demoSnapshot.id, service, cache);
  assert.equal(second.accepted, false);
  assert.match(second.message, /正在刷新/);
  assert.equal(calls, 1);
  resolve(demoSnapshot);
  assert.equal((await first).accepted, true);
});

test("告警阈值、边界与离线状态均正确处理", () => {
  for (const values of [{temperature: 9}, {temperature: 36}, {humidity: 39}, {humidity: 81}]) {
    const snapshot = { ...demoSnapshot, ...values };
    assert.equal(applyAlertRules(snapshot).status, "alert");
    const card = createCardState(snapshot, false);
    assert.equal(card.statusKind, "alert");
    assert.match(card.actionHint, /详情/);
    assert.equal(getActionTarget("openDetail", snapshot).equipmentId, snapshot.id);
  }
  assert.equal(applyAlertRules({ ...demoSnapshot, temperature: 10, humidity: 40 }).status, "online");
  assert.equal(applyAlertRules({ ...demoSnapshot, temperature: 35, humidity: 80 }).status, "online");
  assert.equal(applyAlertRules({ ...demoSnapshot, status: "offline", temperature: 40 }).status, "offline");
});

test("构建问题复现：错误模块路径被拒绝，修复路径后成功编译", () => {
  const tsc = require.resolve("typescript/bin/tsc");
  const args = [tsc, "--noEmit", "--target", "es2020", "--module", "commonjs", "--skipLibCheck"];
  const bad = spawnSync(process.execPath, [...args, path.join("test", "fixtures", "bad-import.ts")], { encoding: "utf8" });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stdout + bad.stderr, /TS2307/);
  const fixed = spawnSync(process.execPath, [...args, path.join("test", "fixtures", "fixed-import.ts")], { encoding: "utf8" });
  assert.equal(fixed.status, 0, fixed.stdout + fixed.stderr);
});
