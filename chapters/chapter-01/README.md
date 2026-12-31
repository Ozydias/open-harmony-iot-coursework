# TS 语法基础实验代码：农业设备列表

本项目对应《计算机工程训练》第一章“TS 语法基础”的 2 学时实验部分。
代码使用标准 TypeScript 编写，不依赖 DevEco Studio 或 HarmonyOS SDK，便于在
Node.js 环境中先验证类型、数据建模和业务逻辑。后续迁移到 ArkTS/ArkUI 时，
可复用 `equipment.ts` 中的类型和纯函数，再把输出层替换为 UI 组件。

## 环境

- Node.js 18 或更高版本
- npm

## 运行

```bash
npm install
npm run build
npm start
npm test
```

`npm run build` 会在 `dist/` 生成 JavaScript；`npm start` 展示筛选与状态更新；
`npm test` 运行 12 个 Node.js 内置测试。

## 文件说明

- `src/equipment.ts`：类型别名、接口、联合类型、泛型分页、类型保护、
  筛选/排序/分页/状态更新、页面状态、CSV 导出和安全 HTML 输出等实现。
- `src/index.ts`：课堂演示入口。
- `test/equipment.test.cjs`：可重复执行的验收测试。
- `tsconfig.json`：启用 `strict`、`noUncheckedIndexedAccess` 和
  `exactOptionalPropertyTypes`，用于展示严格类型检查的价值。

## 实验提交建议

1. 完成 `Equipment` 类型和 4 条模拟数据。
2. 实现关键词 + 状态筛选，并说明函数参数为何使用 `Pick`。
3. 完成排序、分页和状态更新，确保不直接修改原数组。
4. 为非法 `unknown` 数据补充校验，并完成全部选做功能测试。
5. 在实验报告中记录一次编译错误、定位过程和修复理由。
