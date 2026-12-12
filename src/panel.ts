import { actionStyle, h, palette, panel, T, type VNode } from "./shared/kit.ts";
import { formatMbps, when } from "./shared/format.ts";
import { t, type Lang } from "./shared/lang.ts";
import type { Run } from "./history.ts";
import type { Model } from "./model.ts";
import { WINDOW_SECONDS, type Direction } from "./measurement.ts";
import { trace } from "./trace.ts";

function delta(value: number | null, previous: number | null | undefined): string {
  if (value == null || previous == null) return "";
  const change = Math.round((value - previous) * 10) / 10;
  return (change > 0 ? "+" : "") + change.toFixed(1);
}

function bigMetric(
  key: string,
  label: string,
  value: number | null,
  change: string,
  lang: Lang,
): VNode {
  const c = palette();
  return h(
    "Column",
    { key, tw: `flex-1 min-w-0 px-3 py-2.5 gap-1 bg-[${c.field}]` },
    T(label + " / Mbps", { letterSpacing: 0.6, tw: `text-[11px] text-[${c.muted}]` }),
    T(formatMbps(value), { tw: "text-[32px] font-medium leading-tight tabular-nums" }),
    change
      ? T(t(lang, "较上次 ", "PREV ") + change, { tw: `text-[11px] text-[${c.muted}]` })
      : null,
  );
}

function heading(model: Model): VNode {
  const { lang, state, running, stage } = model;
  const c = palette();
  const time = !running && state.updatedAt ? when(state.updatedAt, lang) : "";
  const phase = stage === "ping" ? "01 / 03" : stage === "down" ? "02 / 03" : "03 / 03";
  return h(
    "Column",
    { tw: `pb-3 border-b border-[${c.line}] gap-1` },
    h(
      "Row",
      { tw: "items-center justify-between" },
      T("CLOUDFLARE", { letterSpacing: 1.4, tw: `text-[10px] text-[${c.muted}]` }),
      T(time ? t(lang, "上次完成", "LAST RUN") : running ? phase : "", {
        letterSpacing: 0.9,
        tw: `text-[10px] text-[${c.muted}]`,
      }),
    ),
    h(
      "Row",
      { tw: "items-center gap-2" },
      T("SPEEDTEST", {
        letterSpacing: 1.4,
        tw: "font-sans text-[29px] font-semibold leading-none shrink-0",
      }),
      T(time || stageLabel(model), {
        tw: `flex-1 min-w-0 text-right ${time ? "text-[18px]" : "text-[12px]"} text-[${c.accent}]`,
      }),
    ),
  );
}

function historyRow(run: Run, lang: Lang): VNode {
  return h(
    "Row",
    {
      key: String(run.t),
      tw: `items-center gap-2 h-[29px] text-[12px] tabular-nums border-b border-[${palette().line}]`,
    },
    T(when(run.t, lang), { tw: "flex-1 text-textMuted" }),
    T(`↓ ${formatMbps(run.down)}`, { tw: "w-[76px] text-right" }),
    T(`↑ ${formatMbps(run.up)}`, { tw: "w-[76px] text-right" }),
    T(run.ping === null ? "—" : `${run.ping} ms`, { tw: "w-[56px] text-right text-textMuted" }),
  );
}

function stageLabel({ lang, stage, elapsed }: Model): string {
  switch (stage) {
    case "ping":
      return t(lang, "测量延迟…", "Measuring latency…");
    case "prepareUpload":
      return t(lang, "准备上行…", "Preparing upload…");
    case "down":
    case "up": {
      const label = stage === "down" ? t(lang, "下行", "Download") : t(lang, "上行", "Upload");
      return label + " · " + elapsed + t(lang, `/${WINDOW_SECONDS} 秒`, `/${WINDOW_SECONDS}s`);
    }
    case "cancelled":
      return t(lang, "已取消", "CANCELLED");
    case "failed":
      return t(lang, "测速失败", "FAILED");
    case "idle":
      return t(lang, "就绪", "READY");
  }
}

function metrics({ lang, shown, running, state }: Model) {
  const previous = state.history.at(-2);
  const metric = (key: Direction, label: string) =>
    bigMetric(
      "metric-" + key,
      label,
      shown[key],
      running ? "" : delta(shown[key], previous?.[key]),
      lang,
    );
  const c = palette();
  const latency = (label: string, value: number | null) =>
    h(
      "Row",
      { tw: `flex-1 items-center justify-between bg-[${c.field}] px-3 h-10` },
      T(label, { letterSpacing: 0.6, tw: `text-[11px] text-[${c.muted}]` }),
      T(value === null ? "—" : value + " ms", { tw: "text-[14px] font-medium tabular-nums" }),
    );
  return h(
    "Column",
    { tw: `mt-4 border border-[${c.line}] bg-[${c.line}] gap-px` },
    h(
      "Row",
      { tw: "gap-px" },
      metric("down", t(lang, "下行", "DOWNLOAD")),
      metric("up", t(lang, "上行", "UPLOAD")),
    ),
    h(
      "Row",
      { tw: "gap-px" },
      latency(t(lang, "延迟", "LATENCY"), shown.ping),
      latency(t(lang, "抖动", "JITTER"), shown.jitter),
    ),
  );
}

function actions(model: Model) {
  const { lang, running, state } = model;
  const c = palette();
  return [
    h(
      "Row",
      { tw: "pt-4 gap-3 items-center" },
      h(running ? "Button" : "PrimaryButton", {
        text: running
          ? t(lang, "取消测速", "Cancel test")
          : state.updatedAt
            ? t(lang, "重新测速", "Test again")
            : t(lang, "开始测速", "Start test"),
        tw: "flex-1 " + actionStyle(!running),
        onClick: model.toggleTest,
      }),
      state.updatedAt && !running
        ? h("Button", {
            tw: actionStyle(false) + " px-[11px]",
            text: t(lang, "复制结果", "Copy result"),
            onClick: model.copy,
          })
        : null,
    ),
    T(
      t(
        lang,
        "上下行各 10 秒，高速网络可能消耗大量流量。",
        "10s each way. Data usage varies with speed.",
      ),
      { tw: `pt-2 text-[11px] text-[${c.muted}]` },
    ),
  ];
}

function historySection(model: Model, recent: Run[]) {
  const { lang, state } = model;
  const historyOpen = recent.length > 0;
  return [
    h(
      "ButtonBase",
      {
        fontWeight: 400,
        tw: "flex-row items-center gap-3 mt-2 h-7 min-w-0 cursor-pointer hover:bg-surfaceHover active:bg-surfacePressed focus-visible:bg-surfacePressed",
        key: "history",
        label: t(lang, "本机历史", "Local history"),
        onClick: model.toggleHistory,
      },
      T(
        t(lang, `本机历史 · ${state.history.length} 次`, `Local history · ${state.history.length}`),
        { tw: "flex-1 text-[12px] font-medium" },
      ),
      T(historyOpen ? t(lang, "收起 −", "Hide −") : t(lang, "展开 ＋", "Show +"), {
        tw: "text-[12px] font-medium",
      }),
    ),
    recent.length
      ? h(
          "Row",
          { tw: "items-center h-[44px]" },
          T(t(lang, `最近 ${recent.length} 次 · Mbps`, `Latest ${recent.length} · Mbps`), {
            tw: "flex-1 text-[11px] text-textMuted",
          }),
          h("Button", {
            tw: actionStyle(false, true) + " px-3",
            text: t(lang, "清空", "Clear"),
            onClick: model.requestClear,
          }),
        )
      : null,
    ...recent.map((run) => historyRow(run, lang)),
  ];
}

export function mainPanel(model: Model): VNode {
  const { lang, state, stage, running, error, toast } = model;
  const recent = !running && model.history !== "closed" ? state.history.slice(-5).reverse() : [];
  const chart = trace(model);
  const hasHistory = state.history.length > 0 && !running;
  const firstRun = !running && !state.updatedAt;
  const notice = firstRun
    ? ""
    : stage === "cancelled"
      ? t(lang, "测速已取消，保留上次结果", "Test cancelled. Last result kept.")
      : error;
  const c = palette();
  return panel(
    400,
    firstRun
      ? 233
      : 309 +
          (running ? 20 : 0) +
          (chart ? (running ? 124 : 168) : 0) +
          (notice ? 26 : 0) +
          (state.history.length > 1 && !running ? 17 : 0) +
          (hasHistory ? 30 : 0) +
          (recent.length ? 50 + recent.length * 29 : 0),
    [
      heading(model),
      notice ? T(notice, { tw: `pt-3 text-[12px] text-[${c.muted}]` }) : null,
      running
        ? h(
            "Column",
            { tw: "pt-4" },
            h("Progress", {
              height: 4,
              textColor: c.accent,
              background: c.line,
              value:
                stage === "ping" || stage === "prepareUpload" ? -1 : model.elapsed / WINDOW_SECONDS,
            }),
          )
        : null,
      chart,
      firstRun
        ? h(
            "Column",
            { tw: "flex-1 pt-4 gap-2" },
            T(t(lang, "测量下行、上行和延迟", "Measure download, upload and latency"), {
              tw: "font-sans text-[16px] font-semibold",
            }),
            T(error || t(lang, "测速结果仅保存在本机。", "Results stay on this device."), {
              tw: `text-[12px] text-[${c.muted}]`,
            }),
          )
        : metrics(model),
      ...actions(model),
      ...(hasHistory ? historySection(model, recent) : []),
      h("AlertDialog", {
        open: model.history === "confirm",
        title: t(lang, "清空测速历史？", "Clear speed test history?"),
        message: t(lang, "历史和上次结果将被清除", "History and the last result will be cleared"),
        buttons: [t(lang, "取消", "Cancel"), t(lang, "清空", "Clear")],
        onAction: model.confirmClear,
        onDismiss: () => model.confirmClear(0),
      }),
      h("Toast", {
        open: !!toast,
        title: toast?.title ?? "",
        type: toast?.type ?? "success",
        timeout: 2.2,
        onClose: model.dismissToast,
      }),
    ],
  );
}
