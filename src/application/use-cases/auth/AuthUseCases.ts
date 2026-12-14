import type { LevelDefinition } from '../../../domain/IVariantFactory';
import type {
  IApiClient,
  IKeyValueStorage,
  ILevelRepository,
  ISessionController,
  IVariantCatalog,
  RemoteUser,
} from '../../ports';
import type { IUseCase } from '../IUseCase';
import type { SyncProgressInput } from '../sync/SyncProgressUseCase';

export const AUTH_EMAIL_KEY = 'hexablock.auth.email.v1';
export const AUTH_USERNAME_KEY = 'hexablock.auth.username.v1';

export const deriveDisplayName = (email: string): string => {
  const local = email.split('@')[0]?.trim() ?? '';
  return local.length > 0 ? local : email;
};

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface RegisterInput {
  readonly email: string;
  readonly password: string;
  readonly username?: string;
}

export type RefreshRemoteLevelsInput = Record<string, never>;
export type ListLevelsInput = Record<string, never>;

export type RefreshedLevelsMap = Readonly<
  Record<string, readonly LevelDefinition<unknown>[]>
>;

/**
 * Lists offline-first level definitions for every registered variant through the level repository port.
 * Implements IUseCase so Composition Root aspects wrap level loading cleanly (avoiding UI -> Repository bypass).
 */
export class ListLevelsUseCase
  implements IUseCase<ListLevelsInput, RefreshedLevelsMap>
{
  constructor(
    private readonly catalog: Pick<IVariantCatalog, 'ids'>,
    private readonly levels: ILevelRepository<LevelDefinition<unknown>>,
  ) {}

  async execute(_input: ListLevelsInput): Promise<RefreshedLevelsMap> {
    const entries = await Promise.all(
      this.catalog.ids().map(async gameId => [gameId, await this.levels.list(gameId)] as const),
    );
    return Object.fromEntries(entries);
  }
}

/**
 * Refreshes remote level definitions for every registered variant (offline-first fallback).
 * Implements IUseCase so Composition Root aspects (logging, profiling, retry) wrap it cleanly.
 */
export class RefreshRemoteLevelsUseCase
  implements IUseCase<RefreshRemoteLevelsInput, RefreshedLevelsMap>
{
  constructor(
    private readonly catalog: Pick<IVariantCatalog, 'ids'>,
    private readonly levels: ILevelRepository<LevelDefinition<unknown>>,
  ) {}

  async execute(_input: RefreshRemoteLevelsInput): Promise<RefreshedLevelsMap> {
    const entries = await Promise.all(
      this.catalog.ids().map(async gameId => {
        const list =
          this.levels.refresh !== undefined
            ? await this.levels.refresh(gameId)
            : await this.levels.list(gameId);
        return [gameId, list] as const;
      }),
    );
    return Object.fromEntries(entries);
  }
}

const finalizeAuthSession = async (
  accessToken: string,
  user: RemoteUser,
  preferredUsername: string | undefined,
  session: Pick<ISessionController, 'setToken'>,
  storage: IKeyValueStorage,
  catalog: Pick<IVariantCatalog, 'ids'>,
  syncProgress: IUseCase<SyncProgressInput, unknown>,
  refreshLevels: IUseCase<RefreshRemoteLevelsInput, unknown>,
): Promise<RemoteUser> => {
  const displayName =
    user.username ?? preferredUsername?.trim() ?? deriveDisplayName(user.email);
  await session.setToken(accessToken);
  await storage.setItem(AUTH_EMAIL_KEY, user.email);
  await storage.setItem(AUTH_USERNAME_KEY, displayName);
  await Promise.allSettled([
    ...catalog.ids().map(gameId => syncProgress.execute({ gameId })),
    refreshLevels.execute({}),
  ]);
  return { ...user, username: displayName };
};

/**
 * Authenticates an existing player, stores the JWT session and profile metadata,
 * and triggers best-effort cloud sync + remote level refresh.
 * Wrapped with AOP logging/profiling in the Composition Root (credentials redacted).
 */
export class LoginUseCase implements IUseCase<LoginInput, RemoteUser> {
  constructor(
    private readonly api: Pick<IApiClient, 'login'>,
    private readonly session: Pick<ISessionController, 'setToken'>,
    private readonly storage: IKeyValueStorage,
    private readonly catalog: Pick<IVariantCatalog, 'ids'>,
    private readonly syncProgress: IUseCase<SyncProgressInput, unknown>,
    private readonly refreshLevels: IUseCase<RefreshRemoteLevelsInput, unknown>,
  ) {}

  async execute(input: LoginInput): Promise<RemoteUser> {
    const auth = await this.api.login(input.email, input.password);
    return finalizeAuthSession(
      auth.accessToken,
      auth.user,
      undefined,
      this.session,
      this.storage,
      this.catalog,
      this.syncProgress,
      this.refreshLevels,
    );
  }
}

/**
 * Registers a new player account, persists the JWT session and display name,
 * and triggers best-effort cloud sync + remote level refresh.
 * Wrapped with AOP logging/profiling in the Composition Root (credentials redacted).
 */
export class RegisterUseCase implements IUseCase<RegisterInput, RemoteUser> {
  constructor(
    private readonly api: Pick<IApiClient, 'register'>,
    private readonly session: Pick<ISessionController, 'setToken'>,
    private readonly storage: IKeyValueStorage,
    private readonly catalog: Pick<IVariantCatalog, 'ids'>,
    private readonly syncProgress: IUseCase<SyncProgressInput, unknown>,
    private readonly refreshLevels: IUseCase<RefreshRemoteLevelsInput, unknown>,
  ) {}

  async execute(input: RegisterInput): Promise<RemoteUser> {
    const auth = await this.api.register(
      input.email,
      input.password,
      input.username,
    );
    return finalizeAuthSession(
      auth.accessToken,
      auth.user,
      input.username,
      this.session,
      this.storage,
      this.catalog,
      this.syncProgress,
      this.refreshLevels,
    );
  }
}
