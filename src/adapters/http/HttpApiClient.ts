import { ApplicationError } from '../../application/ApplicationError';
import type {
  GetLeaderboardRequest,
  IApiClient,
  IHttpTransport,
  ISession,
  RemoteAuthResponse,
  RemoteLeaderboardEntry,
  RemoteLeaderboardResponse,
  RemoteLevelListResponse,
  RemoteProgress,
  RemoteProgressPayload,
  SubmitScoreRequest,
} from '../../application/ports';
import type { GameId } from '../../domain/IVariantFactory';

function mapErrorStatus(status: number): string {
  switch (status) {
    case 400:
      return 'api.validationError';
    case 401:
      return 'api.unauthorized';
    case 403:
      return 'api.forbidden';
    case 404:
      return 'api.notFound';
    case 409:
      return 'api.conflict';
    default:
      return 'api.serverError';
  }
}

/**
 * Adapter implementing IApiClient against the frozen hexablock-suite-api REST contract.
 * Framework-free: HTTP execution is delegated to IHttpTransport (DIP).
 */
export class HttpApiClient implements IApiClient {
  private readonly getBaseUrl: () => string;

  constructor(
    baseUrl: string | (() => string),
    private readonly transport: IHttpTransport,
    private readonly session: ISession,
  ) {
    this.getBaseUrl =
      typeof baseUrl === 'function'
        ? () => baseUrl().replace(/\/+$/, '')
        : () => baseUrl.replace(/\/+$/, '');
  }

  register(
    email: string,
    password: string,
    username?: string,
  ): Promise<RemoteAuthResponse> {
    const trimmed = username?.trim();
    return this.request<RemoteAuthResponse>('POST', '/auth/register', {
      body: {
        email,
        password,
        ...(trimmed !== undefined && trimmed.length > 0
          ? { username: trimmed }
          : {}),
      },
      auth: false,
    });
  }

  login(email: string, password: string): Promise<RemoteAuthResponse> {
    return this.request<RemoteAuthResponse>('POST', '/auth/login', {
      body: { email, password },
      auth: false,
    });
  }

  async getProgress(gameId: GameId): Promise<RemoteProgress | undefined> {
    const response = await this.transport.send({
      method: 'GET',
      url: `${this.getBaseUrl()}/progress/${encodeURIComponent(gameId)}`,
      headers: this.buildHeaders(true, false),
    });
    if (response.status === 404) return undefined;
    if (response.status < 200 || response.status >= 300) {
      throw new ApplicationError(mapErrorStatus(response.status));
    }
    return response.body as RemoteProgress;
  }

  syncProgress(
    gameId: GameId,
    payload: RemoteProgressPayload,
  ): Promise<RemoteProgress> {
    return this.request<RemoteProgress>(
      'PUT',
      `/progress/${encodeURIComponent(gameId)}`,
      { body: payload, auth: true },
    );
  }

  submitScore(request: SubmitScoreRequest): Promise<RemoteLeaderboardEntry> {
    return this.request<RemoteLeaderboardEntry>('POST', '/scores', {
      body: {
        gameId: request.gameId,
        ...(request.levelId !== undefined ? { levelId: request.levelId } : {}),
        score: request.score,
      },
      auth: true,
    });
  }

  getLeaderboard(
    request: GetLeaderboardRequest,
  ): Promise<RemoteLeaderboardResponse> {
    const params: string[] = [`gameId=${encodeURIComponent(request.gameId)}`];
    if (request.levelId !== undefined && request.levelId.trim().length > 0) {
      params.push(`levelId=${encodeURIComponent(request.levelId.trim())}`);
    }
    if (request.limit !== undefined) {
      params.push(`limit=${encodeURIComponent(String(request.limit))}`);
    }
    return this.request<RemoteLeaderboardResponse>(
      'GET',
      `/leaderboard?${params.join('&')}`,
      { auth: false },
    );
  }

  listLevels(gameId: GameId): Promise<RemoteLevelListResponse> {
    return this.request<RemoteLevelListResponse>(
      'GET',
      `/levels?gameId=${encodeURIComponent(gameId)}`,
      { auth: false },
    );
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    options: { readonly body?: unknown; readonly auth: boolean },
  ): Promise<T> {
    const hasBody = options.body !== undefined;
    const response = await this.transport.send({
      method,
      url: `${this.getBaseUrl()}${path}`,
      headers: this.buildHeaders(options.auth, hasBody),
      ...(hasBody ? { body: JSON.stringify(options.body) } : {}),
    });

    if (response.status < 200 || response.status >= 300) {
      throw new ApplicationError(mapErrorStatus(response.status));
    }
    return response.body as T;
  }

  private buildHeaders(
    auth: boolean,
    hasJsonBody: boolean,
  ): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (hasJsonBody) {
      headers['Content-Type'] = 'application/json';
    }
    if (auth) {
      const token = this.session.token();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
    return headers;
  }
}
