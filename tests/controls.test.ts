import assert from "node:assert/strict";
import { beforeEach, afterEach, test, vi } from "vite-plus/test";
import { createDashboard } from "../src/index.ts";
import {
  click,
  find,
  capture,
  host,
  nodes,
  requestURL,
  settled,
  text,
  pendingFetch,
} from "./helpers.ts";

let speed: ReturnType<typeof createDashboard>;
const key = "speedtest:state:v2";
const renderZh = () => speed.render({ inputs: { lang: "zh" } });
const originalFetch = globalThis.fetch;
beforeEach(() => {
  host();
  speed = createDashboard();
});
afterEach(() => {
  vi.useRealTimers();
  globalThis.fetch = originalFetch;
});

const previous = {
  t: 123,
  updatedAt: 123,
  ping: 42,
  jitter: 7,
  down: 80,
  up: 20,
  history: [{ t: 123, ping: 42, jitter: 7, down: 80, up: 20 }],
};

test("shows download and upload separately and clears old values on a new run", async () => {
  localStorage.setItem(key, JSON.stringify(previous));
  const view = renderZh();
  for (const [key, value] of [
    ["metric-down", "80.0"],
    ["metric-up", "20.0"],
  ]) {
    const dial = nodes(view.panel).find((node) => node.props?.key === key);
    assert.ok(dial, `缺少 ${key}`);
    assert.ok(text(dial).includes(value));
  }
  globalThis.fetch = pendingFetch;
  view.tray.menu[0].onClick();
  const running = renderZh();
  for (const key of ["metric-down", "metric-up"]) {
    const dial = nodes(running.panel).find((node) => node.props?.key === key);
    assert.ok(dial);
    assert.match(text(dial), /—/);
    assert.ok(!text(dial).includes("80.0") && !text(dial).includes("20.0"));
  }
  running.tray.menu[0].onClick();
  await settled();
});

test("clears old latency at the start and keeps completed history on cancel", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  localStorage.setItem(key, JSON.stringify(previous));
  globalThis.fetch = pendingFetch;
  await capture("speedtest", renderZh().panel);
  const start = renderZh().tray.menu[0];
  start.onClick();
  const current = renderZh();
  await capture("speedtest-running", current.panel);
  const metric = nodes(current.panel).find((node) =>
    node.children?.some((child) => typeof child === "object" && child?.props?.text === "延迟"),
  );
  assert.ok(!text(metric).includes("42 ms"));
  current.tray.menu[0].onClick();
  await settled();
  assert.deepEqual(JSON.parse(localStorage.getItem(key)!), previous);
  await capture("speedtest-cancelled", renderZh().panel);
});

test("keeps the previous result when canceled after measuring latency", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  localStorage.setItem(key, JSON.stringify(previous));
  globalThis.fetch = (url, init) =>
    requestURL(url).includes("bytes=1&")
      ? Promise.resolve(new Response("x"))
      : pendingFetch(url, init);
  renderZh().tray.menu[0].onClick();
  await settled();
  renderZh().tray.menu[0].onClick();
  await settled();
  assert.deepEqual(JSON.parse(localStorage.getItem(key)!), previous);
});

test("requires confirmation to clear history and preserves it on cancellation", () => {
  localStorage.setItem(key, JSON.stringify(previous));
  const view = renderZh();
  assert.ok(!text(view.panel).includes("清空"));
  click(find(view.panel, "本机历史"));
  for (const dismiss of ["cancel", "escape"]) {
    click(find(renderZh().panel, "清空"));
    assert.match(text(renderZh().panel), /清空测速历史？/);
    if (dismiss === "cancel") click(find(renderZh().panel, "取消"));
    else {
      const dialog = nodes(renderZh().panel).find((node) => node.props?.open)!;
      (dialog.props!.onOpenChange as (open: boolean) => void)(false);
    }
    assert.doesNotMatch(text(renderZh().panel), /清空测速历史？/);
  }
  assert.deepEqual(JSON.parse(localStorage.getItem(key)!).history, previous.history);
});

for (const failure of ["download", "upload"] as const) {
  test(`keeps the last complete result when ${failure} transfers no data`, async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let time = 0;
    vi.spyOn(performance, "now").mockImplementation(() => time);
    localStorage.setItem(key, JSON.stringify(previous));
    globalThis.fetch = async (url) => {
      const value = requestURL(url);
      if (value.includes("bytes=1&")) {
        time += 10;
        return new Response("x");
      }
      time += 1_000;
      if (failure === "download") throw new Error("network unavailable");
      return value.includes("__up")
        ? new Response("failed", { status: 503 })
        : new Response(new Uint8Array(1024));
    };
    renderZh().tray.menu[0].onClick();
    await vi.advanceTimersByTimeAsync(2_000);
    await settled();
    speed.scheduled({ inputs: { lang: "zh" } });
    await vi.advanceTimersByTimeAsync(2_000);
    await settled();
    assert.deepEqual(JSON.parse(localStorage.getItem(key)!), previous);
    assert.ok(renderZh().tray?.error);
  });
}

test("switches between recorded traces without starting a transfer", () => {
  const state = {
    ...previous,
    trace: [
      { t: 1, down: 75 },
      { t: 2, down: 85 },
      { t: 3, up: 18 },
      { t: 4, up: 22 },
    ],
  };
  localStorage.setItem(key, JSON.stringify(state));
  const fetch = vi.fn<typeof globalThis.fetch>();
  globalThis.fetch = fetch;
  const panel = () => speed.render({ inputs: { lang: "en" } }).panel;
  const series = () =>
    nodes(panel()).find((n) => n.type === "Chart")!.props!.series as { name: string }[];
  assert.deepEqual(
    series().map((s) => s.name),
    ["Download"],
  );
  (
    nodes(panel()).find((n) => n.props?.key === "direction")!.props!.onChange as (i: number) => void
  )(1);
  assert.deepEqual(
    series().map((s) => s.name),
    ["Upload"],
  );
  assert.equal(fetch.mock.calls.length, 0);
});

test("saves one complete measurement after upload and keeps the latest twenty runs", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  let time = 0;
  vi.spyOn(performance, "now").mockImplementation(() => time);
  const env = { inputs: { lang: "en", sound: true } };
  const beep = vi.spyOn($metrix, "beep");
  const history = Array.from({ length: 20 }, (_, t) => ({ ...previous.history[0], t }));
  localStorage.setItem(key, JSON.stringify({ ...previous, history }));
  globalThis.fetch = async (url) => {
    const value = requestURL(url);
    time += value.includes("bytes=1&") ? 10 : 500;
    return new Response(new Uint8Array(128_000));
  };
  click(find(speed.render(env).panel, "Test again"));
  await settled();
  assert.match(text(speed.render(env).panel), /Preparing upload/);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)!).history, history);
  speed.scheduled(env);
  speed.scheduled(env);
  await settled();
  assert.equal(beep.mock.calls.length, 1);
  assert.equal(vi.getTimerCount(), 0);
  const saved = JSON.parse(localStorage.getItem(key)!);
  assert.equal(saved.history.length, 20);
  assert.equal(saved.history[0].t, 1);
  assert.ok(saved.up > 0 && saved.down > 0);
  assert.match(text(speed.render(env).panel), /Test again/);
});

test("compares each direction with the previous run in Mbps, including a zero baseline", () => {
  const history = [{ ...previous.history[0], t: 100, down: 0, up: 22.2 }, previous.history[0]];
  localStorage.setItem(key, JSON.stringify({ ...previous, history }));
  const result = text(renderZh().panel);
  assert.match(result, /较上次 \+80\.0/);
  assert.match(result, /较上次 -2\.2/);
});

test("shows only recorded directions with enough points to draw a trace", () => {
  const panel = () => speed.render({ inputs: { lang: "en" } }).panel;
  localStorage.setItem(key, JSON.stringify({ ...previous, trace: [{ t: 0, down: 20 }] }));
  const sparse = panel();
  assert.ok(!nodes(sparse).some((n) => n.type === "Chart" || n.props?.key === "direction"));
  localStorage.setItem(
    key,
    JSON.stringify({
      ...previous,
      trace: [
        { t: 0, down: 20 },
        { t: 1, up: 0 },
        { t: 2, up: 15 },
      ],
    }),
  );
  const single = panel();
  assert.ok(!nodes(single).some((n) => n.props?.key === "direction"));
  const series = nodes(single).find((n) => n.type === "Chart")!.props!.series as {
    name: string;
    points: { y: number }[];
  }[];
  assert.equal(series[0].name, "Upload");
  assert.deepEqual(
    series[0].points.map((p) => p.y),
    [0, 15],
  );
  assert.ok(Number(sparse!.props?.preferredHeight) < Number(single!.props?.preferredHeight));
});

test("shows a failed latency test inline and keeps the last result available", async () => {
  const env = { inputs: { lang: "en" } };
  globalThis.fetch = async () => {
    throw new Error("offline");
  };
  for (const existing of [false, true]) {
    if (existing) localStorage.setItem(key, JSON.stringify(previous));
    else localStorage.removeItem(key);
    const view = speed.render(env);
    if (!existing) assert.equal(view.tray?.tooltip, undefined);
    click(find(view.panel, existing ? "Test again" : "Start test"));
    const ping = speed.render(env);
    assert.ok(!nodes(ping.panel).some((n) => n.type === "Chart"));
    assert.equal(ping.tray?.tooltip, undefined);
    await settled();
    const result = speed.render(env);
    assert.match(text(result.panel), /Latency test failed/);
    assert.deepEqual(
      nodes(result.panel).flatMap((n) => (n.props?.tooltip ? [n.props.tooltip] : [])),
      existing ? ["Copy result"] : [],
    );
    assert.equal(text(result.panel).includes("80.0"), existing);
    if (existing) {
      assert.match(text(result.panel), /LAST RUN/);
      assert.match(String(result.tray?.tooltip), /20.0 Mbps/);
      assert.equal(text(result.widget?.large).match(/80\.0/g)?.length, 1);
    }
  }
});

test("reports copy success and failure and returns to the initial view after confirmed clearing", async () => {
  localStorage.setItem(key, JSON.stringify(previous));
  const render = () => speed.render({ inputs: { lang: "en" } });
  for (const ok of [true, false]) {
    const writeText = vi.fn<() => Promise<void>>(async () => {
      if (!ok) throw Error("denied");
    });
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    try {
      click(find(render().panel, "Copy result"));
      await settled();
      assert.equal(writeText.mock.calls.length, 1);
      const message = ok ? "Result copied" : "Copy failed";
      assert.ok(text(render().panel).includes(message));
      const toast = nodes(render().panel).find((n) => n.props?.title === message)!;
      (toast.props!.onClose as () => void)();
      assert.ok(!text(render().panel).includes(message));
    } finally {
      vi.unstubAllGlobals();
    }
  }
  click(find(render().panel, "Local history"));
  click(find(render().panel, "Clear"));
  click(find(render().panel, "Clear history"));
  const cleared = render();
  assert.match(text(cleared.panel), /Start test/);
  assert.doesNotMatch(text(cleared.panel), /Local history|Copy result|Latency test failed/);
  assert.match(text(cleared.widget?.large), /No tests yet/);
  assert.equal(cleared.tray?.tooltip, undefined);
});

test("offers a draggable report and native sharing only for completed results", async () => {
  const share = vi.fn<(data: { text: string }) => Promise<void>>(async () => {});
  vi.stubGlobal("navigator", { share });
  try {
    assert.ok(!nodes(renderZh().panel).some((n) => n.props?.text === "分享"));
    localStorage.setItem(key, JSON.stringify(previous));
    const { panel } = renderZh();
    const report = find(panel, "复制结果").props!.dragData as { text: string };
    assert.match(report.text, /down 80.0 Mbps/);
    await click(find(panel, "分享"));
    assert.deepEqual(share.mock.calls, [[report]]);
  } finally {
    vi.unstubAllGlobals();
  }
});
