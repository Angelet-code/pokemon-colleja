/**
 * REST client of the app's API (`/api/*`): the local server (proxied by Vite in development)
 * or, in the static web, the backend worker of the page (ADR-0030).
 */
import {
  API_PREFIX,
  type ApiError,
  type Backup,
  type BenchResponse,
  type BotLevelValue,
  type CalcRequest,
  type CalcResponse,
  type CollectionContent,
  type CollectionResponse,
  type GameModeValue,
  type ImportOpponentRequest,
  type ImportTeamRequest,
  type LatestMetagameResponse,
  type ListBenchesResponse,
  type ListOpponentsResponse,
  type ListReplaysResponse,
  type ListTeamsResponse,
  type MetagameResponse,
  type MetagameTeamResponse,
  type MetagameUpdateStatus,
  type MetaResponse,
  type OpponentContent,
  type OpponentResponse,
  type RandomTeamResponse,
  type ReplayResponse,
  type RestoreBackupResponse,
  type StartBenchRequest,
  type StartBenchResponse,
  type TeamContent,
  type TeamResponse,
  type ValidateTeamResponse,
} from '@colleja/protocol';
import type { WorkerApiMethod } from '../backend/messages';
import { BACKEND } from './backend';
import { workerRequest } from './worker-client';

export class ApiRequestError extends Error {
  override name = 'ApiRequestError';

  constructor(
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

const NO_SERVER = 'No se puede conectar con el servidor. ¿Está arrancado (npm run dev)?';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (BACKEND === 'browser') return inBrowser<T>(path, init);
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      ...init,
      headers: init?.body ? { 'content-type': 'application/json' } : undefined,
    });
  } catch {
    throw new ApiRequestError(NO_SERVER);
  }
  // The Vite proxy answers 502/504 when the local server is not running.
  if (response.status === 502 || response.status === 504) throw new ApiRequestError(NO_SERVER);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new ApiRequestError(body?.error ?? `Error ${response.status}`, body?.details);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** The same request, answered by the backend worker (same statuses and error bodies). */
async function inBrowser<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET') as WorkerApiMethod;
  const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
  const response = await workerRequest(method, `${API_PREFIX}${path}`, body);
  if (response.status >= 400) {
    const error = response.body as ApiError | undefined;
    throw new ApiRequestError(error?.error ?? `Error ${response.status}`, error?.details);
  }
  return response.body as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export const api = {
  meta: () => request<MetaResponse>('/meta'),
  validateTeam: (mode: GameModeValue, team: string) =>
    request<ValidateTeamResponse>('/teams/validate', json('POST', { mode, team })),
  randomTeam: (mode: GameModeValue, seed?: string) =>
    request<RandomTeamResponse>('/teams/random', json('POST', seed ? { mode, seed } : { mode })),

  // Saved teams
  listTeams: () => request<ListTeamsResponse>('/teams'),
  getTeam: (id: string) => request<TeamResponse>(`/teams/${encodeURIComponent(id)}`),
  createTeam: (team: TeamContent) => request<TeamResponse>('/teams', json('POST', { team })),
  importTeam: (body: ImportTeamRequest) =>
    request<TeamResponse>('/teams/import', json('POST', body)),
  updateTeam: (id: string, team: TeamContent) =>
    request<TeamResponse>(`/teams/${encodeURIComponent(id)}`, json('PUT', { team })),
  deleteTeam: (id: string) =>
    request<void>(`/teams/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Saved opponents
  listOpponents: () => request<ListOpponentsResponse>('/opponents'),
  getOpponent: (id: string) => request<OpponentResponse>(`/opponents/${encodeURIComponent(id)}`),
  createOpponent: (opponent: OpponentContent) =>
    request<OpponentResponse>('/opponents', json('POST', { opponent })),
  importOpponent: (body: ImportOpponentRequest) =>
    request<OpponentResponse>('/opponents/import', json('POST', body)),
  updateOpponent: (id: string, opponent: OpponentContent) =>
    request<OpponentResponse>(`/opponents/${encodeURIComponent(id)}`, json('PUT', { opponent })),
  deleteOpponent: (id: string) =>
    request<void>(`/opponents/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // The player's collection («PC de Bill»)
  metagame: () => request<MetagameResponse>('/metagame'),
  latestMetagame: () => request<LatestMetagameResponse>('/metagame/latest'),
  updateMetagame: () => request<MetagameUpdateStatus>('/metagame/update', json('POST', {})),
  getMetagameTeam: (snapshotId: string, teamId: string) =>
    request<MetagameTeamResponse>(
      `/metagame/${encodeURIComponent(snapshotId)}/teams/${encodeURIComponent(teamId)}`,
    ),
  copyMetagameTeam: (snapshotId: string, teamId: string, botLevel: BotLevelValue) =>
    request<OpponentResponse>(
      `/metagame/${encodeURIComponent(snapshotId)}/teams/${encodeURIComponent(teamId)}/copy`,
      json('POST', { botLevel }),
    ),

  getCollection: () => request<CollectionResponse>('/collection'),
  saveCollection: (collection: CollectionContent) =>
    request<CollectionResponse>('/collection', json('PUT', { collection })),

  // Practice tools
  calc: (body: CalcRequest) => request<CalcResponse>('/calc', json('POST', body)),
  listReplays: () => request<ListReplaysResponse>('/replays'),
  getReplay: (id: string) => request<ReplayResponse>(`/replays/${encodeURIComponent(id)}`),
  renameReplay: (id: string, name: string) =>
    request<ReplayResponse>(`/replays/${encodeURIComponent(id)}`, json('PATCH', { name })),
  deleteReplay: (id: string) =>
    request<void>(`/replays/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Backup of everything saved
  backup: () => request<Backup>('/backup'),
  restoreBackup: (backup: unknown) =>
    request<RestoreBackupResponse>('/backup', json('POST', backup)),

  // Team bench (progress on the bench WebSocket)
  startBench: (body: StartBenchRequest) =>
    request<StartBenchResponse>('/bench', json('POST', body)),
  listBenches: (teamId?: string) =>
    request<ListBenchesResponse>(teamId ? `/bench?teamId=${encodeURIComponent(teamId)}` : '/bench'),
  getBench: (id: string) => request<BenchResponse>(`/bench/${encodeURIComponent(id)}`),
  /** Cancels the bench if it is running; otherwise deletes it from the history. */
  deleteBench: (id: string) =>
    request<void>(`/bench/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
