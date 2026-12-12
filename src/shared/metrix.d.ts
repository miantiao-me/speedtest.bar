declare const $metrix: {
  caniuse(name: string): Promise<boolean>;
  system(command: "app.locale"): Promise<string>;
  invalidate(): void;
  schedule(delayMs: number | null): void;
  beep(): void;
  log(message: string): void;
};

interface Navigator {
  clipboard: {
    writeText(text: string): Promise<void>;
  };
}
