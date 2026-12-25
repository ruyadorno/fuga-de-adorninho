import { describe, expect, it } from 'vitest';
import { GAME_URL, HOME_URL, SHOWN_ADDRESS, TILE, VIEW, VIEW_TILES } from '../src/config';

describe('config', () => {
  it('uses a square view of whole tiles', () => {
    expect(VIEW).toBe(240);
    expect(VIEW % TILE).toBe(0);
    expect(VIEW / TILE).toBe(VIEW_TILES);
  });

  it('only links to ruyadorno.com', () => {
    expect(new URL(HOME_URL).hostname).toBe('ruyadorno.com');
    expect(new URL(GAME_URL).hostname).toBe('ruyadorno.com');
  });

  it("shows Adorninho's own address, written and not linked", () => {
    expect(SHOWN_ADDRESS).toBe('adorninho.com');
  });
});
