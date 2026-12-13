import type { IMetrics } from '../../application/ports/aspects';

export interface MetricSummary {
  readonly calls: number;
  readonly failures: number;
  readonly avgMs: number;
  readonly maxMs: number;
}

/** Keeps per-use-case timings in memory; a debug screen or a test can read `summary()`. */
export class InMemoryMetrics implements IMetrics {
  private readonly data = new Map<string, { calls: number; failures: number; total: number; max: number }>();

  record(useCase: string, durationMs: number, ok: boolean): void {
    const d = this.data.get(useCase) ?? { calls: 0, failures: 0, total: 0, max: 0 };
    d.calls++;
    if (!ok) d.failures++;
    d.total += durationMs;
    d.max = Math.max(d.max, durationMs);
    this.data.set(useCase, d);
  }

  summary(): Readonly<Record<string, MetricSummary>> {
    return Object.fromEntries(
      [...this.data].map(([k, d]) => [k, { calls: d.calls, failures: d.failures, avgMs: d.total / d.calls, maxMs: d.max }]),
    );
  }
}
