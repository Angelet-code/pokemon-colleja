/**
 * Browser entry of `@colleja/showdown` (the `browser` condition of `exports`, ADR-0030): the
 * same names and types as `index.ts`, from the bundle built by `npm run setup`
 * (`dist/browser.js`, see `scripts/build-browser.ts`).
 */
/// <reference path="../../../vendor/pokemon-showdown/dist/sim/global-types.d.ts" />
import type * as SimModule from '../../../vendor/pokemon-showdown/dist/sim/index';
// @ts-expect-error generated bundle without declarations (types come from `SimModule`)
import * as bundle from '../dist/browser.js';

const sim = bundle as Pick<
  typeof SimModule,
  | 'Battle'
  | 'BattleStream'
  | 'getPlayerStreams'
  | 'Dex'
  | 'Teams'
  | 'TeamValidator'
  | 'PRNG'
  | 'toID'
>;

export const { Battle, BattleStream, getPlayerStreams, Dex, Teams, TeamValidator, PRNG, toID } =
  sim;

export type Battle = SimModule.Battle;
export type BattleStream = SimModule.BattleStream;
export type TeamValidator = SimModule.TeamValidator;
export type PRNG = SimModule.PRNG;
export type ModdedDex = typeof SimModule.Dex;
export type ShowdownPokemonSet = PokemonSet;
export type ShowdownPRNGSeed = PRNGSeed;
export type ShowdownID = ID;

export type { ChampionsFormatId, ChampionsFormatKey } from './formats';
export { CHAMPIONS_FORMATS, CHAMPIONS_MOD } from './formats';
