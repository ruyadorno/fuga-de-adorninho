import { describe, expect, it } from 'vitest';
import { HOME_URL, TILE, VIEW, VIEW_TILES } from '../src/config';

describe('config', () => {
  it('uses a square view of whole tiles', () => {
    expect(VIEW).toBe(240);
    expect(VIEW % TILE).toBe(0);
    expect(VIEW / TILE).toBe(VIEW_TILES);
  });

  it('only links to ruyadorno.com', () => {
    expect(new URL(HOME_URL).hostname).toBe('ruyadorno.com');
  });
});
