import { type CardConfig, type FeatureAbilityConfig } from "./model";

export function validateFeatureAbilityConfig(
  config: FeatureAbilityConfig
): string[] {
  const errors: string[] = [];
  if (!/^[A-Z][A-Za-z0-9]+$/.test(config.name)) {
    errors.push("Feature Ability 名称应使用 PascalCase");
  }
  if (config.type !== "form") {
    errors.push("卡片扩展能力 type 必须为 form");
  }
  if (!config.srcEntry.startsWith("./ets/") || !config.srcEntry.endsWith(".ets")) {
    errors.push("srcEntry 必须指向 ./ets/ 下的 .ets 入口");
  }
  if (config.deviceTypes.length === 0) {
    errors.push("至少声明一种支持设备类型");
  }
  return errors;
}

export function validateCardConfig(
  config: CardConfig,
  ability: FeatureAbilityConfig
): string[] {
  const errors: string[] = [];
  if (!/^[a-z][a-z0-9_]+$/.test(config.name)) {
    errors.push("卡片名称应使用小写字母、数字和下划线");
  }
  if (config.description.trim().length === 0) {
    errors.push("卡片描述不能为空");
  }
  if (config.dimensions.length === 0) {
    errors.push("至少配置一种卡片尺寸");
  }
  if (
    !Number.isInteger(config.updateDurationMinutes) ||
    config.updateDurationMinutes < 15
  ) {
    errors.push("刷新周期应为不少于 15 分钟的整数");
  }
  if (config.abilityName !== ability.name) {
    errors.push("卡片能力名称必须与 extensionAbilities 声明一致");
  }
  return errors;
}

export function buildReleaseChecklist(
  ability: FeatureAbilityConfig,
  card: CardConfig
): string[] {
  const errors = [
    ...validateFeatureAbilityConfig(ability),
    ...validateCardConfig(card, ability)
  ];
  return errors.length === 0
    ? [
        "工程配置校验通过",
        "请在 DevEco Studio 中完成构建、签名和安装验证",
        "请在目标设备添加卡片，并验证首次加载、刷新、点击和异常降级"
      ]
    : errors;
}
