interface IdleTimerOptions {
  idleSeconds: number;
  warningSeconds?: number;
  onWarning: () => void;
  onTimeout: () => void;
}

export class IdleTimer {
  private readonly idleMs: number;
  private readonly warningMs: number;
  private readonly onWarning: () => void;
  private readonly onTimeout: () => void;
  private idleHandle: ReturnType<typeof setTimeout> | null = null;
  private warningHandle: ReturnType<typeof setTimeout> | null = null;

  constructor(options: IdleTimerOptions) {
    this.idleMs = options.idleSeconds * 1000;
    this.warningMs = (options.warningSeconds ?? 10) * 1000;
    this.onWarning = options.onWarning;
    this.onTimeout = options.onTimeout;
  }

  start(): void {
    this.reset();
  }

  reset(): void {
    this.clear();
    this.idleHandle = setTimeout(() => {
      this.onWarning();
      this.warningHandle = setTimeout(() => {
        this.onTimeout();
      }, this.warningMs);
    }, this.idleMs);
  }

  stop(): void {
    this.clear();
  }

  private clear(): void {
    if (this.idleHandle) {
      clearTimeout(this.idleHandle);
      this.idleHandle = null;
    }

    if (this.warningHandle) {
      clearTimeout(this.warningHandle);
      this.warningHandle = null;
    }
  }
}
