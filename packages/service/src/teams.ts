/**
 * Teams with Spanish messages: legality (our own checks first, Showdown's validator last),
 * reading pasted text and the summaries of saved teams and opponents.
 */
import {
  checkTeam,
  fitTeamToLimits,
  type PokemonSet,
  parseShowdownTeam,
  type Team,
} from '@colleja/core';
import type { GameMode } from '@colleja/data';
import { teamProblems } from '@colleja/engine';
import type { TeamSummary } from '@colleja/protocol';

export { teamProblems };

export interface TeamReading {
  team: PokemonSet[];
  /** Empty when the team is legal. */
  problems: string[];
}

/** Parses Showdown export text and checks it. */
export function readTeam(text: string, mode: GameMode): TeamReading {
  const { sets, problems } = parseShowdownTeam(text);
  if (problems.length > 0) return { team: sets, problems: [...problems, ...checkTeam(sets, mode)] };
  return { team: sets, problems: teamProblems(sets, mode) };
}

/** A team that cannot be used: the message says whose, `problems` says why. */
export class TeamProblemsError extends Error {
  override name = 'TeamProblemsError';

  constructor(
    message: string,
    readonly problems: string[],
  ) {
    super(message);
  }
}

/** Summary of a saved team (or of the team of a saved opponent). */
export function summarize(team: Team, updatedAt: string): TeamSummary {
  const problems = teamProblems(team.members, team.mode);
  return {
    id: team.id,
    name: team.name,
    mode: team.mode,
    species: team.members.map((member) => member.species),
    shiny: team.members.map((member) => Boolean(member.shiny)),
    valid: problems.length === 0,
    problems,
    updatedAt,
  };
}

/**
 * Reads pasted Showdown text into members that fit the editor's limits. `adjustments` lists
 * the lines not read and every change made to fit (Spanish).
 */
export function importMembers(
  text: string,
  mode: GameMode,
): { members: PokemonSet[]; adjustments: string[] } {
  const parsed = parseShowdownTeam(text);
  const fitted = fitTeamToLimits(parsed.sets, mode);
  return { members: fitted.sets, adjustments: [...parsed.problems, ...fitted.adjustments] };
}
