import { expect, it } from 'vitest';
import { lowHighReturns } from './returns';

it.each([0.07, 0.05])('goes 2 points either side of a %d return', (chosen) => {
  const yearly = lowHighReturns(chosen)
    .paths(12)
    .map((path) => [
      path.label,
      path.factors.reduce((product, factor) => product * factor, 1) - 1,
    ]);

  expect(yearly).toEqual([
    ['low', expect.closeTo(chosen - 0.02)],
    ['expected', expect.closeTo(chosen)],
    ['high', expect.closeTo(chosen + 0.02)],
  ]);
});
