import { defaultBoardTheme, resolveColor } from '../../../src/ui/components/board/boardTheme';

describe('boardTheme', () => {
  it('should_return_the_mapped_colour_when_the_token_is_known', () => {
    // Arrange
    const tokens = ['red', 'piece-3', 'tile-2048'];

    // Act
    const colours = tokens.map(token => resolveColor(defaultBoardTheme, token));

    // Assert
    expect(colours).toEqual([defaultBoardTheme.colors.red, defaultBoardTheme.colors['piece-3'], defaultBoardTheme.colors['tile-2048']]);
    colours.forEach(colour => expect(colour).toMatch(/^#[0-9a-f]{6}$/));
  });

  it('should_return_the_fallback_colour_when_the_token_is_unknown', () => {
    // Arrange
    const token = 'tile-4096';

    // Act
    const colour = resolveColor(defaultBoardTheme, token);

    // Assert
    expect(colour).toBe(defaultBoardTheme.fallback);
  });
});
