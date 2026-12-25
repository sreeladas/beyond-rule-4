import { expect, it } from 'vitest';
import { formatWholeMoney } from './money';

it('shows no minus sign on amounts that round to zero', () => {
  expect([-0, -0.4, -12].map((amount) => formatWholeMoney(amount, 'CAD'))).toEqual(
    ['$0', '$0', '-$12'],
  );
});
