/**
 * Entry of the browser bundle of the simulator (`dist/browser.js`, built by
 * `scripts/build-browser.ts`): the individual modules `src/index.ts` takes from `sim/index`.
 */
import './require-shim';
import * as battleModule from '../../../../vendor/pokemon-showdown/dist/sim/battle.js';
import * as streamModule from '../../../../vendor/pokemon-showdown/dist/sim/battle-stream.js';
import * as dexModule from '../../../../vendor/pokemon-showdown/dist/sim/dex.js';
import * as prngModule from '../../../../vendor/pokemon-showdown/dist/sim/prng.js';
import * as validatorModule from '../../../../vendor/pokemon-showdown/dist/sim/team-validator.js';
import * as teamsModule from '../../../../vendor/pokemon-showdown/dist/sim/teams.js';

export const { Battle } = battleModule;
export const { BattleStream, getPlayerStreams } = streamModule;
export const { Dex, toID } = dexModule;
export const { PRNG } = prngModule;
export const { Teams } = teamsModule;
export const { TeamValidator } = validatorModule;
