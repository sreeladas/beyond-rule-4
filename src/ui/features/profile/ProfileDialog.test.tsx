// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  loadPlan,
  savePlan,
  type HouseholdPerson,
} from '../../../storage/savedPlan';
import { PlanProvider } from '../../state/PlanProvider';
import { ProfileDialog } from './ProfileDialog';

const openProfile = (people: HouseholdPerson[] = []) => {
  savePlan({ ...loadPlan(), people });
  render(
    <PlanProvider>
      <ProfileDialog />
    </PlanProvider>,
  );
  click('Profile');
};

const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

const type = (label: RegExp, value: string, row = 0) =>
  fireEvent.change(screen.getAllByLabelText(label)[row]!, {
    target: { value },
  });

const savedPeople = () => loadPlan().people;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('saves a new person once they have a name, and later date changes', () => {
  openProfile();

  click('Add person');
  type(/Birthdate/, '1990-06-15');
  expect(savedPeople()).toEqual([]);

  type(/Name/, 'S ');
  type(/Retirement date/, '2045-06-01');
  expect(savedPeople()).toEqual([
    { name: 'S', birthdate: '1990-06-15', retirementDate: '2045-06-01' },
  ]);

  type(/Retirement date/, '');
  expect(savedPeople()).toEqual([{ name: 'S', birthdate: '1990-06-15' }]);
});

it('keeps the last valid details while a change is invalid', () => {
  const people = [
    { name: 'S', birthdate: '1990-06-15' },
    { name: 'J', birthdate: '1992-01-01' },
  ];
  openProfile(people);

  type(/Name/, '');
  type(/Name/, 's', 1);
  type(/Birthdate/, '0002-06-15');

  expect(savedPeople()).toEqual(people);
});

it('asks before removing a person with details, but not a blank row', () => {
  openProfile([{ name: 'S' }]);

  click('Add person');
  click('Remove this person');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);

  click('Remove S');
  expect(savedPeople()).toEqual([{ name: 'S' }]);

  click('Yes, remove');
  expect(savedPeople()).toEqual([]);
});
