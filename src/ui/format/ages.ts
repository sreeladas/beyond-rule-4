import type { PersonAge } from '../../results/ages';

export const formatAges = (ages: PersonAge[]) =>
  ages
    .map(({ name, age }) => (name ? `${name} is ${age}` : `Age ${age}`))
    .join(', ');
