# Speedtest Design

The native panel follows [Tasteboard #03, SpaceX Telemetry](https://artifact.cafe/a/spacex-telemetry-tasteboard-xhr9m6). Use a 400 px panel with an uppercase system sans heading and monospaced measurements. Keep controls square and invert the primary action. Use Cloudflare orange for the direction markers and rate history, adjusted to #ff923e on black and #a43d00 on warm white for contrast. Keep upload and download aligned across two columns. Separate report actions from the full-width test control so sharing availability never moves the primary action.

Default to a transparent, frameless window so the user can switch applications during a run. Draw a square 1 px outline in the same color as the grid rules, with 17 px of padding inside it. Let the window follow the panel height as results and history expand. Keep the native hover controls for pinning and closing.

Keep an 18 px inset including the border, 16 px between major sections, and 8 px between an action and its note. Display failures inline. Use tooltips for icon actions, sample values and the menu bar summary.

Plot one direction at a time below the readings. Reserve the plot height from the first latency probe through the upload handoff. Hide the chart until two samples are available. During the upload handoff, keep the completed download plot labeled until the upload trace can replace it. Offer a direction switch only when both traces are available. A trace covers ten seconds. For older timestamp-only traces, measure from the first sample of each direction. Compare each speed with the preceding completed run in Mbps, including when the previous reading was zero. Keep latency and jitter below the speeds.

Start a measurement only on explicit action and keep the data-use warning near the button. Show the current stage during the test. Switching recorded traces never starts a transfer. Cancellation and failure retain the last complete result. Only a completed test updates the widget and triggers the optional sound. Collapse local history by default and confirm before clearing it.

Use square 36 DIP actions throughout a test, with a fixed border that turns orange on keyboard focus. Keep the history and direction controls at 28 DIP. The trash icon opens a separate confirmation with Cancel first and an explicit Clear history action. Use inverse colors for transient feedback and retain keyboard dismissal.
