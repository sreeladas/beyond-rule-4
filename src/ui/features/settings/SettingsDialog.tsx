import { SettingsIcon } from 'lucide-react';
import { useState } from 'react';
import { Field } from '@/components/Field';
import { HeaderButton } from '@/components/HeaderButton';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { usePlan } from '@/state/usePlan';

const MAX_PERCENT = 99;

interface PercentFieldProps {
  label: string;
  hint: string;
  min: number;
  percent: number;
  onChange: (percent: number) => void;
}

const PercentField = ({
  label,
  hint,
  min,
  percent,
  onChange,
}: PercentFieldProps) => {
  const [isInvalid, setIsInvalid] = useState(false);
  return (
    <Field
      label={`${label} (%)`}
      hint={hint}
      problem={
        isInvalid ? `Enter a number from ${min} to ${MAX_PERCENT}.` : undefined
      }
    >
      {(input) => (
        <Input
          {...input}
          type="number"
          inputMode="decimal"
          required
          min={min}
          max={MAX_PERCENT}
          step="any"
          defaultValue={percent}
          onChange={({ target }) => {
            if (!target.validity.valid) return;
            setIsInvalid(false);
            onChange(target.valueAsNumber);
          }}
          onBlur={({ target }) => setIsInvalid(!target.validity.valid)}
        />
      )}
    </Field>
  );
};

const AssumptionsEditor = () => {
  const { settings, dispatch } = usePlan();
  return (
    <>
      <PercentField
        label="Withdrawal rate"
        hint="The share of your savings you plan to spend each year once you reach FI."
        min={0.1}
        percent={settings.withdrawalRatePercent}
        onChange={(withdrawalRatePercent) =>
          dispatch({
            type: 'change-settings',
            changes: { withdrawalRatePercent },
          })
        }
      />
      <PercentField
        label="Buffer on spending"
        hint="Raises your FI and Coast FI numbers by this much, without changing what you save."
        min={0}
        percent={settings.spendingBufferPercent}
        onChange={(spendingBufferPercent) =>
          dispatch({
            type: 'change-settings',
            changes: { spendingBufferPercent },
          })
        }
      />
      <PercentField
        label="Expected return, after inflation"
        hint="If you expect 9.5% a year and inflation is 2.5%, enter 7."
        min={0}
        percent={settings.annualReturnPercent}
        onChange={(annualReturnPercent) =>
          dispatch({
            type: 'change-settings',
            changes: { annualReturnPercent },
          })
        }
      />
      <PercentField
        label="Inflation"
        hint="Reduces what your future contributions are worth. Spending and returns are already adjusted for it."
        min={0}
        percent={settings.inflationPercent}
        onChange={(inflationPercent) =>
          dispatch({ type: 'change-settings', changes: { inflationPercent } })
        }
      />
      <PercentField
        label="Yearly contribution increase"
        hint="How much more you save each year. Take-home pay rises by the same amount. Below inflation, both lose value over time."
        min={0}
        percent={settings.contributionGrowthPercent}
        onChange={(contributionGrowthPercent) =>
          dispatch({
            type: 'change-settings',
            changes: { contributionGrowthPercent },
          })
        }
      />
    </>
  );
};

const ShowSetupSteps = () => {
  const { dispatch } = usePlan();
  return (
    <DialogClose asChild>
      <Button
        variant="outline"
        className="justify-self-start"
        onClick={() => dispatch({ type: 'open-tour' })}
      >
        Show setup steps
      </Button>
    </DialogClose>
  );
};

export const SettingsDialog = () => (
  <Dialog>
    <DialogTrigger asChild>
      <HeaderButton icon={SettingsIcon} label="Settings" />
    </DialogTrigger>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Settings</DialogTitle>
        <DialogDescription>
          Your assumptions about the world. Changes save as you type.
        </DialogDescription>
      </DialogHeader>
      <AssumptionsEditor />
      <ShowSetupSteps />
    </DialogContent>
  </Dialog>
);
