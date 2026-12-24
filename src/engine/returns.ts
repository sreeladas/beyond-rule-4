export interface ReturnPath {
  label: string;
  // Growth factor for each month after the start, after inflation.
  factors: readonly number[];
}

export interface ReturnModel {
  paths(months: number): ReturnPath[];
}

export const EXPECTED = 'expected';

const SPREAD = 0.02;

export const steadyReturn = (
  label: string,
  annualReturn: number,
  months: number,
): ReturnPath => ({
  label,
  factors: new Array<number>(months).fill((1 + annualReturn) ** (1 / 12)),
});

export const lowHighReturns = (annualReturn: number): ReturnModel => ({
  paths: (months) => [
    steadyReturn('low', annualReturn - SPREAD, months),
    steadyReturn(EXPECTED, annualReturn, months),
    steadyReturn('high', annualReturn + SPREAD, months),
  ],
});
