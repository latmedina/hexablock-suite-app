import type { IClock } from '../../application/ports';

export class SystemClock implements IClock {
  now(): number {
    return Date.now();
  }
}
