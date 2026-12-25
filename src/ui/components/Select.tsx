import type { ComponentProps } from 'react';

export const Select = (props: Omit<ComponentProps<'select'>, 'className'>) => (
  <select
    className="h-8 min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
    {...props}
  />
);
