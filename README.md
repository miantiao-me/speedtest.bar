English | [简体中文](README.zh-CN.md)

# Speedtest for Metrix.Bar

Test your connection to Cloudflare from the menu bar. Watch download and upload speeds change during a test, compare them with your previous result, and keep the latest readings on your desktop.

[Download speedtest.bar](dist/speedtest.bar?raw=1) · [Get Metrix.Bar](https://metrix.bar/)

| Speed test                                                                                                                                                                                                                     | Large widget                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/en-panel-dark.webp"><img src="docs/en-panel-light.webp" alt="Download speed over ten seconds, with upload speed, latency and jitter" width="400"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/en-widget-dark.webp"><img src="docs/en-widget-light.webp" alt="Latest result, download speed trend and five recent tests" width="360"></picture> |

## Run your first test

Import the downloaded `speedtest.bar` file into Metrix.Bar. No account or API key is required.

**Check your data allowance first.** At 100 Mbps, the download alone uses about 125 MB in 10 seconds. Uploads use additional data. Faster connections use more.

1. Choose **Start test** in the panel or menu bar menu. Tests only run when you start them.
2. The dashboard checks latency, then downloads for 10 seconds and uploads for 10 seconds. Each direction uses four parallel transfers.
3. Choose **Cancel test** to stop early. If you cancel or the test fails, the last completed result stays on screen and in the widget.

In dashboard settings, turn on **Completion sound** for a chime after a successful test. It is off by default. **Language** follows Metrix.Bar unless you choose English or Simplified Chinese. If you change the app language, restart Metrix.Bar to update the dashboard.

## Read and share results

The frameless window stays available while you switch apps. Drag the copy icon to a text field to insert a completed report. On supported systems, the share icon opens the system share sheet.

- **Download and upload** show average speeds in Mbps. The number below each speed is the change in Mbps since your previous completed test. Switch between the two charts to inspect the latest run without starting another transfer.
- **Latency** is the median time to first byte across successful responses from five small requests. **Jitter** is the difference between the slowest and fastest response, in milliseconds.
- **Copy result** copies both speeds, latency, jitter and the test time as plain text. Expand **Local history** to see the five most recent results. Choose **Clear** and confirm to remove all saved results and the chart.

The test measures the route from this device to Cloudflare. Wi-Fi, a VPN or a proxy can affect the result. To compare two networks, run a test on each using the same device.

## Privacy and permissions

The dashboard exchanges test data with `speed.cloudflare.com` and loads a calculation library from `esm.sh`. Uploads use generated data. The dashboard does not read your files.

Up to 20 completed results and the latest speed chart are stored on this device. The dashboard writes to the clipboard when you copy a result and plays a system sound only if you enable it.

## License

[Apache-2.0](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.txt)
