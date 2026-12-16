declare const $metrix: {
  readonly platform?: string;
  caniuse?: (name: string) => Promise<boolean>;
  system(command: "app.locale"): Promise<string>;
  invalidate(): void;
  schedule(delayMs: number | null): void;
  beep(): void;
  log(message: string): void;
};

interface Navigator {
  share?(data: { text: string }): Promise<void>;
  clipboard: {
    writeText(text: string): Promise<void>;
  };
  readonly language?: string;
  readonly languages?: readonly string[];
}
