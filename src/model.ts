import { clearHistory, readState, type SpeedState } from "./history.ts";
import { TestRun } from "./test-run.ts";
import { formatMbps } from "./shared/format.ts";
import { t, type Lang } from "./shared/lang.ts";
import type { Direction } from "./measurement.ts";

type Toast = { title: string; type: "success" | "error" };
type HistoryMode = "closed" | "open" | "confirm";

export class Dashboard {
  readonly test = new TestRun();
  private direction: Direction = "down";
  private history: HistoryMode = "closed";
  private toast: Toast | null = null;

  private setHistory(mode: HistoryMode) {
    this.history = mode;
    $metrix.invalidate();
  }

  private notify(toast: Toast | null) {
    this.toast = toast;
    $metrix.invalidate();
  }

  private async copy(state: SpeedState, lang: Lang) {
    const lines = [
      "speedtest.bar",
      `down ${formatMbps(state.down)} Mbps`,
      `up ${formatMbps(state.up)} Mbps`,
      `ping ${state.ping ?? "—"} ms`,
      `jitter ${state.jitter ?? "—"} ms`,
      new Date(state.updatedAt).toISOString(),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
    } catch {
      this.notify({ type: "error", title: t(lang, "复制失败", "Copy failed") });
      return;
    }
    this.notify({ type: "success", title: t(lang, "结果已复制", "Result copied") });
  }

  private clear(lang: Lang) {
    if (this.history !== "confirm") return;
    if (!clearHistory()) {
      this.history = "open";
      this.notify({ type: "error", title: t(lang, "无法清空历史", "Could not clear history") });
      return;
    }
    this.history = "closed";
    this.test.reset();
    this.notify({ type: "success", title: t(lang, "历史已清空", "History cleared") });
  }

  view(lang: Lang) {
    const state = readState();
    const current = this.test.snapshot(state);
    return {
      ...current,
      lang,
      state,
      direction: this.direction,
      history: this.history,
      toast: this.toast,
      toggleTest: () => {
        if (current.running) return this.test.cancel();
        this.history = "closed";
        this.direction = "down";
        void this.test.start(lang);
      },
      copy: () => void this.copy(state, lang),
      selectDirection: (index: number) => {
        this.direction = index === 0 ? "down" : "up";
        $metrix.invalidate();
      },
      toggleHistory: () => this.setHistory(this.history === "closed" ? "open" : "closed"),
      requestClear: () => this.setHistory("confirm"),
      confirmClear: (index: number) => {
        if (index === 1) this.clear(lang);
        else if (this.history === "confirm") this.setHistory("open");
      },
      dismissToast: () => this.notify(null),
    };
  }
}

export type Model = ReturnType<Dashboard["view"]>;
