import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { randomHex, sha256Hex } from '../src/hash';

const nodeSha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('sha256Hex', () => {
  it('gives the same digests as node:crypto', () => {
    const texts = [
      '',
      'abc',
      'hola',
      'ñandú 🐧 Pokémon',
      'a'.repeat(55),
      'a'.repeat(56),
      'a'.repeat(64),
      'x'.repeat(1000),
      Array.from({ length: 300 }, (_, i) => `>p1 move ${i}`).join('\n'),
    ];
    for (const text of texts) expect(sha256Hex(text)).toBe(nodeSha256(text));
  });
});

describe('randomHex', () => {
  it('gives the requested number of bytes', () => {
    expect(randomHex(16)).toMatch(/^[0-9a-f]{32}$/);
    expect(randomHex(4)).not.toBe(randomHex(4));
  });
});
