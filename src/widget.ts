import { h, palette, type VNode } from "./shared/kit.ts";
import { formatMbps, when } from "./shared/format.ts";
import { t, type Lang } from "./shared/lang.ts";
import type { SpeedState } from "./history.ts";

type Family = "small" | "medium" | "large";

export function widgets(lang: Lang, state: SpeedState) {
  const build = (family: Family) => widget(lang, state, family);
  const windows = $metrix.platform === "windows";
  return {
    small: build(windows ? "medium" : "small"),
    medium: build(windows ? "small" : "medium"),
    large: build("large"),
  };
}

function wText(text: string, props: Record<string, unknown> = {}): VNode {
  return h("Text", { text, maxLines: 1, ...props });
}

function wNote(header: VNode, message: string, detail: string): VNode {
  return h(
    "Column",
    { gap: 6 },
    header,
    h("Spacer"),
    wText(message, { fontSize: 13, fontWeight: 600, maxLines: 2 }),
    wText(detail, { fontSize: 11, color: "secondary", maxLines: 3 }),
    h("Spacer"),
  );
}

function widgetSpeed(label: string, value: number | null, size: number): VNode {
  return h(
    "Column",
    { gap: 1 },
    wText(label, { fontSize: 11, color: "secondary" }),
    h(
      "Row",
      { gap: 3, alignItems: "end" },
      wText(formatMbps(value), {
        fontSize: formatMbps(value).length > 6 ? size - 5 : size,
        fontWeight: 600,
      }),
      wText("Mbps", { fontSize: 10, color: "secondary" }),
    ),
  );
}

function widget(lang: Lang, state: SpeedState, family: Family): VNode {
  const header = h(
    "Row",
    { alignItems: "center", gap: 6 },
    wText("▰", { fontSize: 12, color: palette().accent }),
    wText("SPEEDTEST", { fontSize: 14, fontWeight: 700 }),
    h("Spacer"),
    state.updatedAt && family !== "small"
      ? wText(when(state.updatedAt, lang), { fontSize: 12, color: palette().accent })
      : null,
  );
  if (!state.updatedAt)
    return wNote(
      header,
      t(lang, "尚未测速", "No tests yet"),
      t(lang, "打开看板开始测速", "Open the dashboard to run a test"),
    );
  const ping = `${t(lang, "延迟", "Ping")} ${state.ping ?? "—"} ms`;
  const jitter = `${t(lang, "抖动", "Jitter")} ${state.jitter ?? "—"} ms`;
  if (family === "small")
    return h(
      "Column",
      { gap: 6 },
      header,
      h("Spacer"),
      widgetSpeed(t(lang, "下行", "Download"), state.down, 26),
      wText(`↑ ${formatMbps(state.up)} Mbps`, {
        fontSize: 11,
        color: "secondary",
      }),
      wText(ping, { fontSize: 11, color: "secondary" }),
      h("Spacer"),
      wText(when(state.updatedAt, lang), { fontSize: 11, color: palette().accent }),
    );
  if (family === "large" && state.history.length < 2)
    return h(
      "Column",
      { gap: 12 },
      header,
      h("Spacer"),
      widgetSpeed(t(lang, "下行", "Download"), state.down, 42),
      h("Divider"),
      widgetSpeed(t(lang, "上行", "Upload"), state.up, 42),
      h("Spacer"),
      h(
        "Row",
        { alignItems: "center" },
        wText(ping, { fontSize: 14 }),
        h("Spacer"),
        wText(jitter, { fontSize: 14 }),
      ),
    );

  const download = h(
    "Row",
    { gap: 6, alignItems: "end" },
    wText("↓ " + formatMbps(state.down), { fontSize: 34, fontWeight: 600 }),
    wText("Mbps", { fontSize: 12, color: "secondary" }),
  );
  const stats = h(
    "Row",
    { gap: 7, alignItems: "center" },
    wText("↑ " + formatMbps(state.up) + " Mbps", { fontSize: 13, fontWeight: 600 }),
    h("Spacer"),
    wText(ping, { fontSize: 12, color: "secondary" }),
    wText(jitter, {
      fontSize: 12,
      color: "secondary",
    }),
  );
  if (family === "medium")
    return h(
      "Column",
      { gap: 9 },
      header,
      h("Spacer"),
      h(
        "Row",
        { alignItems: "center", gap: 12 },
        widgetSpeed(t(lang, "下行", "Download"), state.down, 24),
        h("Spacer"),
        widgetSpeed(t(lang, "上行", "Upload"), state.up, 24),
      ),
      h("Divider"),
      h("Row", {}, wText(ping, { fontSize: 12 }), h("Spacer"), wText(jitter, { fontSize: 12 })),
      h("Spacer"),
    );
  const downs = state.history.flatMap((run) => (run.down == null ? [] : [run.down]));
  const recent = state.history.slice(-5).reverse();
  return h(
    "Column",
    { gap: 10 },
    header,
    download,
    stats,
    downs.length > 1
      ? h("Chart", {
          type: "area",
          height: 88 + (5 - recent.length) * 24,
          strokeWidth: 1.5,
          series: [{ color: palette().accent, points: downs }],
        })
      : null,
    h("Divider"),
    ...recent.map((run) =>
      h(
        "Row",
        { gap: 8 },
        wText(when(run.t, lang), { fontSize: 12, color: "secondary" }),
        h("Spacer"),
        wText(`↓ ${formatMbps(run.down)}`, { fontSize: 12, fontWeight: 600 }),
        wText(`↑ ${formatMbps(run.up)}`, { fontSize: 12 }),
      ),
    ),
    h("Spacer"),
  );
}
