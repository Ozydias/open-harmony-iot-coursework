const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isSafeImageUri,
  loadPage,
  saveDraft,
  setEquipmentStatus,
  toEquipment,
  validateDraft
} = require("../dist/interaction.js");
const {
  EquipmentRepository,
  MemoryPreferences
} = require("../dist/local-store.js");

const validDraft = {
  id: "GH-E-01",
  name: "东区一号大棚",
  location: "东区 1 号田",
  imageUri: "$r('app.media.greenhouse')",
  status: "online",
  batteryText: "86"
};

test("草稿校验接受合法设备数据", () => {
  assert.deepEqual(validateDraft(validDraft), []);
  assert.equal(toEquipment(validDraft, "2026-09-20T14:00:00+08:00").battery, 86);
});

test("草稿校验拦截空名称、非法图片和非法电量", () => {
  const errors = validateDraft({
    ...validDraft,
    name: " ",
    imageUri: "http://unsafe.example/image.png",
    batteryText: "101"
  });
  assert.equal(errors.length, 3);
});

test("图片地址只接受本地资源标识或HTTPS", () => {
  assert.equal(isSafeImageUri("$r('app.media.greenhouse')"), true);
  assert.equal(isSafeImageUri("https://example.com/photo.png"), true);
  assert.equal(isSafeImageUri("http://example.com/photo.png"), false);
});

test("保存后可通过关键词查询", () => {
  const repository = new EquipmentRepository();
  saveDraft(repository, validDraft, "2026-09-20T14:00:00+08:00");
  assert.equal(repository.queryByKeyword("东区").length, 1);
  assert.equal(repository.queryByKeyword("西区").length, 0);
});

test("Preferences 保存并恢复上次搜索词", () => {
  const repository = new EquipmentRepository();
  const preferences = new MemoryPreferences();
  saveDraft(repository, validDraft, "2026-09-20T14:00:00+08:00");
  loadPage(repository, preferences, "东区");
  const restored = loadPage(repository, preferences);
  assert.equal(restored.keyword, "东区");
  assert.equal(restored.items.length, 1);
});

test("状态更新只改变目标设备", () => {
  const repository = new EquipmentRepository();
  saveDraft(repository, validDraft, "2026-09-20T14:00:00+08:00");
  const result = setEquipmentStatus(
    repository,
    "GH-E-01",
    "maintenance",
    "2026-09-20T14:05:00+08:00"
  );
  assert.equal(result.status, "maintenance");
  assert.equal(repository.findById("GH-E-01").status, "maintenance");
});

test("事务中的异常会回滚已执行的删除", () => {
  const repository = new EquipmentRepository();
  saveDraft(repository, validDraft, "2026-09-20T14:00:00+08:00");
  assert.throws(() => {
    repository.runInTransaction((transaction) => {
      transaction.remove("GH-E-01");
      throw new Error("模拟失败");
    });
  });
  assert.equal(repository.findById("GH-E-01").name, "东区一号大棚");
});
