import { useState } from 'react';
import { Button } from './ui/button';

interface RemoveButtonProps {
  name: string;
  asksFirst?: boolean;
  onRemove: () => void;
}

export const RemoveButton = ({
  name,
  asksFirst = true,
  onRemove,
}: RemoveButtonProps) => {
  const [isAsking, setIsAsking] = useState(false);

  if (!isAsking) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="justify-self-end"
        aria-label={`Remove ${name}`}
        onClick={() => (asksFirst ? setIsAsking(true) : onRemove())}
      >
        Remove
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
      <span className="mr-auto">Remove {name}?</span>
      <Button
        variant="outline"
        size="sm"
        autoFocus
        onClick={() => setIsAsking(false)}
      >
        Keep
      </Button>
      <Button variant="destructive" size="sm" onClick={onRemove}>
        Yes, remove
      </Button>
    </div>
  );
};
