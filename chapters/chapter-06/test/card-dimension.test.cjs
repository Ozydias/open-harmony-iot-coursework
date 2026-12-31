const test = require("node:test");
const assert = require("node:assert/strict");
const { createCardState, renderCard } = require("../dist/card.js");
const { demoSnapshot } = require("../dist/model.js");

test("2x2 卡片保留核心信息并省略光照", () => {
  const output = renderCard(createCardState(demoSnapshot, false), "2x2");
  assert.match(output, /东区一号大棚/);
  assert.match(output, /温度 26\.4 ℃ \| 湿度 68 %/);
  assert.match(output, /状态 运行正常/);
  assert.match(output, /2026-09-20 17:00/);
  assert.doesNotMatch(output, /光照|12800/);
  assert.doesNotMatch(output, /\+08:00/);
});

test("4x2 卡片展示光照和完整更新时间", () => {
  const output = renderCard(createCardState(demoSnapshot, false), "4x2");
  assert.match(output, /光照 12800 lx/);
  assert.match(output, /更新于 2026-09-20T17:00:00\+08:00/);
});

test("省略尺寸参数时保持原有 4x2 输出", () => {
  const state = createCardState(demoSnapshot, false);
  assert.equal(renderCard(state), renderCard(state, "4x2"));
});
