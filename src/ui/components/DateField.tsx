import { useState } from 'react';
import { Field } from './Field';
import { Input } from './ui/input';

interface DateFieldProps {
  label: string;
  hint?: string;
  problem?: string;
  isRequired?: boolean;
  date?: string;
  onChange: (date: string | undefined) => void;
}

export const DateField = ({
  label,
  hint,
  problem,
  isRequired,
  date,
  onChange,
}: DateFieldProps) => {
  const [isInvalid, setIsInvalid] = useState(false);
  return (
    <Field
      label={label}
      hint={hint}
      problem={
        isInvalid ? 'Enter a full date between 1900 and 2199.' : problem
      }
    >
      {(input) => (
        <Input
          {...input}
          type="date"
          required={isRequired}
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
