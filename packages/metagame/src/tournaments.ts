/**
 * The 20 doubles archetypes most played in Pokémon Champions tournaments (Regulation M-C), the
 * rivals of the «Meta» section (product decision of 2026-12-02: the teams from replays repeated
 * the same core, Milotic + Salamence, again and again).
 *
 * Source: Pikalytics «team usage» (tournament teams with the same six and Megas, from
 * Limitless), read on 2026-12-02. Teams that share five of six species are one archetype: the
 * most common variant represents it and its count is the sum. The example is a real result
 * with those six (Limitless: regionals first, then online events). Only the species come from
 * here: the sets come from Smogon's stats of the month, as every metagame team.
 *
 * To renew it (new regulation, new results): see docs/guias/rivales.md#meta.
 */

export interface TournamentArchetype {
  /** Data ids, Megas as Megas (the team is built as the base holding its stone). */
  species: readonly string[];
  /** Tournament teams in the archetype (its weight before normalising). */
  teams: number;
  /** A real result with this team, in Spanish. */
  example?: string;
}

/** Regulation the list was made for. */
export const TOURNAMENT_REGULATION = 'M-C';

/**
 * Showdown formats whose Smogon stats go with the list: used for the sets when Smogon has no
 * stats yet for the current regulation (the first weeks of a new one).
 */
export const TOURNAMENT_STATS_FORMATS = {
  doubles: 'gen9championsvgc2026regmc',
  singles: 'gen9championsbssregmc',
} as const;

export const TOURNAMENT_TEAMS: readonly TournamentArchetype[] = [
  {
    species: [
      'raichumegay',
      'staraptormega',
      'arcaninehisui',
      'primarina',
      'rillaboom',
      'gholdengo',
    ],
    teams: 314,
    example: 'Evan M, 1.º en Friday Fight Night 80 (11-1)',
  },
  {
    species: [
      'charizardmegay',
      'whimsicott',
      'sneasler',
      'kingambit',
      'basculegion',
      'salamencemega',
    ],
    teams: 309,
    example: 'Florian Schafer, Torre Lotta Cup #3 (9-1)',
  },
  {
    species: ['tyranitarmega', 'excadrill', 'staraptormega', 'sinistcha', 'milotic', 'gholdengo'],
    teams: 288,
    example: 'Simone Sanvito, 3.º en el Regional de Niza',
  },
  {
    species: [
      'sneasler',
      'rillaboom',
      'salamencemega',
      'incineroar',
      'floetteeternal',
      'basculegion',
    ],
    teams: 237,
    example: 'B2K, 1.º en BKCup #5 (8-0)',
  },
  {
    species: ['farigiraf', 'cameruptmega', 'sylveon', 'raichumegay', 'incineroar', 'rillaboom'],
    teams: 225,
    example: 'Riccardo Stellini, 6.º en el Regional de Niza',
  },
  {
    species: ['golisopodmega', 'archaludon', 'basculegionf', 'raichumegax', 'pelipper', 'sneasler'],
    teams: 223,
    example: 'Louis Fontvieille, 1.º en el Regional de Niza',
  },
  {
    species: ['delphoxmega', 'kingambit', 'sinistcha', 'incineroar', 'sneasler', 'floetteeternal'],
    teams: 174,
    example: 'okaime, Beaniest Path to LAIC #4 (9-1)',
  },
  {
    species: ['charizardmegay', 'pelipper', 'archaludon', 'venusaur', 'grimmsnarl', 'garchomp'],
    teams: 155,
    example: 'Andrew Figueras, 2.º en el Regional de Louisville',
  },
  {
    species: [
      'basculegion',
      'floetteeternal',
      'charizardmegay',
      'kingambit',
      'whimsicott',
      'garchomp',
    ],
    teams: 134,
  },
  {
    species: ['farigiraf', 'incineroar', 'charizardmegay', 'sylveon', 'venusaur', 'garchomp'],
    teams: 115,
    example: 'Joseph Ugarte, 1.º en el Regional de Louisville',
  },
  {
    species: ['sneasler', 'whimsicott', 'charizardmegay', 'kingambit', 'garchomp', 'froslassmega'],
    teams: 109,
    example: 'MakeItRain, Alpensee Tour #83 (10-2)',
  },
  {
    species: [
      'raichumegay',
      'floetteeternal',
      'volcarona',
      'rillaboom',
      'incineroar',
      'basculegion',
    ],
    teams: 86,
  },
  {
    species: ['aerodactylmega', 'sylveon', 'charizardmegay', 'kingambit', 'farigiraf', 'garchomp'],
    teams: 80,
    example: 'Sela133VII, 1.º en Alpensee Tour #85 (11-1)',
  },
  {
    species: ['rillaboom', 'sneasler', 'incineroar', 'floetteeternal', 'kingambit', 'garchompmega'],
    teams: 67,
  },
  {
    species: ['floetteeternal', 'indeedee', 'charizardmegay', 'glimmora', 'garchomp', 'whimsicott'],
    teams: 56,
  },
  {
    species: ['raichumegay', 'rillaboom', 'volcarona', 'incineroar', 'gholdengo', 'garchompmegaz'],
    teams: 53,
    example: 'Eric Rios, 1.º en el Regional de Fráncfort',
  },
  {
    species: ['swampertmega', 'archaludon', 'rillaboom', 'incineroar', 'gengarmega', 'politoed'],
    teams: 49,
  },
  {
    species: ['salamencemega', 'froslassmega', 'volcarona', 'kingambit', 'sneasler', 'basculegion'],
    teams: 47,
    example: 'Louie John Valencia, 1.º en Team Philippines VRWC Tryouts #1 (11-0)',
  },
  {
    species: ['froslassmega', 'scovillainmega', 'lycanroc', 'kingambit', 'sneasler', 'basculegion'],
    teams: 39,
    example: 'LeonMagela, Intimidators Champions Challenge #55 (9-1)',
  },
  {
    species: ['gengarmega', 'hippowdon', 'kingambit', 'sneasler', 'rillaboom', 'incineroar'],
    teams: 39,
    example: 'darxzy, Tartan Takedown #45 (8-1)',
  },
];
