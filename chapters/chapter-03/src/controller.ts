import { initialDashboardState, type DashboardState, type Equipment } from "./model";
import { reduceDashboard, type DashboardAction } from "./reducer";

export type EquipmentLoader = () => Promise<readonly Equipment[]>;

export class DashboardController {
  private current: DashboardState = initialDashboardState;
  private loads = 0;

  constructor(
    private readonly loader: EquipmentLoader,
    private readonly clock: () => string = () => new Date().toISOString()
  ) {}

  get state(): DashboardState { return this.current; }
  get requestCount(): number { return this.loads; }

  dispatch(action: DashboardAction): void {
    this.current = reduceDashboard(this.current, action);
  }

  // 先同步进入 loading，再调用服务；重复点击在服务调用前即被拦截。
  async refresh(): Promise<boolean> {
    if (this.current.loadState === "loading") return false;
    this.dispatch({ type: "startLoad" });
    this.loads += 1;
    try {
      const equipments = await this.loader();
      this.dispatch({ type: "loadSuccess", equipments, refreshedAt: this.clock() });
    } catch (error: unknown) {
      this.dispatch({
        type: "loadFailure",
        message: error instanceof Error ? error.message : "加载失败，请重试"
      });
    }
    return true;
  }
}
