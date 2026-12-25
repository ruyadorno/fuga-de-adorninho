import { describe, expect, it } from 'vitest';
import { COUNTER } from '../src/config';
import { campaignOf, counterEndpoint, countUrl, countsHere, eventPath, visitPath } from '../src/game/counter';

const HERE = 'https://example.goatcounter.com/count';

describe('the visit counter', () => {
  it('is off, or points at a GoatCounter address and nowhere else', () => {
    expect(COUNTER === '' || counterEndpoint(COUNTER) === COUNTER).toBe(true);
    expect(counterEndpoint('')).toBeUndefined();
    expect(counterEndpoint(HERE)).toBe(HERE);
    expect(counterEndpoint('http://example.goatcounter.com/count')).toBeUndefined();
    expect(counterEndpoint('https://example.goatcounter.com.evil.test/count')).toBeUndefined();
    expect(counterEndpoint('https://evil.test/?x=.goatcounter.com/count')).toBeUndefined();
    expect(counterEndpoint('https://example.goatcounter.com/count?p=x')).toBeUndefined();
  });

  it('writes a visit and an event with the parameters the counter documents', () => {
    const visit = new URL(countUrl(HERE, { path: '/fuga-de-adorninho/', title: "Adorninho's Escape", referrer: 'https://ruyadorno.com/', screen: [390, 844, 3], query: 'ref=hn' }, 'abc'));
    expect(visit.origin + visit.pathname).toBe(HERE);
    expect(Object.fromEntries(visit.searchParams)).toEqual({ p: '/fuga-de-adorninho/', t: "Adorninho's Escape", r: 'https://ruyadorno.com/', s: '390,844,3', q: 'ref=hn', rnd: 'abc' });
    const event = new URL(countUrl(HERE, { path: 'share-run-copy', event: true }, 'abc'));
    expect(Object.fromEntries(event.searchParams)).toEqual({ p: 'share-run-copy', e: 'true', rnd: 'abc' });
  });

  it('names what is done in the game apart from the other pages the account counts', () => {
    expect(visitPath('ruyadorno.com', '/fuga-de-adorninho/')).toBe('ruyadorno.com/fuga-de-adorninho/');
    expect(visitPath('ruyadorno.com', '/fuga-de-adorninho/s/claw/')).toBe('ruyadorno.com/fuga-de-adorninho/s/claw/');
    expect(eventPath('play')).toBe('game-play');
    expect(eventPath('clear-2-1')).toBe('game-clear-2-1');
  });

  it('passes on the tags of a campaign and nothing else of an address', () => {
    expect(campaignOf('?beat=48200&by=RUY')).toBe('');
    expect(campaignOf('?utm_source=hn&beat=48200&by=RUY&ref=post')).toBe('utm_source=hn&ref=post');
    expect(campaignOf('')).toBe('');
  });

  it('does not count a machine or a developer at home', () => {
    expect(countsHere('ruyadorno.com', false)).toBe(true);
    expect(countsHere('ruyadorno.com', true)).toBe(false);
    expect(countsHere('localhost', false)).toBe(false);
    expect(countsHere('192.168.0.12', false)).toBe(false);
    expect(countsHere('', false)).toBe(false);
  });
});
