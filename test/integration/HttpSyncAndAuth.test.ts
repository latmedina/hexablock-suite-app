import { HttpSyncAndAuthTestAPI } from '../support/builders/HttpSyncAndAuthTestAPI';
import { SyncMother } from '../support/mothers/SyncMother';

describe('HTTP API client, JWT session, authorization aspect and sync (SYNC-01 / #52)', () => {
  it('should_preserve_offline_and_server_maximum_marks_when_syncing_progress_after_offline_play', async () => {
    // Arrange
    const api = await new HttpSyncAndAuthTestAPI()
      .givenRemoteProgress(SyncMother.remoteFitProgress())
      .givenOfflineProgress(SyncMother.offlineFitSnapshots());
    await api.givenLoggedInPlayer();

    // Act
    await api.whenSyncingProgress('hexa-fit');

    // Assert
    api.thenSyncedHighScoreShouldBe(1400);
    await api.thenLocalProgressShouldContain({ gameId: 'hexa-fit', score: 1400 });
    await api.thenLocalProgressShouldContain({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      score: 980,
      stars: 3,
    });
    await api.thenLocalProgressShouldContain({
      gameId: 'hexa-fit',
      levelId: 'fit-02',
      score: 700,
      stars: 1,
    });
    await api.thenLocalProgressShouldContain({
      gameId: 'hexa-fit',
      levelId: 'fit-03',
      score: 850,
      stars: 2,
    });
  });

  it('should_reject_protected_use_case_with_auth_required_when_session_is_not_authenticated', async () => {
    // Arrange
    const api = new HttpSyncAndAuthTestAPI();

    // Act
    await api.whenSubmittingScore(SyncMother.scoreSubmission('hexa-lines', 500));

    // Assert
    api
      .thenItShouldFailWithAuthRequired()
      .thenNoNetworkRequestsShouldHaveBeenSent();
  });

  it('should_not_mix_games_or_levels_when_submitting_and_querying_leaderboard', async () => {
    // Arrange
    const api = await new HttpSyncAndAuthTestAPI().givenAuthenticatedToken();
    await api.givenSubmittedScores([
      SyncMother.scoreSubmission('hexa-lines', 3440),
      SyncMother.scoreSubmission('hexa-sort', 420, 'sort-01'),
      SyncMother.scoreSubmission('hexa-sort', 910, 'sort-02'),
    ]);

    // Act & Assert
    await api.whenFetchingLeaderboard('hexa-lines');
    api.thenLeaderboardScoresShouldBe([3440]);

    await api.whenFetchingLeaderboard('hexa-sort', 'sort-01');
    api.thenLeaderboardScoresShouldBe([420]);

    await api.whenFetchingLeaderboard('hexa-sort');
    api.thenLeaderboardScoresShouldBe([]);
  });

  it('should_persist_and_restore_jwt_token_when_using_secure_token_store', async () => {
    // Arrange
    const api = new HttpSyncAndAuthTestAPI();

    // Act
    await api.whenPersistingAndRestoringToken('jwt-persisted');

    // Assert
    api.thenRestoredSessionShouldHoldToken('jwt-persisted');
  });
});
