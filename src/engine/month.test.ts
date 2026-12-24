import { describe, expect, it } from 'vitest';
import {
  formatMonth,
  inTodaysDollars,
  isJanuary,
  parseMonth,
  wholeYearsElapsed,
} from './month';

describe('parseMonth', () => {
  it('keeps the 1st in its own month', () => {
    expect(formatMonth(parseMonth('2027-06-01'))).toBe('2027-06');
  });

  it('gives months that can be counted across years', () => {
    expect(parseMonth('2027-01-31') - parseMonth('2026-12-01')).toBe(1);
    expect(isJanuary(parseMonth('2027-01'))).toBe(true);
    expect(isJanuary(parseMonth('2026-12'))).toBe(false);
  });

  it.each(['', '2027', '2027-13-01', '06/01/2027'])('rejects %j', (text) => {
    expect(() => parseMonth(text)).toThrow();
  });
});

it('steps years after every 12 months', () => {
  expect([0, 1, 12, 13, 24, 25].map(wholeYearsElapsed)).toEqual([
    0, 0, 0, 1, 1, 2,
  ]);
});

it('shrinks future dollars by inflation', () => {
  expect(inTodaysDollars(121, 2, 0.1)).toBeCloseTo(100);
});
