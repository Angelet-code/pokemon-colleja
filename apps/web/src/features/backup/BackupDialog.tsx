/**
 * Backup of everything saved (ADR-0030): downloads it as one JSON file and restores a file.
 * In the static web it is the only copy outside the visitor's browser; it also moves saved
 * data between the local app and the web.
 */
import type { RestoreBackupResponse } from '@colleja/protocol';
import { useRef, useState } from 'react';
import { Dialog } from '../../components/Dialog';
import { IconDownload, IconUpload } from '../../components/icons';
import { Button, Notice } from '../../components/ui';
import { api } from '../../lib/api';
import { HAS_SERVER } from '../../lib/backend';

type State =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'restored'; result: RestoreBackupResponse }
  | { kind: 'error'; message: string; details?: string[] };

export function BackupDialog({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const file = useRef<HTMLInputElement>(null);
  const busy = state.kind === 'busy';

  const download = async () => {
    setState({ kind: 'busy' });
    try {
      const backup = await api.backup();
      const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `colleja-${backup.exportedAt.slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      setState({ kind: 'idle' });
    } catch (error) {
      setState(failure(error));
    }
  };

  const restore = async (selected: File | undefined) => {
    if (!selected) return;
    setState({ kind: 'busy' });
    try {
      const result = await api.restoreBackup(JSON.parse(await selected.text()));
      setState({ kind: 'restored', result });
    } catch (error) {
      setState(
        error instanceof SyntaxError
          ? { kind: 'error', message: 'No es un fichero de copia.' }
          : failure(error),
      );
    } finally {
      if (file.current) file.current.value = '';
    }
  };

  // The pages read the lists when they open: after a restore, start again from a fresh page.
  const close = () => (state.kind === 'restored' ? window.location.reload() : onClose());

  return (
    <Dialog title="Copia de seguridad" onClose={close}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          Equipos, rivales, replays y PC de Bill en un fichero.
          {!HAS_SERVER && ' Se guardan solo en este navegador.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={download} disabled={busy}>
            <IconDownload size={16} />
            Descargar
          </Button>
          <Button onClick={() => file.current?.click()} disabled={busy}>
            <IconUpload size={16} />
            Restaurar
          </Button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            aria-label="Fichero de copia"
            className="hidden"
            onChange={(event) => void restore(event.target.files?.[0])}
          />
        </div>
        {state.kind === 'restored' && (
          <p role="status" className="text-sm">
            Restaurado: {summary(state.result)}.
          </p>
        )}
        {state.kind === 'error' && (
          <Notice title={state.message} items={state.details?.slice(0, 5)} />
        )}
      </div>
    </Dialog>
  );
}

function failure(error: unknown): State {
  const message = error instanceof Error ? error.message : String(error);
  const details = (error as { details?: string[] }).details;
  return { kind: 'error', message, ...(details ? { details } : {}) };
}

function summary({ teams, opponents, replays, collection }: RestoreBackupResponse): string {
  const parts = [
    count(teams, 'equipo', 'equipos'),
    count(opponents, 'rival', 'rivales'),
    count(replays, 'replay', 'replays'),
  ];
  if (collection) parts.push('PC de Bill');
  return parts.join(', ');
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;
