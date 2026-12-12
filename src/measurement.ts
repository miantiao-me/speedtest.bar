import { median } from "es-toolkit";
import { t, type Lang } from "./shared/lang.ts";

export type Direction = "down" | "up";
export const WINDOW_SECONDS = 10;
const PARALLEL = 4;
const ORIGIN = "https://speed.cloudflare.com";

async function withTimeout(
  signal: AbortSignal,
  ms: number,
  task: (signal: AbortSignal) => Promise<void>,
) {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), ms);
  try {
    await task(AbortSignal.any([signal, timeout.signal]));
  } finally {
    clearTimeout(timer);
  }
}

export async function measureLatency(signal: AbortSignal, lang: Lang) {
  const values: number[] = [];
  for (let i = 0; i < 5; i++) {
    signal.throwIfAborted();
    try {
      await withTimeout(signal, 4000, async (attempt) => {
        const start = performance.now();
        const response = await fetch(`${ORIGIN}/__down?bytes=1&t=${Date.now()}`, {
          cache: "no-store",
          signal: attempt,
        });
        if (response.ok) values.push(performance.now() - start);
        await response.body?.cancel();
      });
    } catch {
      // One lost probe should not discard the others.
      signal.throwIfAborted();
    }
  }
  if (!values.length) throw new Error(t(lang, "无法测量延迟", "Latency test failed"));
  return {
    ping: Math.round(median(values)),
    jitter: Math.round(Math.max(...values) - Math.min(...values)),
  };
}

function mbps(bytes: number, ms: number) {
  return (bytes * 8) / (Math.max(ms, 1) * 1000);
}

export async function measureRate(
  direction: Direction,
  signal: AbortSignal,
  lang: Lang,
  sample: (mbps: number) => void,
) {
  const upload = direction === "up" ? new Uint8Array(1_000_000) : null;
  const start = performance.now();
  const deadline = start + WINDOW_SECONDS * 1000;
  let bytes = 0;
  let lastBytes = 0;
  let lastAt = start;

  function count(size: number) {
    bytes += size;
    const now = performance.now();
    if (now - lastAt < 300) return;
    sample(mbps(bytes - lastBytes, now - lastAt));
    lastAt = now;
    lastBytes = bytes;
  }

  async function transfer(windowSignal: AbortSignal) {
    const options = { cache: "no-store", signal: windowSignal } as const;
    const response = upload
      ? await fetch(ORIGIN + "/__up", { ...options, method: "POST", body: upload })
      : await fetch(`${ORIGIN}/__down?bytes=8000000&t=${Date.now()}`, options);

    if (upload || !response.ok || !response.body) {
      if (upload && response.ok && !windowSignal.aborted) count(upload.byteLength);
      await response.body?.cancel();
      return;
    }

    const reader = response.body.getReader();
    while (!windowSignal.aborted && performance.now() < deadline) {
      const { done, value } = await reader.read();
      if (done || windowSignal.aborted) break;
      count(value.byteLength);
    }
    await reader.cancel();
  }

  // All streams share the same window, including the grace period for pending I/O.
  await withTimeout(signal, WINDOW_SECONDS * 1000 + 500, async (windowSignal) => {
    async function worker() {
      while (!windowSignal.aborted && performance.now() < deadline) {
        try {
          await transfer(windowSignal);
        } catch {
          // A failed stream may retry, but a cancelled run must stop immediately.
          signal.throwIfAborted();
        }
      }
    }
    await Promise.all(Array.from({ length: PARALLEL }, worker));
  });
  signal.throwIfAborted();
  if (!bytes)
    throw new Error(
      upload
        ? t(lang, "上传失败，未完成有效传输", "Upload failed: no transfers completed")
        : t(lang, "下载失败，未收到有效数据", "Download failed: no data received"),
    );
  return Math.round(mbps(bytes, performance.now() - start) * 10) / 10;
}
