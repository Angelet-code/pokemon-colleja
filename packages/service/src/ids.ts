/** Ids and seeds with Web Crypto (Node and browsers). */

/** A new id for a saved item (UUID: letters, digits and dashes, a safe file name). */
export function randomId(): string {
  return globalThis.crypto.randomUUID();
}

/** A short random seed in hexadecimal (`bytes` random bytes). */
export function randomSeed(bytes = 4): string {
  const values = globalThis.crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (value) => value.toString(16).padStart(2, '0')).join('');
}
