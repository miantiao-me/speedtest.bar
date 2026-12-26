import type { Run } from "./history.ts";
import { WINDOW_SECONDS, type Direction } from "./measurement.ts";
import type { Model } from "./model.ts";
import { formatMbps, when } from "./shared/format.ts";
import { actionStyle, h, palette, panel, T, type VNode } from "./shared/kit.ts";
import { t, type Lang } from "./shared/lang.ts";
import { trace } from "./trace.ts";

function delta(value: number | null, previous: number | null | undefined): string {
  if (value == null || previous == null || !Number.isFinite(value) || !Number.isFinite(previous)) {
    return "";
  }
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
  const changeColor = change.startsWith("+")
    ? c.positive
    : change.startsWith("-")
      ? c.danger
      : c.muted;
  return h(
    "Column",
    {
      key,
      tw: `flex-1 min-w-0 py-3 gap-1 bg-[${c.paper}] ${key === "metric-up" ? "pl-4" : "pr-3"}`,
    },
    h(
      "Row",
      { tw: "items-center gap-1.5" },
      h("Icon", {
        name: key === "metric-up" ? "ri:arrow-up-line" : "ri:arrow-down-line",
        width: 14,
        height: 14,
        textColor: c.accent,
      }),
      T(label + " / Mbps", { letterSpacing: 0.6, tw: `text-[11px] text-[${c.muted}]` }),
    ),
    T(formatMbps(value), {
      fontSize: formatMbps(value).length > 7 ? 25 : 34,
      letterSpacing: -1,
      tw: "h-[41px] font-medium leading-tight tabular-nums truncate",
    }),
    change
      ? T(t(lang, "较上次 ", "PREV ") + change, { tw: `text-[11px] text-[${changeColor}]` })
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
      h(
        "Row",
        { tw: "items-center gap-1.5" },
        h("Box", { width: 6, height: 6, background: c.accent }),
        T("CLOUDFLARE", { letterSpacing: 1.4, tw: `text-[11px] text-[${c.muted}]` }),
      ),
      T(time ? t(lang, "上次完成", "LAST RUN") : running ? phase : "", {
        letterSpacing: 0.9,
        tw: `text-[11px] text-[${c.muted}]`,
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
        tw: `flex-1 min-w-0 text-right ${time && time.length <= 5 ? "text-[18px]" : "text-[12px]"} text-[${c.accent}]`,
      }),
    ),
  );
}

function historyRow(run: Run, lang: Lang): VNode {
  const c = palette();
  return h(
    "Row",
    {
      key: String(run.t),
      tw: `items-center gap-2 h-[29px] text-[12px] tabular-nums border-b border-[${c.line}]`,
    },
    T(when(run.t, lang), { tw: `flex-1 text-[${c.muted}]` }),
    T(`↓ ${formatMbps(run.down)}`, { tw: "w-[76px] text-right" }),
    T(`↑ ${formatMbps(run.up)}`, { tw: "w-[76px] text-right" }),
    T(run.ping === null ? "—" : `${run.ping} ms`, { tw: `w-[56px] text-right text-[${c.muted}]` }),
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
  const latency = (label: string, value: number | null, trailing = false) =>
    h(
      "Row",
      {
        tw: `flex-1 items-center justify-between bg-[${c.paper}] ${trailing ? "pl-4" : "pr-4"} h-9`,
      },
      T(label, { letterSpacing: 0.6, tw: `text-[11px] text-[${c.muted}]` }),
      T(value === null ? "—" : value + " ms", { tw: "text-[14px] font-medium tabular-nums" }),
    );
  return h(
    "Column",
    { tw: `border-b border-[${c.line}] bg-[${c.line}] gap-px` },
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
      latency(t(lang, "抖动", "JITTER"), shown.jitter, true),
    ),
  );
}

function reportAction(name: string, label: string, onClick: () => void, report?: string) {
  const c = palette();
  return h(
    "ButtonBase",
    {
      label,
      tooltip: label,
      focusRingColor: c.accent,
      onClick,
      ...(report ? { dragData: { text: report } } : {}),
      tw: actionStyle(false) + " w-9",
    },
    h("Icon", { name, width: 16, height: 16, textColor: c.ink }),
  );
}

function action(
  label: string,
  onClick: () => void,
  primary: boolean,
  full = false,
  autoFocus = false,
) {
  const c = palette();
  return h(
    "ButtonBase",
    {
      label,
      focusRingColor: c.accent,
      ...(autoFocus ? { autoFocus: true } : {}),
      onClick,
      tw: actionStyle(primary) + (full ? " w-full" : " px-3"),
    },
    T(label, { textColor: primary ? c.paper : c.ink, tw: "font-mono font-medium text-[12px]" }),
  );
}

function confirmClear({ lang, confirmClear }: Model) {
  const c = palette();
  const title = t(lang, "清空测速历史？", "Clear speed test history?");
  const cancel = () => confirmClear(0);
  return h(
    "DialogBase",
    {
      key: "confirm-clear",
      open: true,
      onOpenChange: (open: boolean) => {
        if (!open) cancel();
      },
    },
    h("Part", { name: "backdrop", background: "#00000080" }),
    h(
      "Part",
      {
        name: "panel",
        role: "alertDialog",
        label: title,
        width: 330,
        padding: 18,
        gap: 10,
        background: c.paper,
        borderWidth: 1,
        borderColor: c.line,
      },
      T(title, { textColor: c.ink, tw: "font-sans text-[17px] font-semibold" }),
      T(t(lang, "历史和上次结果将被清除", "History and the last result will be cleared"), {
        wrap: true,
        textColor: c.muted,
        tw: "font-sans text-[13px]",
      }),
      h(
        "Row",
        { tw: "gap-2 pt-2" },
        h("Spacer"),
        action(t(lang, "取消", "Cancel"), cancel, false, false, true),
        action(t(lang, "清空历史", "Clear history"), () => confirmClear(1), true),
      ),
    ),
  );
}

function feedback({ lang, toast, dismissToast }: Model) {
  if (!toast) return null;
  const c = palette();
  const close = t(lang, "关闭", "Dismiss");
  return h(
    "ToastBase",
    { key: "feedback", title: toast.title, type: toast.type, timeout: 2.2, onClose: dismissToast },
    h(
      "Part",
      {
        name: "root",
        background: c.ink,
        tw: "flex-row items-center self-center gap-3 pl-3 pr-1 py-1 mb-4",
      },
      h("Icon", {
        name: toast.type === "error" ? "ri:error-warning-line" : "ri:check-line",
        width: 15,
        height: 15,
        textColor: c.paper,
      }),
      T(toast.title, { textColor: c.paper, tw: "font-mono text-[12px]" }),
      h(
        "Part",
        {
          name: "closeButton",
          label: close,
          tooltip: close,
          focusRingColor: c.accent,
          tw: "size-7 cursor-pointer hover:opacity-80 active:opacity-70 focus-visible:opacity-70",
        },
        h("Icon", { name: "ri:close-line", width: 15, height: 15, textColor: c.paper }),
      ),
    ),
  );
}

function actions(model: Model) {
  const { lang, running, state } = model;
  const c = palette();
  return [
    h(
      "Column",
      { tw: "pt-3" },
      action(
        running
          ? t(lang, "取消测速", "Cancel test")
          : state.updatedAt
            ? t(lang, "重新测速", "Test again")
            : t(lang, "开始测速", "Start test"),
        model.toggleTest,
        !running,
        true,
      ),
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
  const c = palette();
  const historyOpen = recent.length > 0;
  return [
    h(
      "ButtonBase",
      {
        fontWeight: 400,
        focusRingColor: c.accent,
        tw: "flex-row items-center gap-3 mt-2 h-7 min-w-0 cursor-pointer hover:bg-text/5 active:bg-text/15 focus-visible:bg-text/10",
        key: "history",
        label: t(lang, "本机历史", "Local history"),
        onClick: model.toggleHistory,
      },
      T(
        t(lang, `本机历史 · ${state.history.length} 次`, `Local history · ${state.history.length}`),
        { tw: "flex-1 text-[12px] font-medium" },
      ),
      h("Icon", {
        name: historyOpen ? "ri:arrow-up-s-line" : "ri:arrow-down-s-line",
        width: 16,
        height: 16,
        textColor: c.muted,
      }),
    ),
    recent.length
      ? h(
          "Row",
          { tw: "items-center h-[44px]" },
          T(t(lang, `最近 ${recent.length} 次 · Mbps`, `Latest ${recent.length} · Mbps`), {
            tw: `flex-1 text-[11px] text-[${c.muted}]`,
          }),
          h(
            "ButtonBase",
            {
              focusRingColor: c.accent,
              tw: actionStyle(false, true) + " w-7",
              label: t(lang, "清空", "Clear"),
              tooltip: t(lang, "清空测速历史", "Clear speed test history"),
              onClick: model.requestClear,
            },
            h("Icon", {
              name: "ri:delete-bin-line",
              width: 15,
              height: 15,
              textColor: c.ink,
            }),
          ),
        )
      : null,
    ...recent.map((run) => historyRow(run, lang)),
  ];
}

function errorBanner(message: string, topSpace = false): VNode {
  const c = palette();
  return h(
    "Row",
    { tw: `${topSpace ? "pt-3 " : ""}items-start gap-1.5` },
    h("Icon", {
      name: "ri:error-warning-line",
      width: 14,
      height: 14,
      textColor: c.danger,
    }),
    T(message, {
      wrap: true,
      tw: `flex-1 min-w-0 text-[12px] text-[${c.danger}]`,
    }),
  );
}

export function mainPanel(model: Model): VNode {
  const { lang, state, stage, running, error } = model;
  const recent = !running && model.history !== "closed" ? state.history.slice(-5).reverse() : [];
  const chart = trace(model);
  const hasHistory = state.history.length > 0 && !running;
  const firstRun = !running && !state.updatedAt;
  const c = palette();
  if (firstRun) {
    return panel(400, error ? 250 : 233, [
      h(
        "Column",
        { maxWidth: 364, tw: "w-full self-center flex-1 justify-center" },
        heading(model),
        h(
          "Column",
          { tw: "pt-4 gap-2" },
          T(t(lang, "测量下行、上行和延迟", "Measure download, upload and latency"), {
            tw: "font-sans text-[16px] font-semibold",
          }),
          error
            ? errorBanner(error)
            : T(t(lang, "测速结果仅保存在本机。", "Results stay on this device."), {
                wrap: true,
                tw: `text-[12px] text-[${c.muted}]`,
              }),
        ),
        ...actions(model),
      ),
      feedback(model),
    ]);
  }
  const notice =
    stage === "cancelled"
      ? t(lang, "测速已取消，保留上次结果", "Test cancelled. Last result kept.")
      : error;
  return panel(
    400,
    307 +
      (running ? 20 : 44) +
      (running ? 124 : chart ? 168 : 0) +
      (notice ? 34 : 0) +
      (state.history.length > 1 && !running ? 17 : 0) +
      (hasHistory ? 30 : 0) +
      (recent.length ? 50 + recent.length * 29 : 0),
    [
      heading(model),
      notice
        ? error && stage !== "cancelled"
          ? errorBanner(notice, true)
          : T(notice, { wrap: true, tw: `pt-3 text-[12px] text-[${c.muted}]` })
        : null,
      running
        ? h(
            "Column",
            { tw: "pt-4" },
            h("Progress", {
              label: stageLabel(model),
              height: 4,
              textColor: c.accent,
              background: c.line,
              value:
                stage === "ping" || stage === "prepareUpload" ? -1 : model.elapsed / WINDOW_SECONDS,
            }),
          )
        : null,
      metrics(model),
      chart ??
        (running
          ? h(
              "Column",
              { height: 124, center: true },
              T(t(lang, "等待速率采样…", "Waiting for speed samples…"), {
                tw: `text-[12px] text-[${c.muted}]`,
              }),
            )
          : null),
      !running && state.updatedAt
        ? h(
            "Row",
            { tw: "items-center gap-2 pt-2" },
            T(t(lang, "测速报告", "TEST REPORT"), {
              letterSpacing: 0.7,
              tw: `flex-1 text-[11px] text-[${c.muted}]`,
            }),
            reportAction(
              "ri:file-copy-line",
              t(lang, "复制结果", "Copy result"),
              model.copy,
              model.report,
            ),
            model.share
              ? reportAction("ri:share-forward-line", t(lang, "分享", "Share"), model.share)
              : null,
          )
        : null,
      ...actions(model),
      ...(hasHistory ? historySection(model, recent) : []),
      model.history === "confirm" && confirmClear(model),
      feedback(model),
    ],
  );
}
