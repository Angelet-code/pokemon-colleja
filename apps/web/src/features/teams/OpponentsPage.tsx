/**
 * Rivals (`/rivales`): saved opponents, teams for the bot with their difficulty, filtered by
 * mode (Individuales / Dobles, product decision of 2026-12-02). A new opponent can be copied
 * from one of your teams, imported or built from scratch; the copied ones open in the editor
 * as unsaved drafts (they must be saved to play). The ladder's metagame has its own page
 * (`/meta`, `MetagameSection`), out of the menu.
 */
import type { GameMode } from '@colleja/data';
import type { BotLevelValue, OpponentSummary, TeamSummary } from '@colleja/protocol';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Dialog } from '../../components/Dialog';
import { IconCopy } from '../../components/icons';
import { PokemonIcon } from '../../components/PokemonIcon';
import { Button, buttonClass, Loading, Notice, Segmented } from '../../components/ui';
import { api } from '../../lib/api';
import { botLevelName, useMeta } from '../../lib/use-meta';
import { useSetup } from '../setup/setup-store';
import { BotLevelSelect } from './components/BotLevelSelect';
import { ImportSavedDialog } from './components/ImportSavedDialog';
import { SavedCard } from './components/SavedCard';
import { messageOf, SavedListLayout, useSavedList } from './components/SavedList';
import type { EditorLocationState } from './TeamEditorPage';
import { copyName, DEFAULT_OPPONENT_LEVEL, DEFAULT_OPPONENT_NAME } from './team-draft';

const NEW_OPPONENT = '/rivales/nuevo';

/** Mode of the list (`?modo=individuales`); doubles by default. */
function modeOf(params: URLSearchParams): GameMode {
  return params.get('modo') === 'individuales' ? 'singles' : 'doubles';
}

export function OpponentsPage() {
  const navigate = useNavigate();
  const meta = useMeta();
  const list = useSavedList(async () => (await api.listOpponents()).opponents);
  const [params, setParams] = useSearchParams();
  const mode = modeOf(params);
  const shown = { ...list, items: list.items?.filter((summary) => summary.mode === mode) ?? null };
  const [copying, setCopying] = useState(false);

  /** Opens the editor with a team as an unsaved draft. */
  function openDraft(state: EditorLocationState) {
    navigate(NEW_OPPONENT, { state });
  }

  const duplicate = (summary: OpponentSummary) =>
    list.run(async () => {
      const { opponent } = await api.getOpponent(summary.id);
      const { id: _id, ...content } = opponent;
      await api.createOpponent({ ...content, name: copyName(content.name) });
    });

  function pickAsRival(summary: OpponentSummary) {
    useSetup.getState().update({
      opponentKind: 'saved',
      opponentId: summary.id,
      botLevel: summary.botLevel,
      mode: summary.mode,
    });
    navigate('/');
  }

  return (
    <SavedListLayout
      title="Rivales"
      kicker={
        <Segmented
          label="Modo de los rivales"
          size="sm"
          value={mode}
          onChange={(value: GameMode) =>
            setParams(value === 'singles' ? { modo: 'individuales' } : {})
          }
          options={[
            { value: 'singles', label: 'Individuales' },
            { value: 'doubles', label: 'Dobles' },
          ]}
        />
      }
      newPath={NEW_OPPONENT}
      newLabel="Nuevo rival"
      listLabel="Rivales guardados"
      empty={
        mode === 'singles' ? 'No tienes rivales de individuales.' : 'No tienes rivales de dobles.'
      }
      emptyAction={
        <Link to="/meta" className={buttonClass()}>
          Equipos del meta
        </Link>
      }
      list={shown}
      actions={
        <Button onClick={() => setCopying(true)}>
          <IconCopy size={14} />
          De mis equipos
        </Button>
      }
      renderImport={(close) => <ImportOpponentDialog onClose={close} />}
      dialogs={
        copying && (
          <CopyTeamDialog
            onClose={() => setCopying(false)}
            onPick={async (summary) => {
              const { team } = await api.getTeam(summary.id);
              const { id: _id, notes: _notes, ...content } = team;
              openDraft({
                initial: {
                  ...content,
                  name: copyName(content.name, '(rival)'),
                  botLevel: DEFAULT_OPPONENT_LEVEL,
                },
              });
            }}
          />
        )
      }
    >
      {shown.items?.map((summary) => (
        <SavedCard
          key={summary.id}
          summary={summary}
          editPath={`/rivales/${summary.id}`}
          useLabel="Usar como rival"
          detail={botLevelName(meta, summary.botLevel)}
          onUse={() => pickAsRival(summary)}
          onDuplicate={() => duplicate(summary)}
          onDelete={() => list.run(() => api.deleteOpponent(summary.id))}
        />
      ))}
    </SavedListLayout>
  );
}

function ImportOpponentDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [botLevel, setBotLevel] = useState<BotLevelValue>(DEFAULT_OPPONENT_LEVEL);
  return (
    <ImportSavedDialog
      title="Importar rival"
      defaultName={DEFAULT_OPPONENT_NAME}
      onClose={onClose}
      onImport={async (request) => {
        const { opponent, adjustments } = await api.importOpponent({ ...request, botLevel });
        const state: EditorLocationState = { importNotes: adjustments };
        navigate(`/rivales/${opponent.id}`, { state });
      }}
    >
      <BotLevelSelect value={botLevel} onChange={setBotLevel} />
    </ImportSavedDialog>
  );
}

/** Picks one of your saved teams to copy as a new opponent. */
function CopyTeamDialog({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (team: TeamSummary) => Promise<void>;
}) {
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listTeams()
      .then(({ teams }) => setTeams(teams))
      .catch((cause: unknown) => setError(messageOf(cause)));
  }, []);

  async function pick(team: TeamSummary) {
    try {
      await onPick(team);
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  return (
    <Dialog title="Copiar como rival" onClose={onClose}>
      <div className="flex flex-col gap-1">
        {error && <Notice title={error} />}
        {teams === null && !error && <Loading />}
        {teams?.length === 0 && (
          <p className="text-sm text-muted">Aún no tienes equipos guardados.</p>
        )}
        {teams?.map((team) => (
          <button
            key={team.id}
            type="button"
            onClick={() => pick(team)}
            className="flex items-center gap-3 rounded-sm px-3 py-2 text-left transition-colors hover:bg-surface-3"
          >
            <span className="min-w-0 flex-1 truncate font-semibold">{team.name}</span>
            <span className="flex flex-wrap justify-end gap-0.5" aria-hidden="true">
              {team.species.map((species, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: members have no id; the order is the identity.
                <PokemonIcon key={index} species={species} shiny={team.shiny[index]} size={32} />
              ))}
            </span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
