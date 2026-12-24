import { useId, useRef, useState, type ReactNode } from 'react';
import type { HouseholdPerson } from '../../../storage/savedPlan';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usePlan } from '@/state/usePlan';

interface Row {
  id: number;
  typedName: string;
  person: HouseholdPerson;
  isSaved: boolean;
}

const isSameName = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase();

const acceptValidNames = (rows: Row[]) =>
  rows.reduce((accepted, { id, typedName }) => {
    const name = typedName.trim();
    const isTaken = accepted.some(
      (other) => other.id !== id && isSameName(other.person.name, name),
    );
    if (name === '' || isTaken) return accepted;
    return accepted.map((row) =>
      row.id === id
        ? { ...row, person: { ...row.person, name }, isSaved: true }
        : row,
    );
  }, rows);

const hasDates = ({ birthdate, retirementDate }: HouseholdPerson) =>
  birthdate !== undefined || retirementDate !== undefined;

const nameProblem = ({ typedName, person, isSaved }: Row) => {
  const name = typedName.trim();
  if (name === '') {
    return isSaved || hasDates(person) ? 'Enter a name.' : undefined;
  }
  return name === person.name
    ? undefined
    : 'Someone else already has this name.';
};

interface FieldProps {
  label: string;
  hint?: string;
  problem?: string;
  children: (input: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby': string;
  }) => ReactNode;
}

const Field = ({ label, hint, problem, children }: FieldProps) => {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        'aria-invalid': problem !== undefined,
        'aria-describedby': noteId,
      })}
      <p id={noteId} className="text-xs text-muted-foreground">
        {problem ? <span className="text-destructive">{problem}</span> : hint}
      </p>
    </div>
  );
};

interface DateFieldProps {
  label: string;
  date?: string;
  onChange: (date: string | undefined) => void;
}

const DateField = ({ label, date, onChange }: DateFieldProps) => {
  const [isInvalid, setIsInvalid] = useState(false);
  return (
    <Field
      label={label}
      problem={
        isInvalid ? 'Enter a full date between 1900 and 2199.' : undefined
      }
    >
      {(input) => (
        <Input
          {...input}
          type="date"
          min="1900-01-01"
          max="2199-12-31"
          defaultValue={date}
          onChange={({ target }) => {
            if (!target.validity.valid) return;
            setIsInvalid(false);
            onChange(target.value || undefined);
          }}
          onBlur={({ target }) => setIsInvalid(!target.validity.valid)}
        />
      )}
    </Field>
  );
};

interface PersonRowProps {
  row: Row;
  onChange: (row: Row) => void;
  onRemove: () => void;
}

const PersonRow = ({ row, onChange, onRemove }: PersonRowProps) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const { typedName, person } = row;
  const displayName = typedName.trim() || 'this person';
  const isBlank = typedName.trim() === '' && !hasDates(person);

  return (
    <li className="grid gap-3 rounded-lg border p-3">
      <Field
        label="Name"
        hint="Use the first word of their YNAB account names, such as S for “S RRSP”."
        problem={nameProblem(row)}
      >
        {(input) => (
          <Input
            {...input}
            autoComplete="off"
            autoFocus={!row.isSaved}
            value={typedName}
            onChange={({ target }) =>
              onChange({ ...row, typedName: target.value })
            }
          />
        )}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <DateField
          label="Birthdate"
          date={person.birthdate}
          onChange={(birthdate) =>
            onChange({ ...row, person: { ...person, birthdate } })
          }
        />
        <DateField
          label="Retirement date (optional)"
          date={person.retirementDate}
          onChange={(retirementDate) =>
            onChange({ ...row, person: { ...person, retirementDate } })
          }
        />
      </div>
      {isConfirming ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto">Remove {displayName}?</span>
          <Button
            variant="outline"
            size="sm"
            autoFocus
            onClick={() => setIsConfirming(false)}
          >
            Keep
          </Button>
          <Button variant="destructive" size="sm" onClick={onRemove}>
            Yes, remove
          </Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="justify-self-end"
          aria-label={`Remove ${displayName}`}
          onClick={() => (isBlank ? onRemove() : setIsConfirming(true))}
        >
          Remove
        </Button>
      )}
    </li>
  );
};

const PeopleEditor = () => {
  const { people, dispatch } = usePlan();
  const nextId = useRef(people.length);
  const [rows, setRows] = useState<Row[]>(() =>
    people.map((person, id) => ({
      id,
      typedName: person.name,
      person,
      isSaved: true,
    })),
  );

  const updateRows = (changed: Row[]) => {
    const updated = acceptValidNames(changed);
    setRows(updated);
    dispatch({
      type: 'replace-people',
      people: updated.filter((row) => row.isSaved).map((row) => row.person),
    });
  };

  const addRow = () =>
    setRows([
      ...rows,
      {
        id: nextId.current++,
        typedName: '',
        person: { name: '' },
        isSaved: false,
      },
    ]);

  return (
    <>
      {rows.length > 0 && (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <PersonRow
              key={row.id}
              row={row}
              onChange={(changed) =>
                updateRows(rows.map((r) => (r.id === row.id ? changed : r)))
              }
              onRemove={() => updateRows(rows.filter((r) => r.id !== row.id))}
            />
          ))}
        </ul>
      )}
      <Button variant="outline" onClick={addRow}>
        Add person
      </Button>
    </>
  );
};

export const ProfileDialog = () => (
  <Dialog>
    <DialogTrigger asChild>
      <Button variant="outline">Profile</Button>
    </DialogTrigger>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Profile</DialogTitle>
        <DialogDescription>
          The people in your household. Changes save as you type.
        </DialogDescription>
      </DialogHeader>
      <PeopleEditor />
    </DialogContent>
  </Dialog>
);
