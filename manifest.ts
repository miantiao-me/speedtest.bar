import { languageInput, type BarManifest } from "./src/shared/manifest.ts";

const manifest: BarManifest = {
  id: "speedtest",
  title: "Speedtest",
  version: "0.3.1",
  minAppVersion: "0.4.7",
  description: "Minimal Cloudflare speed test",
  locales: { "zh-Hans": { description: "使用 Cloudflare 测试网速" } },
  icon: "ri:speed-up-line",
  category: "network",
  refresh: "0",
  material: "transparent",
  openMode: "window",
  windowStyle: "frameless",
  widget: true,
  homepage: "https://github.com/miantiao-me/speedtest.bar",
  license: "Apache-2.0",
  permissions: {
    network: ["https://speed.cloudflare.com", "https://esm.sh"],
  },
  inputs: [
    languageInput,
    {
      name: "sound",
      type: "bool",
      label: "Completion sound",
      default: false,
      help: "Play a system sound when a run finishes",
      zh: { label: "完成提示音", help: "测速完成后播放系统提示音" },
    },
  ],
  apis: ["app", "localStorage", "clipboard", "share", "match-media"],
  docs: `speedtest.bar

Test your connection to Cloudflare. Data use grows with connection speed.

Usage
- Nothing runs until you press Start, so it never spends data in the background.
- Each run uses 10 seconds of 4-stream download plus 10 seconds of upload.
- Cancel anytime; copy the result. The last 20 runs are kept locally and can be cleared.
- Enable Completion sound in settings for a chime after a run finishes (off by default).

Method
- Latency: median time to first byte over 5 small requests; jitter is their range.
- Download: 10 seconds of four parallel streams.
- Upload: 10 seconds of four parallel 1 MB streams.
- Values are Mbps and depend on your network and nearest Cloudflare edge.`,
  docsLocales: {
    "zh-Hans": `speedtest.bar · 极简测速

测量到 Cloudflare 的延迟和上下行速率。网速越快，消耗的流量越多。

使用
- 点“开始测速”才会跑，不会自动消耗流量。
- 单次约 10 秒下行 + 10 秒上行（4 并发），请留意流量。
- 测试中可随时取消；结果可复制，最近 20 次保留在本地，可清空。
- 可在设置里开启完成提示音，默认关闭。

口径
- 延迟：5 次小请求的首字节时间，取中位数；抖动为样本极差。
- 下行：4 路并发持续 10 秒的平均吞吐。
- 上行：4 路并发（1 MB 分块）持续 10 秒的平均吞吐。
- 单位 Mbps；实际速度取决于当前网络与 Cloudflare 就近节点。`,
  },
};

export default manifest;
