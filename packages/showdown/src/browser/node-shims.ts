/**
 * Browser stand-ins for the few Node modules the simulator touches (`path`, `fs`, `util`):
 * only what it calls while loading data and playing battles.
 */

declare const __SHOWDOWN_MODS__: string[];

// path (POSIX) ---------------------------------------------------------------------------
export const sep = '/';

function normalizeParts(path: string): string {
  const parts: string[] = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return `/${parts.join('/')}`;
}

export function resolve(...paths: string[]): string {
  let out = '';
  for (const path of paths) out = path.startsWith('/') ? path : `${out}/${path}`;
  return normalizeParts(out);
}

export function join(...paths: string[]): string {
  return normalizeParts(paths.join('/'));
}

export function dirname(path: string): string {
  return normalizeParts(`${path}/..`);
}

export function basename(path: string): string {
  return path.split('/').pop() ?? '';
}

// fs -------------------------------------------------------------------------------------
/** Only used to list the mods: every name, so formats of other mods still load. */
export function readdirSync(): string[] {
  return __SHOWDOWN_MODS__;
}

export function existsSync(): boolean {
  return false;
}

// util -----------------------------------------------------------------------------------
export function isDeepStrictEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function inspect(value: unknown): string {
  return JSON.stringify(value);
}

export default {
  sep,
  resolve,
  join,
  dirname,
  basename,
  readdirSync,
  existsSync,
  isDeepStrictEqual,
  inspect,
};
