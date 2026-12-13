import type { ILogger } from '../../application/ports';

/** Development logger. Pass `enabled: false` in release builds to keep the console quiet. */
export class ConsoleLogger implements ILogger {
  constructor(
    private readonly enabled = true,
    private readonly sink: Pick<Console, 'info' | 'error'> = console,
  ) {}

  info(message: string, data?: unknown): void {
    if (this.enabled) this.sink.info(`[hexablock] ${message}`, data ?? '');
  }

  error(message: string, error?: unknown): void {
    if (this.enabled) this.sink.error(`[hexablock] ${message}`, error ?? '');
  }
}
