import { AspectsTestAPI } from '../../support/builders/AspectsTestAPI';
import {
  AspectMother,
  ExpectedAppError,
} from '../../support/mothers/AspectMother';

describe('aspects over IUseCase (AOP by design)', () => {
  it('should_log_input_output_and_duration_when_wrapped_use_case_succeeds', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenFlakyInner(0)
      .givenLoggedUseCase('ApplyMove');

    // Act
    await api.whenExecutedWith(AspectMother.command(7));

    // Assert
    api
      .thenOutputShouldBe('ok-7')
      .thenInfoLogsShouldBe(['→ ApplyMove', '← ApplyMove'], {
        ms: 5,
        output: 'ok-7',
      });
  });

  it('should_log_and_rethrow_when_wrapped_use_case_fails', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenFlakyInner(1, AspectMother.unexpectedNetworkError())
      .givenLoggedUseCase('SaveProgress');

    // Act
    await api.whenExecutedWith(AspectMother.command(1));

    // Assert
    api
      .thenItShouldFailWith(Error)
      .thenErrorLogsShouldBe(['✗ SaveProgress after 5 ms']);
  });

  it('should_hide_credentials_when_input_is_summarized', () => {
    // Arrange
    const api = new AspectsTestAPI();

    // Act
    api.whenSummarizing(AspectMother.sensitivePayload());

    // Assert
    api.thenSummaryShouldEqual({
      email: '***',
      password: '***',
      token: '***',
      gameId: 'hexa-fit',
      board: '{…}',
    });
  });

  it('should_record_duration_and_success_when_profiling_a_call', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenFlakyInner(0)
      .givenProfiledUseCase('StartGame');

    // Act
    await api.whenExecutedWith(AspectMother.command(1));

    // Assert
    api.thenMetricsShouldMatch([['StartGame', 5, true]]);
  });

  it('should_retry_with_exponential_backoff_when_failure_is_unexpected', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenFlakyInner(2, AspectMother.unexpectedNetworkError())
      .givenRetriedUseCase(AspectMother.retryPolicy(3, 100));

    // Act
    await api.whenExecutedWith(AspectMother.command(3));

    // Assert
    api
      .thenOutputShouldBe('ok-3')
      .thenInnerCallCountShouldBe(3)
      .thenBackoffWaitsShouldBe([100, 200]);
  });

  it('should_not_retry_when_error_is_expected', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenFlakyInner(5, AspectMother.expectedSessionError())
      .givenRetriedUseCase(AspectMother.retryPolicy(3, 100));

    // Act
    await api.whenExecutedWith(AspectMother.command(1));

    // Assert
    api
      .thenItShouldFailWith(ExpectedAppError)
      .thenInnerCallCountShouldBe(1);
  });

  it('should_give_up_after_last_attempt_when_failure_persists', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenFlakyInner(10, AspectMother.unexpectedNetworkError())
      .givenRetriedUseCase(AspectMother.retryPolicy(2, 10));

    // Act
    await api.whenExecutedWith(AspectMother.command(1));

    // Assert
    api.thenItShouldFailWith(Error).thenInnerCallCountShouldBe(2);
  });

  it('should_stack_aspects_in_any_order_when_composed', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenFlakyInner(1, AspectMother.unexpectedNetworkError())
      .givenStackedAspects('Sync', AspectMother.retryPolicy(2, 1));

    // Act
    await api.whenExecutedWith(AspectMother.command(9));

    // Assert
    api
      .thenOutputShouldBe('ok-9')
      .thenMetricNamesShouldBe(['Sync'])
      .thenErrorLogsShouldBe([]);
  });

  it('should_block_unauthenticated_calls_before_logging_profiling_or_retrying_when_using_stas_order', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenUnauthenticatedSession()
      .givenFlakyInner(0)
      .givenStasProtectedStack('SyncProgress', AspectMother.retryPolicy(2, 1));

    // Act
    await api.whenExecutedWith(AspectMother.command(4));

    // Assert
    api
      .thenItShouldFailWithAppCode('auth.required')
      .thenInnerCallCountShouldBe(0)
      .thenNoLogsOrMetricsShouldBeRecorded();
  });

  it('should_execute_protected_stack_when_session_is_authenticated', async () => {
    // Arrange
    const api = new AspectsTestAPI()
      .givenAuthenticatedSession()
      .givenFlakyInner(1, AspectMother.unexpectedNetworkError())
      .givenStasProtectedStack('SyncProgress', AspectMother.retryPolicy(2, 1));

    // Act
    await api.whenExecutedWith(AspectMother.command(4));

    // Assert
    api
      .thenOutputShouldBe('ok-4')
      .thenInnerCallCountShouldBe(2)
      .thenMetricNamesShouldBe(['SyncProgress']);
  });
});
