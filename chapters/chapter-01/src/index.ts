import {
  defaultQuery,
  equipmentData,
  queryEquipments,
  renderEquipmentRow,
  updateEquipmentStatus
} from "./equipment";

const result = queryEquipments(equipmentData, {
  ...defaultQuery,
  keyword: "东区",
  status: "online",
  pageSize: 5
});

console.log("=== 农业设备列表（筛选结果）===");
console.log(`共 ${result.total} 台，第 ${result.page}/${result.totalPages} 页`);
for (const item of result.records) {
  console.log(renderEquipmentRow(item));
}

const nextData = updateEquipmentStatus(equipmentData, 1002, "maintenance");
console.log("\n=== 状态更新示例 ===");
console.log(
  nextData.find((item) => item.id === 1002)
);
