/**
 * Damage estimates with `@smogon/calc`, which supports Champions as generation 0 (Stat Points
 * are passed as `evs`). Translates our state (combatants + field) into calc objects.
 * Browser-safe: calc has no Node dependencies.
 */

import type { BattleView, SideId } from '@colleja/core';
import {
  getAbility,
  getItem,
  getMove,
  getNature,
  getSpecies,
  type MoveId,
  type TypeName,
} from '@colleja/data';
import { calculate, Field, Generations, Move, Pokemon, Side } from '@smogon/calc';
import type { Combatant } from './combatant';

const GEN = Generations.get(0);

type CalcPokemonOptions = NonNullable<ConstructorParameters<typeof Pokemon>[2]>;
type CalcFieldOptions = NonNullable<ConstructorParameters<typeof Field>[0]>;
type CalcSideOptions = NonNullable<ConstructorParameters<typeof Side>[0]>;
type CalcWeather = CalcFieldOptions['weather'];
type CalcTerrain = CalcFieldOptions['terrain'];

/** What the calc needs from the field, independent of who attacks. */
export interface FieldState {
  doubles: boolean;
  weather: string | null;
  terrain: string | null;
  pseudoWeather: readonly string[];
  /** Side conditions (`reflect`, `tailwind`…) of each side. */
  conditions: Record<SideId, Readonly<Record<string, number>>>;
  /**
   * One-turn effects on each side the calculator can set (`helpinghand` on the attacker's
   * side, `friendguard` on the defender's). Battles do not fill them.
   */
  boosts?: Partial<Record<SideId, readonly SideBoost[]>>;
}

/** One-turn effects of a side that change damage (calculator only). */
export type SideBoost = 'helpinghand' | 'friendguard';

/** Options of one damage estimate. */
export interface DamageOptions {
  /** The hit is a critical hit. */
  crit?: boolean;
  /**
   * Mix in critical hits by their chance (`critChance`) from stage 1 up (fase 26). The base
   * 1/24 chance stays out: it would double the calc's work for a few points of damage.
   */
  critChance?: boolean;
  /**
   * Hits a multi-hit move lands (calculator only). By default, the calc's: all of them if each
   * hit can miss, 3 of 2–5 (5 with Skill Link).
   */
  hits?: number;
}

/** Chance of a critical hit by stage (Gen 7+): 1/24, 1/8, 1/2, then always. */
const CRIT_CHANCES = [1 / 24, 1 / 8, 1 / 2, 1];
/** Below this chance the estimate ignores critical hits (stage 0). */
const MIN_CRIT_CHANCE = 1 / 8;
/** Species that the Leek gives two critical-hit stages. */
const LEEK_USERS = new Set(['farfetchd', 'farfetchdgalar', 'sirfetchd']);
/** Abilities that stop critical hits against their holder. */
const NO_CRIT_ABILITIES = new Set(['battlearmor', 'shellarmor']);

/**
 * Chance that `move` from `attacker` lands a critical hit on `defender`, like Showdown: the
 * move's ratio, Focus Energy or Dragon Cheer (`critBoost`), Scope Lens, the Leek and Super
 * Luck. Moves that always crit (Wicked Blow…) the calc already handles.
 */
export function critChance(attacker: Combatant, defender: Combatant, moveId: MoveId): number {
  const move = getMove(moveId);
  if (!move || move.category === 'Status' || NO_CRIT_ABILITIES.has(defender.ability)) return 0;
  let stage = (move.critRatio ?? 1) - 1 + (attacker.critBoost ?? 0);
  if (attacker.item === 'scopelens') stage += 1;
  if (attacker.item === 'leek' && LEEK_USERS.has(attacker.set.species)) stage += 2;
  if (attacker.ability === 'superluck') stage += 1;
  return CRIT_CHANCES[Math.min(Math.max(stage, 0), CRIT_CHANCES.length - 1)] ?? 0;
}

export function fieldFromView(view: BattleView): FieldState {
  return {
    doubles: view.gameType === 'doubles',
    weather: view.field.weather,
    terrain: view.field.terrain,
    pseudoWeather: view.field.pseudoWeather,
    conditions: { p1: view.sides.p1.conditions, p2: view.sides.p2.conditions },
  };
}

export function emptyField(doubles: boolean): FieldState {
  return {
    doubles,
    weather: null,
    terrain: null,
    pseudoWeather: [],
    conditions: { p1: {}, p2: {} },
  };
}

export interface DamageEstimate {
  /** Damage rolls (16 normally), absolute HP. */
  rolls: number[];
  min: number;
  max: number;
  avg: number;
  /** Fraction of rolls that knock out the defender from its current HP (ignores accuracy). */
  koChance: number;
  /** Accuracy as a probability (1 for moves that never miss). */
  accuracy: number;
}

const NO_DAMAGE: DamageEstimate = { rolls: [0], min: 0, max: 0, avg: 0, koChance: 0, accuracy: 1 };

const WEATHERS: Record<string, CalcWeather> = {
  sunnyday: 'Sun',
  raindance: 'Rain',
  sandstorm: 'Sand',
  snowscape: 'Snow',
  snow: 'Snow',
  hail: 'Hail',
  desolateland: 'Harsh Sunshine',
  primordialsea: 'Heavy Rain',
  deltastream: 'Strong Winds',
};

const TERRAINS: Record<string, CalcTerrain> = {
  electricterrain: 'Electric',
  grassyterrain: 'Grassy',
  psychicterrain: 'Psychic',
  mistyterrain: 'Misty',
};

/** Calc names that differ from our species names (base formes the calc splits). */
const CALC_SPECIES: Record<string, string> = { aegislash: 'Aegislash-Shield' };

const STATUSES = new Set(['slp', 'psn', 'brn', 'frz', 'par', 'tox']);

function speciesName(id: string): string {
  return CALC_SPECIES[id] ?? getSpecies(id)?.name ?? id;
}

type SpeciesOverrides = NonNullable<CalcPokemonOptions['overrides']>;
type MoveOverrides = NonNullable<NonNullable<ConstructorParameters<typeof Move>[2]>['overrides']>;

const calcId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * The calc's Champions data (gen 0) stops at the regulation it shipped with: species and moves
 * that arrived later (Reg M-D: Heatran, Dondozo, Magma Storm…) are filled in from
 * `@colleja/data`, which follows Showdown. The calc still applies their mechanics by name
 * (Crush Grip, Dragon Energy…). Without this it would throw and the estimate would be 0.
 */
const speciesOverrideCache = new Map<string, SpeciesOverrides | null>();

function speciesOverrides(id: string, name: string): SpeciesOverrides | null {
  let overrides = speciesOverrideCache.get(id);
  if (overrides !== undefined) return overrides;
  const species = GEN.species.get(calcId(name) as never) ? undefined : getSpecies(id);
  overrides = species
    ? ({
        name: species.name,
        types: species.types,
        baseStats: species.baseStats,
        weightkg: species.weightkg,
        abilities: { 0: getAbility(species.abilities[0] ?? '')?.name ?? '' },
      } as SpeciesOverrides)
    : null;
  speciesOverrideCache.set(id, overrides);
  return overrides;
}

const moveOverrideCache = new Map<string, MoveOverrides | null>();

function moveOverrides(move: NonNullable<ReturnType<typeof getMove>>): MoveOverrides | null {
  let overrides = moveOverrideCache.get(move.id);
  if (overrides !== undefined) return overrides;
  overrides = GEN.moves.get(move.id as never)
    ? null
    : ({
        basePower: move.basePower,
        type: move.type,
        category: move.category,
        flags: Object.fromEntries(move.flags.map((flag) => [flag, 1])),
        target: move.target,
        priority: move.priority,
        ...(move.recoil ? { recoil: move.recoil } : {}),
        ...(move.drain ? { drain: move.drain } : {}),
        ...(move.multihit ? { multihit: move.multihit, multiaccuracy: move.multiaccuracy } : {}),
        // Only whether there is one matters to the calc (Sheer Force).
        ...(move.secondaryChance ? { secondaries: [{ chance: move.secondaryChance }] } : {}),
      } as MoveOverrides);
  moveOverrideCache.set(move.id, overrides);
  return overrides;
}

/** Calc's move, with our data when the calc lacks it. */
function toCalcMove(
  move: NonNullable<ReturnType<typeof getMove>>,
  options: ConstructorParameters<typeof Move>[2] = {},
): Move {
  const overrides = moveOverrides(move);
  return new Move(GEN, move.name, overrides ? { ...options, overrides } : options);
}

function toCalcSide(
  conditions: Readonly<Record<string, number>>,
  boosts: readonly SideBoost[] = [],
): Side {
  const options: CalcSideOptions = {
    isHelpingHand: boosts.includes('helpinghand'),
    isFriendGuard: boosts.includes('friendguard'),
    isReflect: 'reflect' in conditions,
    isLightScreen: 'lightscreen' in conditions,
    isAuroraVeil: 'auroraveil' in conditions,
    isTailwind: 'tailwind' in conditions,
    isSR: 'stealthrock' in conditions,
    spikes: conditions.spikes ?? 0,
  };
  return new Side(options);
}

/** Calc's Pokémon for a combatant. Cached per combatant object (they are immutable). */
const pokemonCache = new WeakMap<Combatant, Pokemon>();

export function toCalcPokemon(combatant: Combatant): Pokemon {
  const cached = pokemonCache.get(combatant);
  if (cached) return cached;
  const { set } = combatant;
  const options: CalcPokemonOptions = {
    level: 50,
    nature: (getNature(set.nature)?.name ?? 'Serious') as CalcPokemonOptions['nature'],
    evs: { ...set.statPoints },
    boosts: { ...combatant.boosts } as CalcPokemonOptions['boosts'],
    curHP: combatant.hp,
  };
  const ability = getAbility(combatant.ability)?.name;
  if (ability) options.ability = ability as CalcPokemonOptions['ability'];
  const item = combatant.item ? getItem(combatant.item)?.name : undefined;
  if (item) options.item = item as CalcPokemonOptions['item'];
  if (combatant.status && STATUSES.has(combatant.status)) {
    options.status = combatant.status as CalcPokemonOptions['status'];
  }
  // Rivalry depends on it; without it the calc takes the species' fixed gender or male.
  if (set.gender) options.gender = set.gender;
  const name = speciesName(combatant.species);
  const overrides = speciesOverrides(combatant.species, name);
  if (overrides) options.overrides = overrides;
  const pokemon = new Pokemon(GEN, name, options);
  pokemonCache.set(combatant, pokemon);
  return pokemon;
}

function toCalcField(field: FieldState, attacker: SideId, defender: SideId): Field {
  const options: CalcFieldOptions = {
    gameType: field.doubles ? 'Doubles' : 'Singles',
    isGravity: field.pseudoWeather.includes('gravity'),
    isMagicRoom: field.pseudoWeather.includes('magicroom'),
    isWonderRoom: field.pseudoWeather.includes('wonderroom'),
    attackerSide: toCalcSide(field.conditions[attacker], field.boosts?.[attacker]),
    defenderSide: toCalcSide(field.conditions[defender], field.boosts?.[defender]),
  };
  const weather = field.weather ? WEATHERS[field.weather] : undefined;
  if (weather) options.weather = weather;
  const terrain = field.terrain ? TERRAINS[field.terrain] : undefined;
  if (terrain) options.terrain = terrain;
  return new Field(options);
}

/** Flattens calc's damage (number, rolls, or per-hit rolls for multi-hit effects) into rolls. */
export function damageRolls(damage: number | number[] | number[][]): number[] {
  if (typeof damage === 'number') return [damage];
  const [first] = damage;
  if (first === undefined) return [0];
  if (typeof first === 'number') return damage as number[];
  const hits = damage as number[][];
  return (hits[0] ?? []).map((_, i) => hits.reduce((sum, hit) => sum + (hit[i] ?? 0), 0));
}

/**
 * Damage of `move` from `attacker` to `defender`. Status moves and unknown data return 0
 * (the bots must never crash because of a gap in the calc).
 */
export function estimateDamage(
  attacker: Combatant,
  defender: Combatant,
  moveId: MoveId,
  field: FieldState,
  options: DamageOptions = {},
): DamageEstimate {
  const move = getMove(moveId);
  if (!move || move.category === 'Status' || defender.hp <= 0) return NO_DAMAGE;
  const crit = options.crit ? '!' : options.critChance ? '~' : '';
  const rest = `|${moveId}${crit}${options.hits ?? ''}|${fieldKey(field, attacker.side, defender.side)}`;
  const key = `${calcKey(attacker)}${attacker.hp}>${calcKey(defender)}${defender.hp}${rest}`;
  const cached = estimateCache.get(key);
  if (cached) return cached;
  if (estimateCache.size >= MAX_CACHED_ESTIMATES) estimateCache.clear();
  const exactHp = EXACT_HP_MOVES.has(moveId);
  const rollsKey = `${calcKey(attacker)}${hpKey(attacker, exactHp)}>${calcKey(defender)}${hpKey(defender, exactHp)}${rest}`;
  const rolls = rollsCache.get(rollsKey);
  let estimate: DamageEstimate;
  if (rolls) {
    estimate = { ...rolls, koChance: koChance(rolls.rolls, defender.hp) };
  } else {
    estimate = mixedEstimate(attacker, defender, move, field, options);
    if (rollsCache.size >= MAX_CACHED_ESTIMATES) rollsCache.clear();
    rollsCache.set(rollsKey, estimate);
  }
  estimateCache.set(key, estimate);
  return estimate;
}

/**
 * Estimates by content: the level 3 search values many positions where the same Pokémon
 * meet again (`calculate` dominates its cost). Pure function, so caching is safe.
 */
const estimateCache = new Map<string, DamageEstimate>();
/**
 * The same, by HP class instead of exact HP (`hpKey`): after a simulated turn the HP of the
 * Pokémon rarely repeats, but the rolls only change at the thresholds the calc checks. Only
 * `koChance` depends on the exact HP, and it is computed again.
 */
const rollsCache = new Map<string, DamageEstimate>();
const MAX_CACHED_ESTIMATES = 20_000;
const keyCache = new WeakMap<Combatant, string>();

/**
 * Moves whose damage depends on the exact HP of the attacker or the defender (base power,
 * fixed damage). `test/damage-cache.test.ts` checks that no other move does.
 */
export const EXACT_HP_MOVES: ReadonlySet<string> = new Set<string>([
  'painsplit',
  'finalgambit',
  'eruption',
  'waterspout',
  'flail',
  'reversal',
  'hardpress',
]);

/**
 * HP as the calc sees it besides those moves: full (Multiscale, Gale Wings; the calc reads
 * 0 HP as full), at most a third (Blaze, Torrent, Overgrow, Swarm) or in between.
 */
function hpKey(combatant: Combatant, exact: boolean): string {
  const { hp, maxhp } = combatant;
  if (exact) return `${hp}`;
  if (hp <= 0 || hp >= maxhp) return 'f';
  return hp <= maxhp / 3 ? 't' : 'm';
}

/** Everything about a combatant that the calc reads, except its HP. */
function calcKey(combatant: Combatant): string {
  let key = keyCache.get(combatant);
  if (key === undefined) {
    const { set, boosts } = combatant;
    const points = Object.values(set.statPoints).join(',');
    const stages = Object.entries(boosts)
      .map(([stat, stage]) => `${stat}${stage}`)
      .join(',');
    key = `${combatant.species}/${set.nature}/${points}/${stages}/${combatant.ability}/${combatant.item ?? ''}/${combatant.status ?? ''}/${combatant.critBoost ?? ''}/${set.gender ?? ''}/`;
    keyCache.set(combatant, key);
  }
  return key;
}

/** Key parts of each field (field states are not changed once built). */
const fieldKeys = new WeakMap<FieldState, { base: string } & Record<SideId, string>>();

function sideKey(field: FieldState, side: SideId): string {
  return [...Object.keys(field.conditions[side]), ...(field.boosts?.[side] ?? [])].join(',');
}

function fieldKey(field: FieldState, attacker: SideId, defender: SideId): string {
  let keys = fieldKeys.get(field);
  if (!keys) {
    keys = {
      base: `${field.doubles ? 'd' : 's'}/${field.weather ?? ''}/${field.terrain ?? ''}/${field.pseudoWeather.join(',')}`,
      p1: sideKey(field, 'p1'),
      p2: sideKey(field, 'p2'),
    };
    fieldKeys.set(field, keys);
  }
  const spikes = field.conditions[defender].spikes ?? 0;
  return `${keys.base}/${keys[attacker]}/${keys[defender]}${spikes}`;
}

function calculateEstimate(
  attacker: Combatant,
  defender: Combatant,
  move: NonNullable<ReturnType<typeof getMove>>,
  field: FieldState,
  options: DamageOptions,
): DamageEstimate {
  const accuracy = move.accuracy === true ? 1 : move.accuracy / 100;
  try {
    const result = calculate(
      GEN,
      toCalcPokemon(attacker),
      toCalcPokemon(defender),
      toCalcMove(move, moveOptions(options)),
      toCalcField(field, attacker.side, defender.side),
    );
    const rolls = damageRolls(result.damage);
    const min = Math.min(...rolls);
    const max = Math.max(...rolls);
    const avg = rolls.reduce((sum, roll) => sum + roll, 0) / rolls.length;
    return { rolls, min, max, avg, koChance: koChance(rolls, defender.hp), accuracy };
  } catch {
    return { ...NO_DAMAGE, accuracy };
  }
}

/**
 * The estimate with critical hits mixed in by their chance (`DamageOptions.critChance`): the
 * normal rolls repeated so that the critical ones weigh what their chance says (1/8 → seven
 * normal sets and one critical, 1/2 → one and one, always → only critical).
 */
function mixedEstimate(
  attacker: Combatant,
  defender: Combatant,
  move: NonNullable<ReturnType<typeof getMove>>,
  field: FieldState,
  options: DamageOptions,
): DamageEstimate {
  const chance = options.critChance && !options.crit ? critChance(attacker, defender, move.id) : 0;
  if (chance < MIN_CRIT_CHANCE) return calculateEstimate(attacker, defender, move, field, options);
  const hits = options.hits !== undefined ? { hits: options.hits } : {};
  const critical = calculateEstimate(attacker, defender, move, field, { crit: true, ...hits });
  if (chance >= 1) return critical;
  const normal = calculateEstimate(attacker, defender, move, field, hits);
  const rolls: number[] = [];
  for (let i = 1; i < Math.round(1 / chance); i++) rolls.push(...normal.rolls);
  rolls.push(...critical.rolls);
  return {
    rolls,
    min: normal.min,
    max: critical.max,
    avg: normal.avg * (1 - chance) + critical.avg * chance,
    koChance: koChance(rolls, defender.hp),
    accuracy: normal.accuracy,
  };
}

function moveOptions(options: DamageOptions): ConstructorParameters<typeof Move>[2] {
  if (!options.crit && options.hits === undefined) return undefined;
  return {
    ...(options.crit ? { isCrit: true } : {}),
    ...(options.hits !== undefined ? { hits: options.hits } : {}),
  };
}

/** Fraction of `rolls` that knock out a defender with `hp` left. */
function koChance(rolls: readonly number[], hp: number): number {
  let knockouts = 0;
  for (const roll of rolls) if (roll >= hp) knockouts++;
  return knockouts / rolls.length;
}

/**
 * The calc's estimate without any cache, for tests that check the caches of
 * `estimateDamage`.
 */
export function estimateDamageUncached(
  attacker: Combatant,
  defender: Combatant,
  moveId: MoveId,
  field: FieldState,
  options: DamageOptions = {},
): DamageEstimate {
  const move = getMove(moveId);
  if (!move || move.category === 'Status' || defender.hp <= 0) return NO_DAMAGE;
  return mixedEstimate(attacker, defender, move, field, options);
}

/**
 * The type `move` ends up with (Pixilate, Weather Ball, Liquid Voice…), as the calc sees it.
 * For the calculator page only: the bots never need it, so it stays out of `estimateDamage`.
 */
export function finalMoveType(
  attacker: Combatant,
  defender: Combatant,
  moveId: MoveId,
  field: FieldState,
): TypeName | null {
  const move = getMove(moveId);
  if (!move) return null;
  try {
    const result = calculate(
      GEN,
      toCalcPokemon(attacker),
      toCalcPokemon(defender),
      toCalcMove(move),
      toCalcField(field, attacker.side, defender.side),
    );
    return (result.move.type as TypeName) ?? move.type;
  } catch {
    return move.type;
  }
}

/** Expected share of the defender's max HP removed (0–1), capped at its current HP. */
export function expectedHpShare(estimate: DamageEstimate, defender: Combatant): number {
  if (defender.maxhp <= 0) return 0;
  return (Math.min(estimate.avg, defender.hp) / defender.maxhp) * estimate.accuracy;
}
