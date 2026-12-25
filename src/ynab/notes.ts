export type TaxType = 'tax-free' | 'tax-deferred' | 'taxable';

type AmountField =
  | 'fiSpending'
  | 'leanFiSpending'
  | 'balanceToCount'
  | 'monthlyContribution'
  | 'roomAvailable'
  | 'roomAddedPerYear'
  | 'annualIncome'
  | 'monthlyTakeHome';

export type NoteSettings = Partial<Record<AmountField, number>> & {
  taxType?: TaxType;
};

const TAX_TYPES = new Map<string, TaxType>([
  ['tax-free', 'tax-free'],
  ['taxfree', 'tax-free'],
  ['tfsa', 'tax-free'],
  ['roth', 'tax-free'],
  ['tax-deferred', 'tax-deferred'],
  ['taxdeferred', 'tax-deferred'],
  ['rrsp', 'tax-deferred'],
  ['401k', 'tax-deferred'],
  ['traditional', 'tax-deferred'],
  ['taxable', 'taxable'],
  ['investment', 'taxable'],
  ['brokerage', 'taxable'],
]);

const AMOUNT_FIELDS = new Map<string, AmountField>([
  ['f', 'fiSpending'],
  ['fi', 'fiSpending'],
  ['l', 'leanFiSpending'],
  ['lfi', 'leanFiSpending'],
  ['lean', 'leanFiSpending'],
  ['+', 'balanceToCount'],
  ['c', 'balanceToCount'],
  ['contribution', 'balanceToCount'],
  ['+m', 'monthlyContribution'],
  ['limit', 'roomAvailable'],
  ['roomlimit', 'roomAvailable'],
  ['growth', 'roomAddedPerYear'],
  ['roomgrowth', 'roomAddedPerYear'],
  ['income', 'annualIncome'],
  ['takehome', 'monthlyTakeHome'],
]);

const PREFIX_AT_WORD_START = /(?<!\p{L})ff/u;
const NAME_WITH_DIGITS = /^401k\b/;
const AMOUNT = /[+-]?\$?\s?(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?/;

function readCommand(text: string) {
  const command = text.replace(/[:\s]+/g, ' ').trim();
  const nameWithDigits = NAME_WITH_DIGITS.exec(command)?.[0] ?? '';
  const rest = command.slice(nameWithDigits.length);
  const match = AMOUNT.exec(rest);
  const isPlusAmount = match?.index === 0 && match[0].startsWith('+');
  const name = isPlusAmount
    ? '+'
    : (nameWithDigits + rest.slice(0, match?.index)).trim();
  const amount = match ? Number(match[0].replace(/[$,\s]/g, '')) : undefined;
  return { name, amount };
}

export function parseNote(
  note: string | null | undefined,
  amountWhenOmitted?: number,
): NoteSettings {
  const settings: NoteSettings = {};
  const commands = (note ?? '')
    .toLowerCase()
    .split(PREFIX_AT_WORD_START)
    .slice(1)
    .map(readCommand);

  for (const { name, amount = amountWhenOmitted } of commands) {
    const taxType = TAX_TYPES.get(name);
    if (taxType) settings.taxType = taxType;

    const field = AMOUNT_FIELDS.get(name);
    if (field && amount !== undefined) settings[field] = amount;
  }

  return settings;
}
