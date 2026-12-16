export interface Run {
  t: number;
  ping: number | null;
  jitter: number | null;
  down: number | null;
  up: number | null;
}

export interface SpeedState extends Run {
  updatedAt: number;
  history: Run[];
  trace?: LiveSample[];
}

export interface LiveSample {
  seconds?: number;
  t: number;
  down?: number;
  up?: number;
}

const CACHE_KEY = "speedtest:state:v2";
function emptyState(): SpeedState {
  return {
    t: 0,
    updatedAt: 0,
    ping: null,
    jitter: null,
    down: null,
    up: null,
    history: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function isValidRun(value: unknown): value is Run {
  if (!isRecord(value)) return false;
  return (
    isFiniteNumber(value.t) &&
    isNullableNumber(value.ping) &&
    isNullableNumber(value.jitter) &&
    isNullableNumber(value.down) &&
    isNullableNumber(value.up)
  );
}

function isValidSample(value: unknown): value is LiveSample {
  if (!isRecord(value)) return false;
  return (
    isFiniteNumber(value.t) &&
    (value.seconds === undefined || isFiniteNumber(value.seconds)) &&
    (value.down === undefined || isFiniteNumber(value.down)) &&
    (value.up === undefined || isFiniteNumber(value.up))
  );
}

export function readState(): SpeedState {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return emptyState();
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isValidRun(parsed) || !isFiniteNumber(parsed.updatedAt)) {
      return emptyState();
    }
    if (!Array.isArray(parsed.history) || !parsed.history.every(isValidRun)) {
      return emptyState();
    }
    if (
      parsed.trace !== undefined &&
      (!Array.isArray(parsed.trace) || !parsed.trace.every(isValidSample))
    ) {
      return emptyState();
    }
    return {
      t: parsed.t,
      updatedAt: parsed.updatedAt,
      ping: parsed.ping,
      jitter: parsed.jitter,
      down: parsed.down,
      up: parsed.up,
      history: parsed.history,
      ...(parsed.trace ? { trace: parsed.trace } : {}),
    };
  } catch {
    return emptyState();
  }
}

function saveState(state: SpeedState): boolean {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearHistory(): boolean {
  return saveState(emptyState());
}

export function saveRun(run: Run, trace: LiveSample[]): boolean {
  return saveState({
    ...run,
    updatedAt: run.t,
    history: [...readState().history, run].slice(-20),
    trace: trace.slice(-80),
  });
}
