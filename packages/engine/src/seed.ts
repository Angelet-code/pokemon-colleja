import { randomHex, sha256Hex } from './hash';

const PRNG_SEED = /^(sodium|gen5),[0-9a-f]+$/i;

/**
 * Turns any text into a Showdown PRNG seed (`sodium,<32 hex>`), so `--seed hola` is reproducible.
 * Text that already is a Showdown seed is kept. Without text, a random seed is generated.
 */
export function toBattleSeed(text?: string): string {
  if (text === undefined || text === '') return `sodium,${randomHex(16)}`;
  if (PRNG_SEED.test(text)) return text;
  return `sodium,${sha256Hex(text).slice(0, 32)}`;
}
