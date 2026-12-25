import { useState } from 'react';
import type { PlanChange } from '../../../storage/savedPlan';
import { DateField } from '@/components/DateField';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AMOUNTS, displayName, type AmountKey } from './amounts';

interface AmountFieldProps {
  label: string;
  hint: string;
  amount: number;
  autoFocus: boolean;
  onChange: (amount: number) => void;
}

const AmountField = ({
  label,
  hint,
  amount,
  autoFocus,
  onChange,
}: AmountFieldProps) => {
  const [isInvalid, setIsInvalid] = useState(false);
  return (
    <Field
      label={label}
      hint={hint}
      problem={isInvalid ? 'Enter a number.' : undefined}
    >
      {(input) => (
        <Input
          {...input}
          type="number"
          step="any"
          autoFocus={autoFocus}
          defaultValue={amount || ''}
          onChange={({ target }) => {
            if (!target.validity.valid) return;
            setIsInvalid(false);
            onChange(Number(target.value));
          }}
          onBlur={({ target }) => setIsInvalid(!target.validity.valid)}
        />
      )}
    </Field>
  );
};

interface PlanChangeEditorProps {
  change: PlanChange;
  isSaved: boolean;
  onChange: (change: PlanChange) => void;
  onRemove: () => void;
}

export const PlanChangeEditor = ({
  change,
  isSaved,
  onChange,
  onRemove,
}: PlanChangeEditorProps) => {
  const [typedName, setTypedName] = useState(change.name);
  const [shown, setShown] = useState<AmountKey[]>(() =>
    AMOUNTS.map(({ key }) => key).filter((key) => change[key] !== 0),
  );
  const [justAdded, setJustAdded] = useState<AmountKey>();
  const [isConfirming, setIsConfirming] = useState(false);
  const { startDate, endDate } = change;
  const endsTooEarly =
    endDate !== undefined && endDate.slice(0, 7) <= startDate.slice(0, 7);
  const notShown = AMOUNTS.filter(({ key }) => !shown.includes(key));

  const changeName = (typed: string) => {
    setTypedName(typed);
    const name = typed.trim();
    if (name || !isSaved) onChange({ ...change, name });
  };

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 @md:grid-cols-2">
        <Field
          label="Name"
          problem={
            isSaved && typedName.trim() === '' ? 'Enter a name.' : undefined
          }
        >
          {(input) => (
            <Input
              {...input}
              autoComplete="off"
              autoFocus={!isSaved}
              value={typedName}
              onChange={({ target }) => changeName(target.value)}
            />
          )}
        </Field>
        <DateField
          label="Start date"
          isRequired
          date={startDate}
          onChange={(date) => date && onChange({ ...change, startDate: date })}
        />
      </div>
      {AMOUNTS.filter(({ key }) => shown.includes(key)).map(
        ({ key, label, hint }) => (
          <div key={key} className="grid gap-3 @md:grid-cols-2">
            <AmountField
              label={label}
              hint={hint}
              amount={change[key]}
              autoFocus={key === justAdded}
              onChange={(amount) => onChange({ ...change, [key]: amount })}
            />
            {key === 'monthlySavingChange' && (
              <>
                <DateField
                  label="End date (optional)"
                  hint="The monthly change stops from this month on."
                  problem={
                    endsTooEarly
                      ? 'Choose a later month than the start, or the monthly change never applies.'
                      : undefined
                  }
                  date={endDate}
                  onChange={(date) => onChange({ ...change, endDate: date })}
                />
                <label className="flex items-start gap-2 text-sm @md:col-span-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                    checked={change.fixedPayment}
                    onChange={({ target }) =>
                      onChange({ ...change, fixedPayment: target.checked })
                    }
                  />
                  Fixed payment that never rises with inflation, such as a
                  mortgage
                </label>
              </>
            )}
          </div>
        ),
      )}
      {notShown.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          Add an amount:
          {notShown.map(({ key, label }) => (
            <Button
              key={key}
              variant="outline"
              size="sm"
              onClick={() => {
                setShown([...shown, key]);
                setJustAdded(key);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      {!isSaved && (
        <p className="text-sm text-muted-foreground">
          Saves once it has a name and a start date.
        </p>
      )}
      {isSaved && isConfirming && (
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
          <span className="mr-auto">Remove {displayName(change)}?</span>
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
      )}
      {!isConfirming && (
        <Button
          variant="ghost"
          size="sm"
          className="justify-self-end"
          onClick={() => (isSaved ? setIsConfirming(true) : onRemove())}
        >
          {isSaved ? 'Remove' : 'Cancel'}
        </Button>
      )}
    </div>
  );
};
