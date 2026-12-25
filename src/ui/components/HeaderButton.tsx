import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from './ui/button';

interface HeaderButtonProps extends Omit<
  ComponentProps<typeof Button>,
  'children'
> {
  icon: LucideIcon;
  label: string;
}

export const HeaderButton = ({
  icon: Icon,
  label,
  ...props
}: HeaderButtonProps) => (
  <Button variant="outline" className="max-sm:w-8 max-sm:px-0" {...props}>
    <Icon aria-hidden className="sm:hidden" />
    <span className="max-sm:sr-only">{label}</span>
  </Button>
);
