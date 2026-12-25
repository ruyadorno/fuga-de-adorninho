import { describe, expect, it } from 'vitest';
import { initialsText, startInitials, stepInitials } from '../src/game/initials';
import { BOARD_KEPT, addScore, cleanBoard, isoDay, rankOf, shortDate } from '../src/game/leaderboard';
import { WORDS } from '../src/strings';

const e = (name: string, score: number) => ({ name, score, date: '2026-12-20' });

describe('leaderboard', () => {
  it('puts a new score in order and reports its rank', () => {
    const board = [e('AAA', 900), e('BBB', 500), e('CCC', 100)];
    const top = addScore(board, e('NEW', 1000));
    expect(top.rank).toBe(1);
    const mid = addScore(board, e('NEW', 300));
    expect(mid.rank).toBe(3);
    expect(mid.board.map((r) => r.name)).toEqual(['AAA', 'BBB', 'NEW', 'CCC']);
    expect(addScore(board, e('NEW', 50)).rank).toBe(4);
  });

  it('finds the row a score has already, or says there is none', () => {
    const board = [e('AAA', 900), e('BBB', 500), e('CCC', 500)];
    expect(rankOf(board, 500)).toBe(2);
    expect(rankOf(board, 700)).toBe(0);
  });

  it('puts a tie below the older score', () => {
    const { board, rank } = addScore([e('OLD', 500)], e('NEW', 500));
    expect(rank).toBe(2);
    expect(board[0]?.name).toBe('OLD');
  });

  it('keeps a limited number of rows', () => {
    let board = Array.from({ length: BOARD_KEPT }, (_, i) => e('AAA', 1000 - i));
    const res = addScore(board, e('LOW', 1));
    board = res.board;
    expect(board).toHaveLength(BOARD_KEPT);
    expect(res.rank).toBe(BOARD_KEPT + 1);
    expect(board.some((r) => r.name === 'LOW')).toBe(false);
  });

  it('survives rubbish in storage', () => {
    expect(cleanBoard('nope')).toEqual([]);
    expect(cleanBoard([{ name: 'toolong', score: 1, date: 'x' }, null, e('OK!', 3), e('ABC', 7), e('ZZZ', 9)])).toEqual([e('ZZZ', 9), e('ABC', 7)]);
  });

  it('formats dates for a board row', () => {
    expect(shortDate('2026-12-20')).toBe('20 DEC');
    expect(shortDate('garbage')).toBe('');
    expect(shortDate('2026-12-20', WORDS.pt.months)).toBe('20 DEZ');
    expect(shortDate('2026-08-03', WORDS.fr.months)).toBe('03 AOÛ');
    expect(isoDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('initials', () => {
  it('changes letters with two buttons and confirms with the third', () => {
    let s = startInitials();
    s = stepInitials(s, 'next'); // B
    s = stepInitials(s, 'confirm');
    s = stepInitials(s, 'prev'); // Z, wrapping round
    s = stepInitials(s, 'confirm');
    expect(s.done).toBe(false);
    s = stepInitials(s, 'confirm');
    expect(s.done).toBe(true);
    expect(initialsText(s)).toBe('BZA');
    expect(stepInitials(s, 'next')).toBe(s);
  });

  it('starts from the last name used', () => {
    expect(initialsText(startInitials('RUY'))).toBe('RUY');
    expect(initialsText(startInitials('?'))).toBe('AAA');
  });
});
