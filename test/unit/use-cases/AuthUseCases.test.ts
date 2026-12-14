import { AuthUseCasesTestAPI } from '../../support/builders/AuthUseCasesTestAPI';
import { AuthUseCasesMother } from '../../support/mothers/AuthUseCasesMother';

describe('Auth & Remote-Level Refresh IUseCases (AOP-decorated)', () => {
  it('should_persist_session_sync_games_and_redact_credentials_when_login_succeeds', async () => {
    // Arrange
    const api = new AuthUseCasesTestAPI().givenApiAuthResponse(
      AuthUseCasesMother.authResponse(),
    );

    // Act
    await api.whenExecutingTracedLogin(AuthUseCasesMother.loginCommand());

    // Assert
    await api.thenSessionAndProfileShouldBePersisted({
      token: 'jwt-secret-token-xyz',
      email: 'player@hexablock.dev',
      username: 'player',
    });
    api
      .thenPostAuthSyncAndRefreshShouldHaveRun()
      .thenCredentialsShouldBeRedactedInLogs('Login');
  });

  it('should_keep_preferred_username_and_redact_credentials_when_register_succeeds', async () => {
    // Arrange
    const api = new AuthUseCasesTestAPI().givenApiAuthResponse(
      AuthUseCasesMother.authResponse({ email: 'newplayer@hexablock.dev' }),
    );

    // Act
    await api.whenExecutingTracedRegister(
      AuthUseCasesMother.registerCommand('HexaChamp'),
    );

    // Assert
    await api.thenSessionAndProfileShouldBePersisted({
      token: 'jwt-secret-token-xyz',
      email: 'newplayer@hexablock.dev',
      username: 'HexaChamp',
    });
    api
      .thenPostAuthSyncAndRefreshShouldHaveRun()
      .thenCredentialsShouldBeRedactedInLogs('Register');
  });

  it('should_retry_transient_errors_and_return_remote_levels_when_refreshing_levels', async () => {
    // Arrange
    const api = new AuthUseCasesTestAPI()
      .givenRemoteLevels('hexa-sort', [AuthUseCasesMother.remoteSortLevel()])
      .givenTransientRefreshFailures(1);

    // Act
    await api.whenExecutingResilientRefreshLevels();

    // Assert
    api.thenRemoteLevelsShouldBeReturnedAfterRetry('hexa-sort', 2);
  });
});
