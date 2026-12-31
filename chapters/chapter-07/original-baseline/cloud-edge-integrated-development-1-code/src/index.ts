import { buildInitializationChecklist } from "./config";
import { MockCloudDbClient } from "./cloud-db";
import {
  cloudRecords,
  projectConfig,
  type CardViewState
} from "./model";
import { renderCard } from "./mapper";
import {
  applyCloudEvent,
  failLoading,
  loadEquipmentCard,
  startLoading
} from "./service";

async function main(): Promise<void> {
  console.log("=== 1. 端云项目初始化检查 ===");
  console.log(buildInitializationChecklist(projectConfig).join("\n"));

  const client = new MockCloudDbClient(cloudRecords);
  let state: CardViewState = {
    loadState: "idle" as const,
    items: [],
    errorMessage: ""
  };
  state = startLoading(state);
  console.log("\n=== 2. Cloud DB 查询中的卡片状态 ===");
  console.log(renderCard(state));

  state = await loadEquipmentCard(
    client,
    "GH-E-01",
    "2026-09-20 18:01:00"
  );
  console.log("\n=== 3. 查询成功并绑定卡片 ===");
  console.log(renderCard(state));

  state = applyCloudEvent(state, {
    type: "equipmentChanged",
    record: {
      ...cloudRecords[0]!,
      status: "maintenance",
      updatedAt: "2026-09-20T18:02:00+08:00"
    }
  });
  console.log("\n=== 4. 云端变化事件触发端侧更新 ===");
  console.log(renderCard(state));

  const empty = await loadEquipmentCard(
    client,
    "GH-NONE",
    "2026-09-20 18:03:00"
  );
  console.log("\n=== 5. 空结果状态 ===");
  console.log(renderCard(empty));

  console.log("\n=== 6. 查询错误状态 ===");
  console.log(renderCard(failLoading(state, new Error("权限不足"))));
}

void main();
