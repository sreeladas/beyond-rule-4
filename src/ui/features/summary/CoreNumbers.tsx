import type { ReactNode } from 'react';
import type { CoastDate, CoastDates } from '../../../results/coast';
import { Button } from '../../components/ui/button';
import { Dialog, DialogTrigger } from '../../components/ui/dialog';
import { formatMonth, formatReachedMonth } from '../../format/dates';
import { formatWholeMoney } from '../../format/money';
import { usePlan } from '../../state/usePlan';
import { ProfileContent } from '../profile/ProfileDialog';

const CoreNumber = ({
  name,
  value,
  children,
}: {
  name: string;
  value: ReactNode;
  children?: ReactNode;
}) => (
  <div>
    <dt className="text-sm text-muted-foreground">{name}</dt>
    <dd>
      <p className="text-2xl font-semibold">{value}</p>
      {children && (
        <div className="mt-1 text-sm text-muted-foreground">{children}</div>
      )}
    </dd>
  </div>
);

const OtherRetirement = ({
  label,
  coast,
}: {
  label: string;
  coast: CoastDate;
}) => (
  <p>
    {label}:{' '}
    <span className="font-medium text-foreground">
      {coast.month === null
        ? 'not in time'
        : `stop saving in ${formatMonth(coast.month)}`}
    </span>
  </p>
);

const Coast = ({
  coast: { asPlanned, fiveYearsEarlier, fiveYearsLater },
}: {
  coast: CoastDates;
}) => {
  const retirement = formatMonth(asPlanned.retirementMonth);
  return (
    <CoreNumber
      name="Coast FI"
      value={
        <span className="text-4xl">
          {asPlanned.month === null
            ? 'Not in time'
            : formatMonth(asPlanned.month)}
        </span>
      }
    >
      <p>
        {asPlanned.month === null
          ? `Saving until ${retirement} isn’t enough to retire then.`
          : `You could stop saving then and still retire in ${retirement}.`}
      </p>
      <div className="mt-2">
        {fiveYearsEarlier && (
          <OtherRetirement
            label="Retiring 5 years earlier"
            coast={fiveYearsEarlier}
          />
        )}
        <OtherRetirement
          label="Retiring 5 years later"
          coast={fiveYearsLater}
        />
      </div>
    </CoreNumber>
  );
};

const CoastNeedsDates = () => (
  <CoreNumber
    name="Coast FI"
    value={
      <DialogTrigger asChild>
        <Button variant="outline">Add a retirement date</Button>
      </DialogTrigger>
    }
  >
    See when you could stop saving and still retire on time.
  </CoreNumber>
);

export const CoreNumbers = () => {
  const { forecast, currency } = usePlan();
  if (!forecast) return null;

  const { coast, needsRetirementDate, fiMonth, spending } = forecast;
  return (
    <Dialog>
      <dl className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr]">
        {coast && <Coast coast={coast} />}
        {needsRetirementDate && <CoastNeedsDates />}
        <CoreNumber name="FI" value={formatReachedMonth(fiMonth)} />
        <CoreNumber
          name="Yearly spending"
          value={formatWholeMoney(spending.now, currency)}
        >
          {spending.afterPlanChanges !== spending.now &&
            `${formatWholeMoney(spending.afterPlanChanges, currency)} after plan changes`}
        </CoreNumber>
      </dl>
      <ProfileContent />
    </Dialog>
  );
};
