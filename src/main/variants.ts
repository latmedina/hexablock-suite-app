import { InputAdapterRegistry } from '../adapters/input/InputAdapter';
import { LinesInputAdapter } from '../adapters/input/LinesInputAdapter';
import { MergeInputAdapter } from '../adapters/input/MergeInputAdapter';
import { SortInputAdapter } from '../adapters/input/SortInputAdapter';
import { LinesCellPresenter } from '../adapters/presenters/LinesCellPresenter';
import { MergeCellPresenter } from '../adapters/presenters/MergeCellPresenter';
import { PresenterRegistry } from '../adapters/presenters/PresenterRegistry';
import { SortCellPresenter } from '../adapters/presenters/SortCellPresenter';
import { HexaLinesFactory } from '../domain/variants/hexa-lines/HexaLinesFactory';
import { HexaMergeFactory } from '../domain/variants/hexa-merge/HexaMergeFactory';
import { HexaSortFactory } from '../domain/variants/hexa-sort/HexaSortFactory';
import { VariantRegistry } from './VariantRegistry';

/**
 * THE place where games are plugged in: one factory, one presenter and one input line per game.
 * Adding a 5th game touches this file only (docs/EXTENSIBILITY.md).
 *
 *   hexa-fit   → GAME-02, @Arnoldo182   (add when its PR merges)
 */
export const createVariantRegistry = (): VariantRegistry =>
  new VariantRegistry()
    .register(new HexaLinesFactory())
    .register(new HexaMergeFactory())
    .register(new HexaSortFactory());

export const createPresenterRegistry = (): PresenterRegistry =>
  new PresenterRegistry()
    .register('hexa-lines', new LinesCellPresenter())
    .register('hexa-merge', new MergeCellPresenter())
    .register('hexa-sort', new SortCellPresenter());

/** How each game turns taps and swipes into its move type (UI-03 / UI-04). */
export const createInputRegistry = (): InputAdapterRegistry =>
  new InputAdapterRegistry()
    .register('hexa-lines', new LinesInputAdapter())
    .register('hexa-merge', new MergeInputAdapter())
    .register('hexa-sort', new SortInputAdapter());
