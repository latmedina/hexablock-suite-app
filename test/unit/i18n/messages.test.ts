import { createTranslator, MESSAGES } from '../../../src/infrastructure/i18n/messages';
import { createContainer } from '../../../src/main/container';

describe('UI messages (I18N-01)', () => {
  it('should_have_the_same_keys_in_spanish_and_english_when_the_dictionaries_are_compared', () => {
    // Arrange / Act
    const es = Object.keys(MESSAGES.es).sort();
    const en = Object.keys(MESSAGES.en).sort();

    // Assert
    expect(en).toEqual(es);
  });

  it('should_have_a_name_and_a_blurb_for_every_registered_game_when_the_menu_is_built', () => {
    // Arrange
    const t = createTranslator('en');
    const ids = createContainer({ logger: { info: () => undefined, error: () => undefined } }).catalog.ids();

    // Act
    const missing = ids.flatMap(id => [`game.${id}`, `game.${id}.blurb`]).filter(key => t(key) === key);

    // Assert
    expect(missing).toEqual([]);
  });

  it('should_return_the_key_when_a_text_is_missing', () => {
    // Arrange / Act
    const text = createTranslator('es')('nope.missing');

    // Assert
    expect(text).toBe('nope.missing');
  });

  it('should_translate_every_account_leaderboard_and_api_error_key_when_using_es_or_en', () => {
    // Arrange
    const keys = [
      'menu.account',
      'menu.leaderboard',
      'settings.apiUrl',
      'auth.loginTitle',
      'auth.registerTitle',
      'auth.usernamePlaceholder',
      'account.signedInTitle',
      'account.syncNow',
      'account.logout',
      'leaderboard.title',
      'leaderboard.empty',
      'leaderboard.points',
      'leaderboard.you',
      'api.unauthorized',
      'api.conflict',
      'api.networkError',
    ];

    // Act
    const missingEs = keys.filter(key => createTranslator('es')(key) === key);
    const missingEn = keys.filter(key => createTranslator('en')(key) === key);

    // Assert
    expect(missingEs).toEqual([]);
    expect(missingEn).toEqual([]);
  });
});
