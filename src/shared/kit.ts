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
}

let darkQuery: DarkQuery | null | undefined;

export function prefersDark(): boolean {
  if (darkQuery === undefined) {
    const media = (globalThis as { matchMedia?: (query: string) => DarkQuery }).matchMedia;
    darkQuery = media ? media("(prefers-color-scheme: dark)") : null;
    darkQuery?.addEventListener?.("change", () => $metrix.invalidate());
  }
  return darkQuery?.matches ?? false;
}

const light = {
  paper: "#faf9f7",
  ink: "#07090c",
  muted: "#495668",
  field: "#f4f2ef",
  line: "#c5cbd3",
  accent: "#a43d00",
};
const dark = {
  paper: "#000000",
  ink: "#ffffff",
  muted: "#9aa0ad",
  field: "#0e0e0e",
  line: "#2e2e2e",
  accent: "#ff923e",
};

export function palette() {
  return prefersDark() ? dark : light;
}

export function panel(width: number, height: number, children: Child[]): VNode {
  const c = palette();
  return h(
    "Column",
    {
      preferredWidth: width,
      preferredHeight: height,
      resizable: false,
      safeArea: true,
      tw: `size-full border border-[${c.line}]`,
    },
    h(
      "Themed",
      {
        theme: prefersDark() ? "vantablack" : "white",
        tw: `size-full bg-[${c.paper}] text-[${c.ink}] p-[17px] font-mono tabular-nums`,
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
  labels: string[],
  value: number,
  onChange: (i: number) => void,
): VNode {
  const c = palette();
  return h(
    "SegmentedBase",
    { key, value, onChange },
    h(
      "Part",
      { name: "track", tw: "flex-row gap-1.5 h-7 shrink-0" },
      labels.map((label, index) =>
        h(
          "Part",
          {
            name: "segment",
            index,
            label,
            tw: actionStyle(index === value, true) + " px-2.5",
          },
          T(label, { tw: `text-[11px] font-medium text-[${index === value ? c.paper : c.muted}]` }),
        ),
      ),
    ),
  );
}
