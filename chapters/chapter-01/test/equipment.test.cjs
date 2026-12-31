const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createErrorState,
  createLoadingState,
  createResultState,
  equipmentData,
  exportEquipmentsToCsv,
  filterByCategory,
  filterByMinimumBattery,
  filterEquipments,
  paginate,
  parseUnknownEquipment,
  queryEquipments,
  renderEquipmentRowAsHtml,
  updateEquipmentStatus
} = require("../dist/equipment.js");

test("按关键词和状态筛选设备", () => {
  const result = filterEquipments(equipmentData, {
    keyword: "东区",
    status: "online"
  });
  assert.equal(result.length, 2);
  assert.ok(result.every((item) => item.status === "online"));
});

test("排序不会修改原数组", () => {
  const before = equipmentData.map((item) => item.id);
  const result = queryEquipments(equipmentData, {
    keyword: "",
    status: "all",
    sortField: "battery",
    sortOrder: "asc",
    page: 1,
    pageSize: 10
  });
  assert.deepEqual(result.records.map((item) => item.id), [1004, 1003, 1002, 1001]);
  assert.deepEqual(equipmentData.map((item) => item.id), before);
});

test("分页会修正非法页码", () => {
  const result = paginate(["a", "b", "c"], 99, 2);
  assert.equal(result.page, 2);
  assert.deepEqual(result.records, ["c"]);
});

test("状态更新返回新数组", () => {
  const result = updateEquipmentStatus(equipmentData, 1001, "offline");
  assert.notEqual(result, equipmentData);
  assert.equal(result.find((item) => item.id === 1001).status, "offline");
  assert.equal(equipmentData.find((item) => item.id === 1001).status, "online");
});

test("unknown 数据先校验再使用", () => {
  assert.equal(parseUnknownEquipment(equipmentData[0]).id, 1001);
  assert.throws(() => parseUnknownEquipment({ id: "1001" }));
});

test("最低电量筛选会修正边界且不修改原数组", () => {
  const result = filterByMinimumBattery(equipmentData, 50);
  assert.deepEqual(result.map((item) => item.id), [1001, 1002]);
  assert.equal(filterByMinimumBattery(equipmentData, -10).length, 4);
  assert.equal(filterByMinimumBattery(equipmentData, 120).length, 0);
  assert.equal(equipmentData.length, 4);
});

test("按设备类别筛选", () => {
  assert.deepEqual(
    filterByCategory(equipmentData, "sensor").map((item) => item.id),
    [1002]
  );
  assert.equal(filterByCategory(equipmentData, "all").length, 4);
});

test("组合查询支持类别和最低电量", () => {
  const result = queryEquipments(equipmentData, {
    keyword: "",
    status: "all",
    category: "irrigation",
    minimumBattery: 50,
    sortField: "name",
    sortOrder: "asc",
    page: 1,
    pageSize: 10
  });
  assert.deepEqual(result.records.map((item) => item.id), [1001]);
});

test("ViewState 表达加载、成功、空和错误状态", () => {
  assert.deepEqual(createLoadingState(), { status: "loading" });
  assert.equal(createResultState(equipmentData).status, "success");
  assert.deepEqual(createResultState([]), { status: "empty" });
  assert.deepEqual(createErrorState("加载失败"), {
    status: "error",
    message: "加载失败"
  });
});

test("CSV 导出会转义逗号、双引号和换行", () => {
  const csv = exportEquipmentsToCsv([
    {
      ...equipmentData[0],
      name: '灌溉泵,"一号"',
      description: "第一行\n第二行"
    }
  ]);
  assert.match(csv, /"灌溉泵,""一号"""/);
  assert.match(csv, /"第一行\n第二行"/);
});

test("HTML 输出会转义不可信内容", () => {
  const html = renderEquipmentRowAsHtml({
    ...equipmentData[0],
    name: '<script>alert("x")</script>'
  });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&quot;x&quot;/);
});

test("unknown 校验拒绝非法电量和空白文本", () => {
  assert.throws(() =>
    parseUnknownEquipment({ ...equipmentData[0], battery: 101 })
  );
  assert.throws(() =>
    parseUnknownEquipment({ ...equipmentData[0], battery: Number.NaN })
  );
  assert.throws(() =>
    parseUnknownEquipment({ ...equipmentData[0], name: "   " })
  );
  assert.throws(() =>
    parseUnknownEquipment({ ...equipmentData[0], location: "" })
  );
});
