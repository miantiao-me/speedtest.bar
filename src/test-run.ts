import { measureLatency, measureRate, WINDOW_SECONDS } from "./measurement.ts";
import { saveRun, type LiveSample, type Run } from "./history.ts";
import { t, type Lang } from "./shared/lang.ts";

type Latency = Awaited<ReturnType<typeof measureLatency>>;

interface Session {
  controller: AbortController;
  lang: Lang;
  samples: LiveSample[];
}
type Transfer = { startedAt: number; rate: number | null };
type Active = Session &
  (
    | { stage: "ping" }
    | ({ stage: "down"; latency: Latency } & Transfer)
    | { stage: "prepareUpload"; latency: Latency; down: number }
    | ({ stage: "up"; latency: Latency; down: number } & Transfer)
  );
type Test = Active | { stage: "idle" | "cancelled" } | { stage: "failed"; message: string };

export class TestRun {
  private state: Test = { stage: "idle" };
  private sound = false;

  reset() {
    if (!("controller" in this.state)) this.state = { stage: "idle" };
  }

  async start(lang: Lang) {
    if ("controller" in this.state) return;
    const session: Session = { controller: new AbortController(), lang, samples: [] };
    this.state = { ...session, stage: "ping" };
    $metrix.invalidate();
    try {
      const latency = await measureLatency(session.controller.signal, lang);
      if (session.controller.signal.aborted) return;
      const down = await this.transfer({
        ...session,
        stage: "down",
        latency,
        startedAt: Date.now(),
        rate: null,
      });
      if (session.controller.signal.aborted) return;
      // Start upload in the next host callback to stay within the Worker deadline.
      this.state = { ...session, stage: "prepareUpload", latency, down };
      $metrix.schedule(1000);
      $metrix.invalidate();
    } catch (error) {
      this.fail(session, error);
    }
  }

  async scheduled(sound: boolean) {
    this.sound = sound;
    const session = this.state;
    if (session.stage !== "prepareUpload") return;
    try {
      const up = await this.transfer({
        ...session,
        stage: "up",
        startedAt: Date.now(),
        rate: null,
      });
      if (session.controller.signal.aborted) return;
      const run = { t: Date.now(), ...session.latency, down: session.down, up };
      if (!saveRun(run, session.samples)) {
        this.finish({
          stage: "failed",
          message: t(session.lang, "无法保存测速结果", "Could not save test result"),
        });
        return;
      }
    } catch (error) {
      this.fail(session, error);
      return;
    }
    this.finish({ stage: "idle" });
    if (this.sound) {
      try {
        $metrix.beep();
      } catch {
        $metrix.log("Completion sound unavailable");
      }
    }
  }

  cancel() {
    if (!("controller" in this.state)) return;
    this.state.controller.abort();
    this.finish({ stage: "cancelled" });
  }

  private transfer(current: Extract<Active, Transfer>) {
    this.state = current;
    $metrix.invalidate();
    const { stage, lang, controller, samples, startedAt } = current;
    return measureRate(stage, controller.signal, lang, (rate) => {
      current.rate = rate;
      const now = Date.now();
      samples.push({
        t: now,
        seconds: Math.min(WINDOW_SECONDS, (now - startedAt) / 1000),
        [stage]: rate,
      });
      $metrix.invalidate();
    });
  }

  private fail(session: Session, error: unknown) {
    if (session.controller.signal.aborted) return;
    this.finish({
      stage: "failed",
      message:
        this.state.stage === "prepareUpload"
          ? t(session.lang, "无法开始上行测速", "Could not start upload")
          : error instanceof Error
            ? error.message
            : t(session.lang, "测速失败", "Test failed"),
    });
  }

  private finish(state: Exclude<Test, Active>) {
    this.state = state;
    try {
      $metrix.schedule(null);
    } catch {
      // The host sandbox has no scheduler.
    }
    $metrix.invalidate();
  }

  snapshot(saved: Run) {
    const test = this.state;
    const running = "controller" in test;
    const shown: Run = running
      ? {
          t: Date.now(),
          ping: test.stage === "ping" ? null : test.latency.ping,
          jitter: test.stage === "ping" ? null : test.latency.jitter,
          down: test.stage === "down" ? test.rate : "down" in test ? test.down : null,
          up: test.stage === "up" ? test.rate : null,
        }
      : saved;
    return {
      stage: test.stage,
      running,
      shown,
      elapsed:
        "startedAt" in test
          ? Math.min(WINDOW_SECONDS, Math.floor((Date.now() - test.startedAt) / 1000))
          : 0,
      samples: running ? test.samples : [],
      error: test.stage === "failed" ? test.message : "",
    };
  }
}
