export type Child = VNode | string | number | boolean | null | undefined;

export interface VNode {
  type: string;
  props?: Record<string, unknown>;
  key?: string;
  children?: Child[];
}

export function h(
  type: string,
  props?: Record<string, unknown> | null,
  ...children: (Child | Child[])[]
): VNode {
  return {
    type,
    props: props ?? {},
    children: children
      .flat()
      .filter((child): child is Child => child !== null && child !== undefined && child !== false),
  };
}

export function T(text: string, props: Record<string, unknown> = {}): VNode {
  return h("Text", { text, ...props });
}

interface DarkQuery {
  matches: boolean;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
}

let darkQuery: DarkQuery | null | undefined;
const onThemeChange = () => $metrix.invalidate();

export function prefersDark(): boolean {
  if (darkQuery === undefined) {
    const media = (globalThis as { matchMedia?: (query: string) => DarkQuery }).matchMedia;
    darkQuery = media ? media("(prefers-color-scheme: dark)") : null;
    darkQuery?.addEventListener?.("change", onThemeChange);
  }
  return darkQuery?.matches ?? false;
}

export function stopThemeWatch(): void {
  darkQuery?.removeEventListener?.("change", onThemeChange);
  darkQuery = undefined;
}

const light = {
  paper: "#faf9f7",
  ink: "#07090c",
  muted: "#495668",
  field: "#f4f2ef",
  line: "#c5cbd3",
  accent: "#a43d00",
  danger: "#b42318",
  positive: "#1e6b43",
};
const dark = {
  paper: "#000000",
  ink: "#ffffff",
  muted: "#9aa0ad",
  field: "#0e0e0e",
  line: "#2e2e2e",
  accent: "#ff923e",
  danger: "#ff847d",
  positive: "#6fd6a0",
};

export function palette() {
  return prefersDark() ? dark : light;
}

export function panel(width: number, height: number, children: Child[]): VNode {
  const c = palette();
  return h(
    "Themed",
    {
      theme: prefersDark() ? "vantablack" : "white",
      preferredWidth: width,
      preferredHeight: height,
      resizable: false,
      tw: `size-full min-w-0 min-h-0 border border-[${c.line}] bg-[${c.paper}] text-[${c.ink}] font-mono tabular-nums`,
    },
    h(
      "Column",
      {
        safeArea: true,
        tw: "size-full min-w-0 min-h-0 p-[17px]",
      },
      ...children,
    ),
  );
}

export function actionStyle(primary: boolean, compact = false): string {
  const c = palette();
  return `${compact ? "h-7" : "h-9"} items-center justify-center cursor-pointer border border-[${primary ? c.ink : c.line}] bg-[${primary ? c.ink : c.paper}] ${primary ? "hover:opacity-80" : "hover:bg-text/10"} active:opacity-70 focus-visible:border-[${c.accent}]`;
}

export function segments(
  key: string,
  label: string,
  labels: string[],
  value: number,
  onChange: (i: number) => void,
): VNode {
  const c = palette();
  return h(
    "SegmentedBase",
    { key, label, value, onChange },
    h(
      "Part",
      { name: "track", tw: "flex-row gap-1.5 h-7 shrink-0" },
      labels.map((itemLabel, index) =>
        h(
          "Part",
          {
            name: "segment",
            index,
            label: itemLabel,
            focusRingColor: c.accent,
            tw: actionStyle(index === value, true) + " px-2.5",
          },
          T(itemLabel, {
            tw: `text-[11px] font-medium text-[${index === value ? c.paper : c.muted}]`,
          }),
        ),
      ),
    ),
  );
}
