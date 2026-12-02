/** Ports used only by the aspects (AOP-01). Implemented in infrastructure, wired in src/main. */

export interface IMetrics {
  /** Duration of one use-case call, in milliseconds. */
  record(useCase: string, durationMs: number, ok: boolean): void;
}

export interface IDelay {
  wait(ms: number): Promise<void>;
}
