const { demoAbilityConfig: a, demoCardConfig: c } = require('../dist/model.js');
const { validateFeatureAbilityConfig: va, validateCardConfig: vc } = require('../dist/config.js');
const cases = [
  ['能力名称含空格', () => va({ ...a, name: 'greenhouse form' })],
  ['入口路径不合法', () => va({ ...a, srcEntry: 'bad/GreenhouseFormExtension.ets' })],
  ['卡片尺寸为空', () => vc({ ...c, dimensions: [] }, a)],
  ['刷新周期为 10 分钟', () => vc({ ...c, updateDurationMinutes: 10 }, a)],
  ['能力名称不一致', () => vc({ ...c, abilityName: 'WrongAbility' }, a)]
];
for (const [name, run] of cases) {
  const errors = run();
  if (errors.length !== 1) throw new Error(`${name}: expected one error`);
  console.log(`${name}: ${errors[0]}`);
}

