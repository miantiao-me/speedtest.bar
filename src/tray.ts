import type { Model } from "./model.ts";
import { formatMbps } from "./shared/format.ts";
import { t } from "./shared/lang.ts";

// Remix Icon speed-up-line (Apache-2.0).
function speedIcon(running: boolean, value: number | null) {
  let color = "currentColor";
  if (running) color = "#f48120";
  else if (typeof value === "number" && Number.isFinite(value))
    color = value >= 100 ? "#22c55e" : value >= 20 ? "#f59e0b" : "#ef4444";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"><path fill="${color}" d="M20 13c0 2.21-.895 4.21-2.343 5.657l1.414 1.414A9.97 9.97 0 0 0 22 13c0-5.523-4.477-10-10-10S2 7.477 2 13a9.97 9.97 0 0 0 2.929 7.071l1.414-1.414A8 8 0 1 1 20 13m-4.707-4.707l-4.5 4.5l1.414 1.414l4.5-4.5z"/></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

export function tray(model: Model) {
  const { state, lang, shown, running, stage, error } = model;
  const colored = running || (typeof shown.down === "number" && Number.isFinite(shown.down));
  return {
    icon: speedIcon(running, shown.down),
    iconTemplate: !colored,
    error,
    title: running
      ? t(
          lang,
          stage === "ping" ? "延迟" : stage === "down" ? "下行" : "上行",
          stage === "ping" ? "Ping" : stage === "down" ? "Down" : "Up",
        )
      : shown.down == null
        ? ""
        : formatMbps(shown.down),
    ...(shown.down != null || shown.ping != null
      ? {
          tooltip: [
            shown.down != null && "↓ " + formatMbps(shown.down) + " Mbps",
            shown.up != null && "↑ " + formatMbps(shown.up) + " Mbps",
            shown.ping != null && t(lang, "延迟 ", "Ping ") + shown.ping + " ms",
          ]
            .filter(Boolean)
            .join(" · "),
        }
      : {}),
    menu: [
      {
        id: "toggle-test",
        icon: running ? "ri:stop-circle-line" : "ri:speed-up-line",
        label: running ? t(lang, "取消测速", "Cancel Test") : t(lang, "开始测速", "Start Test"),
        onClick: model.toggleTest,
      },
      ...(state.updatedAt
        ? [
            {
              id: "copy-result",
              icon: "ri:file-copy-line",
              label: t(lang, "复制结果", "Copy Result"),
              onClick: model.copy,
            },
          ]
        : []),
    ],
  };
}
