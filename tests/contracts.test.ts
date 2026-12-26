import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import manifest from "../manifest.ts";
import { readState } from "../src/history.ts";
import { createDashboard } from "../src/index.ts";
import { measureRate } from "../src/measurement.ts";
import { formatMbps, when } from "../src/shared/format.ts";
import { stopThemeWatch, type VNode } from "../src/shared/kit.ts";
import { renderBar } from "../src/shared/manifest.ts";
import { click, find, host, nodes, requestURL, settled, text } from "./helpers.ts";

const CACHE_KEY = "speedtest:state:v2";
const NATIVE_CONTROLS = new Set(["Button", "TextInput", "Select", "Segmented", "Dialog", "Toast"]);
const LABELED_CONTROLS = new Set([
  "ButtonBase",
  "SegmentedBase",
  "SelectBase",
  "TextInputBase",
  "Progress",
  "Chart",
]);
const FOCUSABLE_PARTS = new Set(["segment", "trigger", "closeButton"]);

function visibleTextOf(node: VNode): string {
  return nodes(node)
    .map((child) =>
      child.type === "Text" && typeof child.props?.text === "string" ? child.props.text : "",
    )
    .filter(Boolean)
    .join(" ")
    .trim();
}

function assertUiContracts(tree: VNode, context: string) {
  assert.equal(tree.type, "Themed", `${context}: root must be Themed`);
  const rootTw = typeof tree.props?.tw === "string" ? tree.props.tw : "";
  assert.match(rootTw, /bg-\[#[0-9a-f]{6}\]/i, `${context}: root must carry background`);
  assert.match(rootTw, /border-\[#[0-9a-f]{6}\]/i, `${context}: root must carry border`);
  const inner = (tree.children ?? []).find(
    (child): child is VNode =>
      typeof child === "object" && child !== null && child.type === "Column",
  );
  assert.equal(inner?.props?.safeArea, true, `${context}: inner Column must own safeArea`);

  for (const node of nodes(tree)) {
    assert.ok(!NATIVE_CONTROLS.has(node.type), `${context}: native control ${node.type}`);
    const props = node.props ?? {};
    const tw = typeof props.tw === "string" ? props.tw : "";
    const size = tw.match(/text-\[([\d.]+)px\]/)?.[1];
    if (size) assert.ok(Number(size) >= 11, `${context}: undersized text ${String(props.text)}`);
    assert.ok(
      !/\btext-textMuted\b/.test(tw),
      `${context}: unstyled text-textMuted in ${node.type}`,
    );

    if (LABELED_CONTROLS.has(node.type)) {
      assert.equal(
        typeof props.label === "string" && props.label.trim().length > 0,
        true,
        `${context}: ${node.type} missing label`,
      );
    }

    const isFocusable =
      node.type === "ButtonBase" ||
      node.type === "TextInputBase" ||
      (node.type === "Part" && typeof props.name === "string" && FOCUSABLE_PARTS.has(props.name));
    if (isFocusable) {
      assert.equal(
        typeof props.focusRingColor === "string" && props.focusRingColor.length > 0,
        true,
        `${context}: ${node.type} missing focusRingColor`,
      );
    }

    if (props.disabled === true) {
      assert.ok(!/\b(?:hover|active):/.test(tw), `${context}: disabled node has hover/active`);
      assert.equal(props.hover, undefined, `${context}: disabled node has hover prop`);
      assert.equal(props.pressed, undefined, `${context}: disabled node has pressed prop`);
      assert.equal(props.onClick, undefined, `${context}: disabled node keeps onClick`);
    }

    if (typeof props.tooltip === "string") {
      if (node.type === "Text" && props.text === props.tooltip) {
        assert.fail(`${context}: Text repeats exact text as tooltip: ${props.tooltip}`);
      }
      if (node.type === "ButtonBase") {
        const innerText = visibleTextOf(node);
        if (innerText && innerText === props.tooltip) {
          assert.fail(`${context}: ButtonBase repeats visible text as tooltip: ${innerText}`);
        }
      }
    }
  }
}

function assertWidgetStatic(widgetTree: VNode, context: string) {
  assert.ok(!text(widgetTree).includes("▰"), `${context}: widget must not use Unicode ▰`);
  const hasSvgIcon = nodes(widgetTree).some(
    (node) => node.type === "Icon" && typeof node.props?.svg === "string",
  );
  assert.equal(hasSvgIcon, true, `${context}: widget header must use inline SVG icon`);

  for (const node of nodes(widgetTree)) {
    if (node.type === "Chart") {
      assert.equal(
        typeof node.props?.label === "string" && node.props.label.length > 0,
        true,
        `${context}: widget Chart missing label`,
      );
    }
    for (const [key, value] of Object.entries(node.props ?? {})) {
      assert.notEqual(
        typeof value,
        "function",
        `${context}: widget node ${node.type} must not carry callback ${key}`,
      );
    }
  }
}

function createDarkMedia(initial: boolean) {
  let listener: (() => void) | null = null;
  let removed = 0;
  const query = {
    matches: initial,
    addEventListener(_type: "change", fn: () => void) {
      listener = fn;
    },
    removeEventListener(_type: "change", fn: () => void) {
      if (listener === fn) {
        listener = null;
        removed++;
      }
    },
  };
  return {
    matchMedia: () => query,
    setDark(next: boolean) {
      query.matches = next;
      listener?.();
    },
    get removed() {
      return removed;
    },
  };
}

const originalFetch = globalThis.fetch;
const originalMatchMedia = (globalThis as { matchMedia?: unknown }).matchMedia;

beforeEach(() => {
  stopThemeWatch();
  host();
});

afterEach(() => {
  stopThemeWatch();
  vi.useRealTimers();
  globalThis.fetch = originalFetch;
  if (originalMatchMedia === undefined) {
    delete (globalThis as { matchMedia?: unknown }).matchMedia;
  } else {
    (globalThis as { matchMedia?: unknown }).matchMedia = originalMatchMedia;
  }
  vi.unstubAllGlobals();
});

test("enforces UI contracts across initial, running, populated, error, confirm dialog, and toast states", async () => {
  vi.stubGlobal("navigator", {
    clipboard: { writeText: async () => {} },
    share: async () => {},
  });
  const dashboard = createDashboard();

  // Initial state: tray uses template monochrome icon
  const emptyEn = dashboard.render({ inputs: { lang: "en" } });
  assert.equal(emptyEn.tray.iconTemplate, true);
  assert.deepEqual(
    emptyEn.tray.menu.map((item) => item.id),
    ["toggle-test"],
  );
  assert.match(emptyEn.tray.menu[0].icon, /^ri:/);
  assertUiContracts(emptyEn.panel, "empty-en");
  assertUiContracts(dashboard.render({ inputs: { lang: "zh" } }).panel, "empty-zh");
  assertWidgetStatic(emptyEn.widget.small, "empty-small");
  assertWidgetStatic(emptyEn.widget.medium, "empty-medium");
  assertWidgetStatic(emptyEn.widget.large, "empty-large");

  // Populated state with positive/negative delta, trace, history, confirm dialog, and toast
  const run1 = { t: 1_700_000_000_000, ping: 12, jitter: 2, down: 100, up: 60 };
  const run2 = { t: 1_700_000_060_000, ping: 10, jitter: 1, down: 145.4, up: 48.2 };
  localStorage.setItem(
    CACHE_KEY,
    JSON.stringify({
      ...run2,
      updatedAt: run2.t,
      history: [run1, run2],
      trace: [
        { t: 1, seconds: 1, down: 120 },
        { t: 2, seconds: 5, down: 150 },
        { t: 3, seconds: 1, up: 45 },
        { t: 4, seconds: 5, up: 50 },
      ],
    }),
  );

  const populated = dashboard.render({ inputs: { lang: "en" } });
  assert.equal(populated.tray.iconTemplate, false);
  assert.deepEqual(
    populated.tray.menu.map((item) => item.id),
    ["toggle-test", "copy-result"],
  );
  assert.match(populated.tray.menu[1].icon, /^ri:/);
  assertUiContracts(populated.panel, "populated-en");

  // Positive/negative delta have distinct semantic colors
  const downDelta = nodes(populated.panel).find(
    (node) => node.type === "Text" && node.props?.text === "PREV +45.4",
  );
  const upDelta = nodes(populated.panel).find(
    (node) => node.type === "Text" && node.props?.text === "PREV -11.8",
  );
  assert.match(
    typeof downDelta?.props?.tw === "string" ? downDelta.props.tw : "",
    /text-\[#1e6b43\]/,
  );
  assert.match(typeof upDelta?.props?.tw === "string" ? upDelta.props.tw : "", /text-\[#b42318\]/);

  // Open history + confirm clear dialog: Cancel must have autoFocus: true
  click(find(populated.panel, "Local history"));
  click(find(dashboard.render({ inputs: { lang: "en" } }).panel, "Clear"));
  const confirmPanel = dashboard.render({ inputs: { lang: "en" } }).panel;
  assertUiContracts(confirmPanel, "confirm-dialog");
  assert.equal(find(confirmPanel, "Cancel").props?.autoFocus, true);
  click(find(confirmPanel, "Cancel"));

  // Copy result triggers styled ToastBase with focusRingColor on closeButton
  click(find(dashboard.render({ inputs: { lang: "en" } }).panel, "Copy result"));
  await settled();
  const withToast = dashboard.render({ inputs: { lang: "en" } }).panel;
  assertUiContracts(withToast, "with-toast");
  assert.ok(nodes(withToast).some((node) => node.type === "ToastBase"));

  // Failed test renders warning icon + error color + wrap: true
  globalThis.fetch = async () => {
    throw new Error("offline");
  };
  click(find(dashboard.render({ inputs: { lang: "en" } }).panel, "Test again"));
  const runningView = dashboard.render({ inputs: { lang: "en" } });
  assert.equal(runningView.tray.iconTemplate, false);
  assert.equal(runningView.tray.menu[0].id, emptyEn.tray.menu[0].id);
  assert.equal(runningView.tray.menu[0].icon, "ri:stop-circle-line");
  assertUiContracts(runningView.panel, "running-en");
  await settled();
  const failedPanel = dashboard.render({ inputs: { lang: "en" } }).panel;
  assertUiContracts(failedPanel, "failed-en");
  const errorText = nodes(failedPanel).find(
    (node) => node.type === "Text" && node.props?.text === "Latency test failed",
  );
  assert.equal(errorText?.props?.wrap, true);
  assert.match(
    typeof errorText?.props?.tw === "string" ? errorText.props.tw : "",
    /text-\[#b42318\]/,
  );
  assert.ok(
    nodes(failedPanel).some(
      (node) => node.type === "Icon" && node.props?.name === "ri:error-warning-line",
    ),
  );
});

test("supports light -> dark -> light roundtrip and cancels running test + matchMedia on lifecycle stop", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const media = createDarkMedia(false);
  let invalidations = 0;
  Object.assign(globalThis, { matchMedia: media.matchMedia });
  Object.assign($metrix, {
    invalidate: () => {
      invalidations++;
    },
  });

  const signals: AbortSignal[] = [];
  globalThis.fetch = (input, init) => {
    if (requestURL(input).includes("bytes=1&")) return Promise.resolve(new Response("x"));
    const signal = init!.signal!;
    signals.push(signal);
    return new Promise((_resolve, reject) =>
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true }),
    );
  };

  const dashboard = createDashboard();
  const light1 = dashboard.render({ inputs: { lang: "en" } }).panel;
  assert.equal(light1.props?.theme, "white");
  assert.match(String(light1.props?.tw), /bg-\[#faf9f7\]/);

  media.setDark(true);
  const dark = dashboard.render({ inputs: { lang: "en" } }).panel;
  assert.equal(dark.props?.theme, "vantablack");
  assert.match(String(dark.props?.tw), /bg-\[#000000\]/);
  assertUiContracts(dark, "dark-empty");
  const intro = nodes(dark).find((node) => node.props?.maxWidth === 364);
  assert.ok(intro);
  assert.match(visibleTextOf(intro), /Measure download.*Start test.*Data usage/);

  media.setDark(false);
  const light2 = dashboard.render({ inputs: { lang: "en" } }).panel;
  assert.equal(light2.props?.theme, "white");
  assert.equal(light2.props?.tw, light1.props?.tw);

  click(find(light2, "Start test"));
  await settled();
  assert.equal(signals.length, 4);

  const countBeforeStop = invalidations;
  await dashboard.event("lifecycle", { type: "stop" });
  await settled();
  assert.ok(signals.every((signal) => signal.aborted));
  assert.equal(vi.getTimerCount(), 0);
  assert.equal(media.removed, 1);

  media.setDark(true);
  assert.equal(invalidations, countBeforeStop + 1);
});

test("recovers cleanly from corrupted localStorage JSON and guards non-finite numbers", () => {
  for (const bad of [
    "{invalid",
    "null",
    "[]",
    "{}",
    JSON.stringify({
      t: 1,
      updatedAt: 1,
      ping: null,
      jitter: null,
      down: null,
      up: null,
      history: "bad",
    }),
    JSON.stringify({
      t: 1,
      updatedAt: 1,
      ping: null,
      jitter: null,
      down: null,
      up: null,
      history: [{ t: "bad", ping: 1, jitter: 1, down: 1, up: 1 }],
    }),
    JSON.stringify({
      t: 1,
      updatedAt: 1,
      ping: 1,
      jitter: 1,
      down: "100",
      up: 50,
      history: [],
    }),
    JSON.stringify({
      t: 1,
      updatedAt: 1,
      ping: 1,
      jitter: 1,
      down: 100,
      up: 50,
      history: [],
      trace: [{ t: "bad" }],
    }),
  ]) {
    localStorage.setItem(CACHE_KEY, bad);
    const state = readState();
    assert.equal(state.updatedAt, 0);
    assert.deepEqual(state.history, []);
  }

  assert.equal(formatMbps(Number.NaN), "—");
  assert.equal(formatMbps(Number.POSITIVE_INFINITY), "—");
  assert.equal(formatMbps(Number.NEGATIVE_INFINITY), "—");
  assert.equal(when(Number.NaN, "en"), "—");
  assert.equal(when(Number.POSITIVE_INFINITY, "zh"), "—");
});

test("backs off and trips circuit breaker on repeated 503 or offline failures", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response("unavailable", { status: 503 });
  };
  const controller = new AbortController();
  const outcome = measureRate("down", controller.signal, "en", () => {}).then(
    () => "unexpected",
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  await vi.advanceTimersByTimeAsync(2_000);
  const message = await outcome;
  assert.match(message, /Download failed/);
  assert.equal(calls, 12);
  assert.equal(vi.getTimerCount(), 0);
});

test("renders small, medium, large widgets with SVG icon, adaptive huge speed font and Windows swap", () => {
  const run1 = { t: 1_700_000_000_000, ping: 4, jitter: 1, down: 9800.5, up: 4200.2 };
  const run2 = { t: 1_700_000_060_000, ping: 3, jitter: 1, down: 12345.6, up: 8765.4 };
  localStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ ...run2, updatedAt: run2.t, history: [run1, run2] }),
  );
  Object.assign($metrix, { platform: "darwin" });
  const dashboard = createDashboard();
  const mac = dashboard.render({ inputs: { lang: "en" } }).widget;

  assertWidgetStatic(mac.small, "mac-small");
  assertWidgetStatic(mac.medium, "mac-medium");
  assertWidgetStatic(mac.large, "mac-large");

  // Small card shows Download + ↑ upload + Ping, no Jitter
  assert.match(text(mac.small), /12345\.6/);
  assert.ok(!text(mac.small).includes("Jitter"));
  // Medium card shows both Download and Upload + Jitter
  assert.match(text(mac.medium), /Download[\s\S]*Upload[\s\S]*Jitter/);
  // Large card adapts down fontSize for >= 10000 Mbps values
  const hero = nodes(mac.large).find(
    (node) => node.type === "Text" && node.props?.text === "↓ 12345.6",
  );
  assert.ok(typeof hero?.props?.fontSize === "number" && hero.props.fontSize <= 24);

  // Windows swaps wide small card and square medium card
  Object.assign($metrix, { platform: "windows" });
  const win = dashboard.render({ inputs: { lang: "en" } }).widget;
  assertWidgetStatic(win.small, "win-small");
  assertWidgetStatic(win.medium, "win-medium");
  assert.match(text(win.small), /Download[\s\S]*Upload[\s\S]*Jitter/);
  assert.ok(!text(win.medium).includes("Jitter"));
});

test("pre-warms language from navigator, invalidates on locale change, and renders valid manifest", async () => {
  vi.resetModules();
  vi.stubGlobal("navigator", {
    languages: ["zh-Hans-CN"],
    clipboard: { writeText: async () => {} },
  });
  let invalidations = 0;
  Object.assign($metrix, {
    invalidate: () => {
      invalidations++;
    },
    caniuse: async () => true,
    system: async () => "en-US",
  });

  const langMod = await import("../src/shared/lang.ts");
  assert.equal(langMod.langOf({ inputs: {} }), "zh");
  await langMod.initLanguage();
  assert.equal(langMod.langOf({ inputs: {} }), "en");
  assert.equal(invalidations, 1);

  const xml = renderBar(manifest, "export default {};");
  assert.match(xml, /min-app-version="0\.6\.0"/);
  assert.match(xml, /version="0\.3\.3"/);
  assert.ok(!/apis="[^"]*\b(?:shell|intl)\b/.test(xml));
  assert.match(xml, /Completion sound/);
  assert.ok(!xml.includes("upload uses the same window"));
  assert.ok(!xml.includes("上行同样 10 秒"));
});
