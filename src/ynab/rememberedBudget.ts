import type { Snapshot } from './load';

// Raise the number when Snapshot changes shape: a tab left open across an
// update still holds the old one.
const BUDGET_KEY = 'ynab_budget_1';

export const forgetBudget = () => window.sessionStorage.removeItem(BUDGET_KEY);

export const rememberBudget = (snapshot: Snapshot) => {
  try {
    window.sessionStorage.setItem(BUDGET_KEY, JSON.stringify(snapshot));
  } catch {
    // Browsers allow about 5 MB, which a long budget history could pass.
    forgetBudget();
  }
};

export const rememberedBudget = (
  budgetId: string | undefined,
): Snapshot | undefined => {
  const saved = window.sessionStorage.getItem(BUDGET_KEY);
  if (saved === null) return undefined;
  const snapshot = JSON.parse(saved) as Snapshot;
  return snapshot.budgetId === budgetId ? snapshot : undefined;
};
