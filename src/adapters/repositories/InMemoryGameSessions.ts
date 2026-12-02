import { ApplicationError } from '../../application/ApplicationError';
import type { GameSession, IGameSessions } from '../../application/ports';

/** Running games live only in memory: progress is persisted separately (DATA-01). */
export class InMemoryGameSessions implements IGameSessions {
  private readonly sessions = new Map<string, GameSession>();

  save(session: GameSession): void {
    this.sessions.set(session.id, session);
  }

  get(id: string): GameSession {
    const session = this.sessions.get(id);
    if (session === undefined) throw new ApplicationError('session.notFound');
    return session;
  }

  remove(id: string): void {
    this.sessions.delete(id);
  }
}
