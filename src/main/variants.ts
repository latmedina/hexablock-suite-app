import { VariantRegistry } from './VariantRegistry';

/**
 * THE place where games are plugged in. One line per variant, added by its owner:
 *
 *   .register(new HexaLinesFactory())   // GAME-01, @latmedina
 *   .register(new HexaFitFactory())     // GAME-02, @Arnoldo182
 *   .register(new HexaSortFactory())    // GAME-03, @luisloaiza2
 *   .register(new HexaMergeFactory())   // GAME-04, @latmedina
 *
 * Their cell presenters and gesture adapters are registered next to them when the UI needs them.
 */
export const createVariantRegistry = (): VariantRegistry => new VariantRegistry();
