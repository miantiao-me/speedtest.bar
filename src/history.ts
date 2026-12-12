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
const EMPTY: SpeedState = {
  t: 0,
  updatedAt: 0,
  ping: null,
  jitter: null,
  down: null,
  up: null,
  history: [],
};

export function readState(): SpeedState {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) ?? EMPTY) : EMPTY;
  } catch {
    return EMPTY;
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
  return saveState(EMPTY);
}

export function saveRun(run: Run, trace: LiveSample[]): boolean {
  return saveState({
    ...run,
    updatedAt: run.t,
    history: [...readState().history, run].slice(-20),
    trace: trace.slice(-80),
  });
}
