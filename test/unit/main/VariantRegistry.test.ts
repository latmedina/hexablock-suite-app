import { ApplicationError } from '../../../src/application/ApplicationError';
import { createContainer } from '../../../src/main/container';
import { VariantRegistry } from '../../../src/main/VariantRegistry';
import { FakeFactory } from '../../doubles/FakeVariant';

describe('VariantRegistry and composition root', () => {
  it('should_list_every_game_when_factories_are_registered', () => {
    // Arrange
    const registry = new VariantRegistry();

    // Act
    registry.register(new FakeFactory('game-a')).register(new FakeFactory('game-b'));

    // Assert
    expect(registry.ids()).toEqual(['game-a', 'game-b']);
    expect(registry.has('game-b')).toBe(true);
  });

  it('should_refuse_a_second_factory_when_game_id_is_already_registered', () => {
    // Arrange
    const registry = new VariantRegistry().register(new FakeFactory('game-a'));
    let caught: unknown;

    // Act
    try {
      registry.register(new FakeFactory('game-a'));
    } catch (e) {
      caught = e;
    }

    // Assert
    expect(caught instanceof ApplicationError && caught.code).toBe('game.duplicated');
  });

  it('should_play_a_new_variant_end_to_end_when_only_its_factory_is_added', async () => {
    // Arrange: a 5th game = one register call, no engine or use-case change
    const app = createContainer({ catalog: new VariantRegistry().register(new FakeFactory('hexa-fill')), clock: { now: () => 5 } });

    // Act
    const started = await app.startGame.execute({ gameId: 'hexa-fill', seed: 3 });
    const played = await app.applyMove.execute({ sessionId: started.sessionId, move: { at: { q: 0, r: 0 }, label: 'x' } });

    // Assert
    expect(played.ok).toBe(true);
    expect(played.snapshot.gameId).toBe('hexa-fill');
  });
});
