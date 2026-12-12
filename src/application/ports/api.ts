import type { GameId, LevelDefinition } from '../../domain/IVariantFactory';

export interface RemoteUser {
  readonly id: string;
  readonly email: string;
  readonly username?: string;
  readonly role: 'player' | 'admin';
  readonly createdAt: string;
}

export interface RemoteAuthResponse {
  readonly accessToken: string;
  readonly user: RemoteUser;
}

export interface RemoteLevelProgress {
  readonly levelId: string;
  readonly completed: boolean;
  readonly stars: number;
  readonly bestScore: number;
}

export interface RemoteProgressPayload {
  readonly highScore: number;
  readonly levels: readonly RemoteLevelProgress[];
}

export interface RemoteProgress extends RemoteProgressPayload {
  readonly userId: string;
  readonly gameId: GameId;
  readonly updatedAt: string;
}

export interface RemoteLeaderboardEntry {
  readonly userId: string;
  readonly username?: string;
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly score: number;
  readonly achievedAt: string;
}

export interface RemoteLeaderboardResponse {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly limit: number;
  readonly entries: readonly RemoteLeaderboardEntry[];
}

export interface SubmitScoreRequest {
  readonly gameId: GameId;
  readonly levelId?: string;
  readonly score: number;
}

export interface GetLeaderboardRequest {
  readonly gameId: GameId;
  readonly levelId?: string;
  readonly limit?: number;
}

export interface RemoteLevelListResponse {
  readonly gameId: GameId;
  readonly levels: readonly LevelDefinition<unknown>[];
}

/** Application port for communicating with hexablock-suite-api (DIP). */
export interface IApiClient {
  register(
    email: string,
    password: string,
    username?: string,
  ): Promise<RemoteAuthResponse>;
  login(email: string, password: string): Promise<RemoteAuthResponse>;
  getProgress(gameId: GameId): Promise<RemoteProgress | undefined>;
  syncProgress(
    gameId: GameId,
    payload: RemoteProgressPayload,
  ): Promise<RemoteProgress>;
  submitScore(request: SubmitScoreRequest): Promise<RemoteLeaderboardEntry>;
  getLeaderboard(
    request: GetLeaderboardRequest,
  ): Promise<RemoteLeaderboardResponse>;
  listLevels?(gameId: GameId): Promise<RemoteLevelListResponse>;
}

/** Application port for secure JWT persistence (implemented via expo-secure-store in Layer 4). */
export interface ITokenStore {
  load(): Promise<string | undefined>;
  save(token: string): Promise<void>;
  clear(): Promise<void>;
}

/** Transport port used by HttpApiClient so Layer 3 never depends on global fetch directly. */
export interface HttpRequest {
  readonly method: 'GET' | 'POST' | 'PUT';
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
}

export interface HttpResponse {
  readonly status: number;
  readonly body: unknown;
}

export interface IHttpTransport {
  send(request: HttpRequest): Promise<HttpResponse>;
}
