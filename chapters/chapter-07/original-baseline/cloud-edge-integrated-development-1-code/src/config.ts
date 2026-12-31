import { type CloudProjectConfig } from "./model";

export function validateCloudProjectConfig(
  config: CloudProjectConfig
): string[] {
  const errors: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(config.projectId)) {
    errors.push("projectId 应使用小写字母、数字和短横线");
  }
  if (config.appId.trim().length === 0) {
    errors.push("appId 不能为空");
  }
  if (!/^[a-z][a-z0-9]*(\.[a-z0-9]+)+$/.test(config.packageName)) {
    errors.push("packageName 不是合法的小写点分包名");
  }
  if (config.environment === "production" && config.projectId.endsWith("-dev")) {
    errors.push("生产环境不能关联开发项目");
  }
  return errors;
}

export function buildInitializationChecklist(
  config: CloudProjectConfig
): string[] {
  const errors = validateCloudProjectConfig(config);
  return errors.length === 0
    ? [
        "项目标识与应用包名校验通过",
        "认证服务：请在 AGC/课程环境中确认已启用",
        "Cloud DB：请确认对象类型、访问规则和索引已配置",
        "端侧 SDK：请使用最小查询完成连接验收"
      ]
    : errors;
}
