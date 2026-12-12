import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import { createDashboard } from "../src/index.ts";
import { click, find, host, nodes, requestURL, settled, pendingFetch, text } from "./helpers.ts";

let speed: ReturnType<typeof createDashboard>;
const env = { inputs: { lang: "en" } };
const view = () => speed.render(env);
const press = (name: string) => click(find(view().panel, name));

beforeEach(() => {
  host();
  speed = createDashboard();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("aborts all four streams and releases timeouts on cancel", async () => {
  const requests: AbortSignal[] = [];
  vi.stubGlobal("fetch", (async (input, init) => {
    if (requestURL(input).includes("bytes=1&")) return new Response("ping");
    const signal = init!.signal!;
    requests.push(signal);
    return new Promise<Response>((_, reject) =>
      signal.addEventListener("abort", () => reject(new Error("cancelled"))),
    );
  }) satisfies typeof fetch);
  press("Start test");
  await settled();
  assert.equal(requests.length, 4);
  press("Cancel test");
  await settled();
  assert.ok(requests.every((signal) => signal.aborted));
  assert.equal(vi.getTimerCount(), 0);
});

test("a late download chunk cannot appear in the next test", async () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const streams: ReadableStreamDefaultController<Uint8Array>[] = [];
  vi.stubGlobal("fetch", (async (input) => {
    if (requestURL(input).includes("bytes=1&")) return new Response("ping");
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          streams.push(controller);
        },
      }),
    );
  }) satisfies typeof fetch);
  press("Start test");
  await settled();
  assert.equal(streams.length, 4);
  press("Cancel test");
  vi.stubGlobal("fetch", pendingFetch);
  press("Start test");
  now = 500;
  for (const stream of streams) stream.enqueue(new Uint8Array(128000));
  await settled();
  const next = view();
  press("Cancel test");
  await settled();
  assert.match(text(next.panel), /Measuring latency/);
  assert.equal(next.tray?.tooltip, undefined);
  assert.equal(localStorage.getItem("speedtest:state:v2"), null);
});

function mockTransfers() {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    now += requestURL(input).includes("bytes=1&") ? 20 : 500;
    return new Response(new Uint8Array(128000));
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

test("cancelling before the upload callback prevents the next scheduled transfer", async () => {
  const fetch = mockTransfers();
  const schedule = vi.spyOn($metrix, "schedule");
  press("Start test");
  await settled();
  assert.match(text(view().panel), /Preparing upload/);
  press("Cancel test");
  speed.scheduled(env);
  await settled();
  assert.deepEqual(schedule.mock.calls, [[1000], [null]]);
  assert.ok(!fetch.mock.calls.some(([input]) => requestURL(input).includes("__up")));
  assert.equal(localStorage.getItem("speedtest:state:v2"), null);
});

test("failed persistence does not report completion, play sound or discard saved history", async () => {
  const key = "speedtest:state:v2";
  const run = { t: 123, down: 120, up: 30, ping: 8, jitter: 2 };
  const saved = JSON.stringify({ ...run, updatedAt: run.t, history: [run] });
  localStorage.setItem(key, saved);
  vi.spyOn(localStorage, "setItem").mockImplementation(() => {
    throw new Error("quota exceeded");
  });
  const beep = vi.spyOn($metrix, "beep");
  mockTransfers();
  press("Test again");
  await settled();
  speed.scheduled({ inputs: { lang: "en", sound: true } });
  await settled();
  assert.match(text(view().panel), /Could not save test result/);
  assert.equal(beep.mock.calls.length, 0);
  press("Local history");
  press("Clear");
  const confirm = nodes(view().panel).find((n) => n.type === "AlertDialog")!.props!;
  (confirm.onAction as (index: number) => void)(1);
  assert.equal(
    nodes(view().panel).find((n) => n.type === "Toast")?.props?.title,
    "Could not clear history",
  );
  assert.equal(localStorage.getItem(key), saved);
});

test("an unavailable scheduler returns to retry instead of leaving upload pending", async () => {
  mockTransfers();
  vi.spyOn($metrix, "schedule").mockImplementation(() => {
    throw new Error("sandbox unavailable");
  });
  press("Start test");
  await settled();
  assert.match(text(view().panel), /Could not start upload/);
  assert.ok(find(view().panel, "Start test"));
});

test("a missing sound device cannot turn a saved measurement into a failed test", async () => {
  mockTransfers();
  vi.spyOn($metrix, "beep").mockImplementation(() => {
    throw new Error("no device");
  });
  press("Start test");
  await settled();
  speed.scheduled({ inputs: { lang: "en", sound: true } });
  await settled();
  assert.equal(view().tray.error, "");
  assert.match(text(view().panel), /Local history · 1/);
});
