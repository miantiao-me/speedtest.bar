import { t, type Lang } from "./lang.ts";

export function formatMbps(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(1) : "—";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Absolute time for views that are not redrawn as time passes: "14:32" today,
// otherwise with the date.
export function when(ts: number, lang: Lang): string {
  if (typeof ts !== "number" || !Number.isFinite(ts)) return "—";
  const date = new Date(ts);
  if (!Number.isFinite(date.getTime())) return "—";
  const hm = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  if (date.toDateString() === new Date().toDateString()) return hm;
  return t(
    lang,
    `${date.getMonth() + 1}月${date.getDate()}日 ${hm}`,
    `${MONTHS[date.getMonth()]} ${date.getDate()}, ${hm}`,
  );
}
