import { parseMonth, type Month } from '../engine/month';

export interface PersonAge {
  name: string;
  age: number;
}

export const agesIn = (
  month: Month,
  people: { name: string; birthdate?: string }[],
): PersonAge[] =>
  people.flatMap(({ name, birthdate }) =>
    birthdate === undefined
      ? []
      : [{ name, age: Math.floor((month - parseMonth(birthdate)) / 12) }],
  );
