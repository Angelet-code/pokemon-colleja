/**
 * The metagame as the API and the battles read it: snapshots from somewhere (the files of
 * `@colleja/metagame` on the local server, the published snapshot on the static web).
 */
import type {
  MetagameSnapshot,
  MetagameTeam,
  MetagameTeamSummary,
  MetagameUpdateStatus,
} from '@colleja/protocol';
import { teamProblems } from './teams';

/** Where the snapshots come from (read only). */
export interface MetagameSource {
  /** The active snapshot (newest), or `null`. */
  active(): MetagameSnapshot | null;
  get(id: string): MetagameSnapshot | null;
  /** Ids of every snapshot, newest first. */
  ids(): string[];
}

const IDLE: MetagameUpdateStatus = { running: false, step: null, error: null };

/** One snapshot, already built (the static web publishes one). */
export function singleSnapshot(snapshot: MetagameSnapshot | null): MetagameSource {
  return {
    active: () => snapshot,
    get: (id) => (snapshot?.id === id ? snapshot : null),
    ids: () => (snapshot ? [snapshot.id] : []),
  };
}

export class MetagameCatalog {
  /** Summaries of the snapshot read last (validating its teams on every list is slow). */
  private summaryCache: { key: string; teams: MetagameTeamSummary[] } | null = null;

  constructor(
    readonly source: MetagameSource,
    /** State of «Actualizar meta» (only the local server can update). */
    readonly updateStatus: () => MetagameUpdateStatus = () => ({ ...IDLE }),
  ) {}

  active(): MetagameSnapshot | null {
    return this.source.active();
  }

  team(snapshotId: string, teamId: string): MetagameTeam | null {
    return this.source.get(snapshotId)?.teams.find((team) => team.id === teamId) ?? null;
  }

  /** The teams of a snapshot as list entries (with their legality, as the saved teams). */
  teamSummaries(snapshot: MetagameSnapshot): MetagameTeamSummary[] {
    const key = `${snapshot.id}:${snapshot.createdAt}`;
    if (this.summaryCache?.key === key) return this.summaryCache.teams;
    const teams = snapshot.teams.map((team): MetagameTeamSummary => {
      const problems = teamProblems(team.members, team.mode);
      return {
        id: team.id,
        snapshotId: snapshot.id,
        name: team.name,
        mode: team.mode,
        species: team.members.map((member) => member.species),
        shiny: team.members.map(() => false),
        valid: problems.length === 0,
        problems,
        updatedAt: snapshot.createdAt,
        archetype: team.archetype,
        weight: team.weight,
        ...(team.example ? { example: team.example } : {}),
      };
    });
    this.summaryCache = { key, teams };
    return teams;
  }
}
