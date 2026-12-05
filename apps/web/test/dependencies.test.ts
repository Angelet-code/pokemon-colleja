import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
/**
 * The backend worker of the static web (ADR-0030): the only place that may import the app's
 * logic (`@colleja/service`, and with it the engine, the simulator and the bot).
 */
const BACKEND = join(SRC, 'backend');
/** Never in the web: Node-only code (AGENTS.md: dependency rules). */
const NODE_ONLY = /from '(@colleja\/(server|bench|metagame)|node:[^']+)'/;
/** Only in the backend worker: the logic, the engine and the simulator. */
const WORKER_ONLY = /from '@colleja\/(service|engine|showdown)'/;
/**
 * Outside the worker, `@colleja/bot` only through its browser-light entry points: its index
 * pulls `@smogon/calc` (the calculator runs in the worker or on the server, ADR-0008).
 */
const BOT_INDEX = /from '@colleja\/bot'/;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const pageSources = () => sources(SRC).filter((file) => !file.startsWith(BACKEND));

describe('apps/web dependencies', () => {
  it('never imports Node-only packages', () => {
    const offenders = sources(SRC).filter((file) => NODE_ONLY.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('imports the logic and the engine only from the backend worker', () => {
    const offenders = pageSources().filter((file) => WORKER_ONLY.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('does not import the bot package index outside the worker', () => {
    const offenders = pageSources().filter((file) => BOT_INDEX.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
