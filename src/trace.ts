import { WINDOW_SECONDS } from "./measurement.ts";
import type { Model } from "./model.ts";
import { formatMbps } from "./shared/format.ts";
import { h, palette, segments, T, type VNode } from "./shared/kit.ts";
import { t } from "./shared/lang.ts";

export function trace(model: Model): VNode | null {
  const { lang, state, running: live, stage, samples, direction } = model;
  const source = live ? samples : (state.trace ?? []);
  const down = source.filter((s) => s.down !== undefined);
  const up = source.filter((s) => s.up !== undefined);
  const both = down.length >= 2 && up.length >= 2;
  let key = direction;
  if (live) key = stage === "up" && up.length >= 2 ? "up" : "down";
  else if (!both) key = down.length >= 2 ? "down" : "up";
  const series = key === "down" ? down : up;
  if (series.length < 2) return null;
  // Keep the cancel button in place while the first upload samples arrive.
  const holdingDownload = (stage === "prepareUpload" || stage === "up") && key === "down";
  const start = series[0]!.t;
  const points = series.map((sample) => ({
    x: sample.seconds ?? (sample.t - start) / 1000,
    y: sample[key]!,
    valueLabel: formatMbps(sample[key]) + " Mbps",
  }));
  const names = [t(lang, "下行", "Download"), t(lang, "上行", "Upload")] as const;
  const name = names[key === "down" ? 0 : 1];
  const c = palette();
  return h(
    "Column",
    { tw: live ? "pt-3" : `mt-3 p-2 gap-2 border border-[${c.line}] bg-[${c.field}]` },
    !live &&
      h(
        "Row",
        { tw: "items-center h-7 gap-3" },
        T((both ? t(lang, "速率", "RATE") : name.toUpperCase()) + " / Mbps", {
          tw: `flex-1 text-[12px] text-[${c.muted}]`,
        }),
        both &&
          segments(
            "direction",
            t(lang, "测速方向", "Direction"),
            names.map((item) => item.toUpperCase()),
            key === "down" ? 0 : 1,
            model.selectDirection,
          ),
      ),
    holdingDownload &&
      T(name.toUpperCase() + " / Mbps", {
        tw: `h-6 text-[11px] text-[${c.muted}]`,
      }),
    // The last tick label extends past the right edge of the plot.
    h(
      "Column",
      { tw: "pr-1.5" },
      h("Chart", {
        type: "area",
        label: `${name} Mbps`,
        xKind: "number",
        xDomain: [0, WINDOW_SECONDS],
        xTicks: 3,
        yTicks: 3,
        height: live ? (holdingDownload ? 88 : 112) : 102,
        axes: true,
        grid: true,
        theme: { gridColor: c.line },
        hover: true,
        appear: false,
        strokeWidth: 1.5,
        series: [{ name, color: c.accent, fill: { from: 0.22, to: 0.01 }, points }],
        tw: "w-full",
      }),
    ),
  );
}
