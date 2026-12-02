import type { IClock } from '../../domain/time/IClock';

export class SystemClock implements IClock {
  now(): number {
    return Date.now();
  }
}
