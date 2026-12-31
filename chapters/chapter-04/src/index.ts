import { loadPage, renderEquipmentCard, saveDraft, setEquipmentStatus } from "./interaction";
import { EquipmentRepository, MemoryPreferences } from "./local-store";
import { equipmentTableSchema } from "./model";

const repository = new EquipmentRepository();
const preferences = new MemoryPreferences();

console.log("=== 1. 关系型设备表结构（示意）===");
console.log(equipmentTableSchema);

const saved = saveDraft(
  repository,
  {
    id: "GH-E-01",
    name: "东区一号大棚",
    location: "东区 1 号田",
    imageUri: "$r('app.media.greenhouse')",
    status: "online",
    batteryText: "86"
  },
  "2026-09-20T14:00:00+08:00"
);
console.log("\n=== 2. 点击“保存”后的设备卡片 ===");
console.log(renderEquipmentCard(saved));

const searchResult = loadPage(repository, preferences, "东区");
console.log("\n=== 3. TextInput 搜索“东区”后的数据绑定 ===");
console.log(searchResult.items.map(renderEquipmentCard).join("\n"));
console.log(`Preferences 保存的关键词：${preferences.getString("last_keyword", "")}`);

const updated = setEquipmentStatus(
  repository,
  "GH-E-01",
  "maintenance",
  "2026-09-20T14:05:00+08:00"
);
console.log("\n=== 4. 点击“维护”后的列表刷新 ===");
console.log(renderEquipmentCard(updated));

console.log("\n=== 5. 事务失败后的回滚示例 ===");
try {
  repository.runInTransaction((transaction) => {
    transaction.remove("GH-E-01");
    throw new Error("模拟第二条写入失败");
  });
} catch (error) {
  const message = error instanceof Error ? error.message : "未知错误";
  console.log(`事务已回滚：${message}`);
}
console.log(`回滚后仍可查询：${repository.findById("GH-E-01")?.name ?? "不存在"}`);
