import { type PageName, type PageResult, type RouteEntry } from "./model";

export class AppRouter {
  private stack: RouteEntry[] = [
    { page: "EquipmentList", params: {} }
  ];

  current(): RouteEntry {
    const entry = this.stack[this.stack.length - 1];
    if (entry === undefined) {
      throw new Error("页面栈不能为空");
    }
    return entry;
  }

  history(): readonly RouteEntry[] {
    return [...this.stack];
  }

  push(page: PageName, params: Readonly<Record<string, unknown>> = {}): void {
    if (page === "EquipmentDetail") {
      const id = params.equipmentId;
      if (!isValidEquipmentId(id)) {
        throw new Error("设备详情页必须携带合法 equipmentId");
      }
      if (Object.keys(params).some((key) => key !== "equipmentId")) {
        throw new Error("详情页只接受 equipmentId 参数");
      }
      if (this.current().page === page && this.current().params.equipmentId === id) return;
    }
    this.stack.push({ page, params: { ...params } });
  }

  back(): { readonly route: RouteEntry; readonly result?: PageResult } {
    if (this.stack.length === 1) {
      return { route: this.current() };
    }
    this.stack.pop();
    return { route: this.current() };
  }

  backWithResult(result: PageResult): {
    readonly route: RouteEntry;
    readonly result: PageResult;
  } {
    const next = this.back();
    return { route: next.route, result };
  }
}

export function isValidEquipmentId(value: unknown): value is string {
  return typeof value === "string" && /^GH-[A-Z]-\d{2}$/.test(value);
}
