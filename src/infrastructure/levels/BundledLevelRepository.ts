import type { ILevelRepository } from '../../application/ports';
import type { LevelDefinition } from '../../domain/IVariantFactory';

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles static requires of JSON. */
/** Levels shipped with the app (assets/levels/<game-id>/NN.json), in play order. Same schema as the API. */
const BUNDLED: Readonly<Record<string, readonly unknown[]>> = {
  'hexa-fit': [
    require('../../../assets/levels/hexa-fit/01.json'),
    require('../../../assets/levels/hexa-fit/02.json'),
    require('../../../assets/levels/hexa-fit/03.json'),
    require('../../../assets/levels/hexa-fit/04.json'),
    require('../../../assets/levels/hexa-fit/05.json'),
    require('../../../assets/levels/hexa-fit/06.json'),
    require('../../../assets/levels/hexa-fit/07.json'),
    require('../../../assets/levels/hexa-fit/08.json'),
    require('../../../assets/levels/hexa-fit/09.json'),
    require('../../../assets/levels/hexa-fit/10.json'),
    require('../../../assets/levels/hexa-fit/11.json'),
    require('../../../assets/levels/hexa-fit/12.json'),
    require('../../../assets/levels/hexa-fit/13.json'),
    require('../../../assets/levels/hexa-fit/14.json'),
    require('../../../assets/levels/hexa-fit/15.json'),
  ],
  'hexa-sort': [
    require('../../../assets/levels/hexa-sort/sort-01.json'),
    require('../../../assets/levels/hexa-sort/sort-02.json'),
    require('../../../assets/levels/hexa-sort/sort-03.json'),
    require('../../../assets/levels/hexa-sort/sort-04.json'),
    require('../../../assets/levels/hexa-sort/sort-05.json'),
    require('../../../assets/levels/hexa-sort/sort-06.json'),
    require('../../../assets/levels/hexa-sort/sort-07.json'),
    require('../../../assets/levels/hexa-sort/sort-08.json'),
    require('../../../assets/levels/hexa-sort/sort-09.json'),
    require('../../../assets/levels/hexa-sort/sort-10.json'),
  ],
};

const isLevel = (value: unknown): value is LevelDefinition<unknown> =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { gameId?: unknown }).gameId === 'string' &&
  typeof (value as { levelId?: unknown }).levelId === 'string' &&
  typeof (value as { order?: unknown }).order === 'number' &&
  'spec' in value;

/**
 * Offline level source (DATA-01 fallback): reads the JSON files bundled with the app. The API
 * client can replace it later with the same port. A game with no bundled levels is endless.
 */
export class BundledLevelRepository implements ILevelRepository<LevelDefinition<unknown>> {
  constructor(private readonly source: Readonly<Record<string, readonly unknown[]>> = BUNDLED) {}

  async list(gameId: string): Promise<readonly LevelDefinition<unknown>[]> {
    return (this.source[gameId] ?? []).filter(isLevel).sort((a, b) => a.order - b.order);
  }

  async get(gameId: string, levelId: string): Promise<LevelDefinition<unknown> | undefined> {
    return (await this.list(gameId)).find(level => level.levelId === levelId);
  }
}
