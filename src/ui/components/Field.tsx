import { useId, type ReactNode } from 'react';
import { Label } from './ui/label';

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

export const Field = ({ label, hint, problem, children }: FieldProps) => {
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
