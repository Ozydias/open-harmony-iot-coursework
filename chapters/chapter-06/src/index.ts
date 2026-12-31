import { buildReleaseChecklist } from "./config";
import { createCardState, getActionTarget, renderCard } from "./card";
import {
  demoAbilityConfig,
  demoCardConfig,
  demoSnapshot
} from "./model";
import {
  MemoryCardCache,
  ManualRefreshController,
  MockGreenhouseDataService,
  refreshCard
} from "./refresh";

async function main(): Promise<void> {
  console.log("=== 1. Feature Ability 与卡片配置检查 ===");
  console.log(buildReleaseChecklist(demoAbilityConfig, demoCardConfig).join("\n"));

  const cache = new MemoryCardCache();
  const onlineService = new MockGreenhouseDataService(demoSnapshot);
  const online = await refreshCard("GH-E-01", onlineService, cache);
  console.log("\n=== 2. 首次远程加载的温室卡片 ===");
  console.log(renderCard(online.state));

  console.log("\n=== 3. 卡片点击动作参数 ===");
  console.log(getActionTarget("openDetail", demoSnapshot));
  console.log(getActionTarget("refresh", demoSnapshot));

  const unavailableService = new MockGreenhouseDataService(demoSnapshot, true);
  const fallback = await refreshCard("GH-E-01", unavailableService, cache);
  console.log("\n=== 4. 远程失败后的缓存降级 ===");
  console.log(`数据来源：${fallback.source}`);
  console.log(renderCard(fallback.state));

  console.log("\n=== 5. 多尺寸卡片 ===");
  console.log("2x2：\n" + renderCard(online.state, "2x2"));
  console.log("4x2：\n" + renderCard(online.state, "4x2"));

  console.log("\n=== 6. 手动刷新限频 ===");
  const controller = new ManualRefreshController(30_000);
  const first = await controller.request(demoSnapshot.id, onlineService, cache);
  const repeated = await controller.request(demoSnapshot.id, onlineService, cache);
  console.log(first.accepted ? "首次手动刷新成功" : first.message);
  console.log(repeated.accepted ? "再次刷新成功" : repeated.message);

  console.log("\n=== 7. 温室告警 ===");
  const alert = createCardState({ ...demoSnapshot, temperature: 36 }, false);
  console.log(renderCard(alert, "2x2"));
}

void main();
