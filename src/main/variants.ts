import { LinesCellPresenter } from '../adapters/presenters/LinesCellPresenter';
import { MergeCellPresenter } from '../adapters/presenters/MergeCellPresenter';
import { PresenterRegistry } from '../adapters/presenters/PresenterRegistry';
import { HexaLinesFactory } from '../domain/variants/hexa-lines/HexaLinesFactory';
import { HexaMergeFactory } from '../domain/variants/hexa-merge/HexaMergeFactory';
import { VariantRegistry } from './VariantRegistry';

/**
 * THE place where games are plugged in: one factory line and one presenter line per game.
 * Adding a 5th game touches this file only (docs/EXTENSIBILITY.md).
 *
 *   hexa-fit   → GAME-02, @Arnoldo182   (add when its PR merges)
 *   hexa-sort  → GAME-03, @luisloaiza2  (add when its PR merges)
 */
export const createVariantRegistry = (): VariantRegistry =>
  new VariantRegistry()
    .register(new HexaLinesFactory())
    .register(new HexaMergeFactory());

export const createPresenterRegistry = (): PresenterRegistry =>
  new PresenterRegistry()
    .register('hexa-lines', new LinesCellPresenter())
    .register('hexa-merge', new MergeCellPresenter());
