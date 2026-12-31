const { demoEquipments, initialDashboardState } = require('../dist/model.js');
const { reduceDashboard } = require('../dist/reducer.js');
const { renderDashboard, getBatteryAlert } = require('../dist/binding.js');
const { DashboardController } = require('../dist/controller.js');

const success = state => reduceDashboard(state, {
  type: 'loadSuccess', equipments: demoEquipments, refreshedAt: '2026-09-20 09:35:00'
});

async function main() {
  const scene = process.argv[2] ?? 'summary';
  let state = initialDashboardState;
  console.log(`实验三场景：${scene}（Node.js 实际运行，教学模拟数据）`);
  if (scene === 'battery') {
    for (const battery of [0, 4, 5, 19, 20, 100, -1, 101, NaN, Infinity]) {
      try { console.log(`${battery}%：${getBatteryAlert(battery)}`); }
      catch (error) { console.log(`${battery}%：拒绝，${error.message}`); }
    }
    return;
  }
  if (scene === 'debounce') {
    const controller = new DashboardController(() =>
      new Promise(resolve => setTimeout(() => resolve(demoEquipments), 30)),
    () => '2026-09-20 09:35:00');
    const first = controller.refresh();
    const second = await controller.refresh();
    const third = await controller.refresh();
    console.log(`加载期间：${controller.state.loadState}`);
    console.log(`首次接受=${await first}，第二次接受=${second}，第三次接受=${third}`);
    console.log(`实际服务调用数=${controller.requestCount}，最终状态=${controller.state.loadState}`);
    return;
  }
  if (scene === 'immutable') {
    const oldState = Object.freeze(initialDashboardState);
    const newState = success(oldState);
    console.log(`新旧状态引用相同：${oldState === newState}`);
    console.log(`旧状态：${oldState.loadState}，旧设备数：${oldState.equipments.length}`);
    console.log(`新状态：${newState.loadState}，新设备数：${newState.equipments.length}`);
    const detail = reduceDashboard(newState, { type: 'toggleMode' });
    console.log(`切换前模式：${newState.mode}，切换后模式：${detail.mode}`);
    console.log(`输入状态已冻结：${Object.isFrozen(oldState)}，更新成功且未修改输入`);
    return;
  }
  switch (scene) {
    case 'initial': break;
    case 'loading':
      state = reduceDashboard(success(state), { type: 'startLoad' }); break;
    case 'summary': state = success(state); break;
    case 'detail':
      state = reduceDashboard(success(state), { type: 'toggleMode' }); break;
    case 'filter':
      state = reduceDashboard(success(state), { type: 'toggleMode' });
      state = reduceDashboard(state, { type: 'setStatusFilter', filter: 'online' }); break;
    case 'error':
    case 'retry':
      state = reduceDashboard(success(state), { type: 'toggleMode' });
      state = reduceDashboard(state, { type: 'loadFailure', message: '网络暂不可用，请检查连接后重试' });
      if (scene === 'retry') state = reduceDashboard(state, { type: 'retry' });
      break;
    case 'empty':
      state = reduceDashboard(state, { type: 'toggleMode' });
      state = reduceDashboard(state, { type: 'loadSuccess', equipments: [], refreshedAt: '2026-09-20 09:36:00' });
      break;
    case 'collapse':
      state = reduceDashboard(success(state), { type: 'toggleMode' });
      state = reduceDashboard(state, { type: 'toggleMode' }); break;
    default: throw new Error('场景可选：initial/loading/summary/detail/filter/error/retry/empty/collapse/battery/debounce/immutable');
  }
  console.log(renderDashboard(state));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
