# Speedtest Design

The native panel follows [Tasteboard #03, SpaceX Telemetry](https://artifact.cafe/a/spacex-telemetry-tasteboard-xhr9m6). Use a 400 px panel with an uppercase system sans heading and monospaced measurements. Keep controls square and invert the primary action. Use #38bdf8 for the trace and time on black and #006b99 on white.

Use a transparent host for the default flyout and the frameless window. Draw a square 1 px outline in the same color as the grid rules, with 17 px of padding inside it. Let the window follow the panel height as results and history expand. Keep the native hover controls for pinning and closing.

Keep an 18 px inset including the border, 16 px between major sections, and 8 px between an action and its note. Display failures inline. Reserve hover details for sample values and the menu bar summary.

Plot one direction at a time above the readings. Hide the chart until two samples are available. During the upload handoff, keep the completed download plot labeled until the upload trace can replace it. Offer a direction switch only when both traces are available. A trace covers ten seconds. For older timestamp-only traces, measure from the first sample of each direction. Compare each speed with the preceding completed run in Mbps, including when the previous reading was zero. Keep latency and jitter below the speeds.

Start a measurement only on explicit action and keep the data-use warning near the button. Show the current stage during the test. Switching recorded traces never starts a transfer. Cancellation and failure retain the last complete result. Only a completed test updates the widget and triggers the optional sound. Collapse local history by default and confirm before clearing it.
