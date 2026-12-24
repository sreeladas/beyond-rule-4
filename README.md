# fastFIREward

A Financial Independence (FIRE) forecasting tool that integrates with the YNAB (You Need A Budget) API.

Forked from [Beyond Rule 4](https://beyondrule4.jmmorrissey.com/) which received an [honorable mention](https://www.youneedabudget.com/announcing-the-ynab-api-contest-winners/) in the YNAB API contest.

## Features

- Projects when savings and investments can cover living expenses permanently
- Pulls account balances, contributions, and expenses directly from YNAB
- Coast FIRE, Lean FI, and full FI projections with tax-adjusted FIRE numbers
- Contribution adjustments for life events (promotions, house purchase, etc.)
- Expense impact analysis — see how each spending category affects your FI date
- Guided onboarding tour for new users
- Multi-currency support
- Works with sample data for users not connected to YNAB
- All data stays in the browser — nothing is stored on any server

## Dev Instructions

### Development server

```shell
docker compose run --rm dev npm ci
docker compose up -d dev
```

Navigate to http://localhost:4200.

### Hosting

Register a [YNAB OAuth application](https://app.ynab.com/settings/developer) that returns to `https://<your address>/connect`, and put both values in `.env`:

```shell
CLIENT_ID=<client ID from YNAB>
APP_URL=https://<your address>
```

Build and run the app on port 8080. Run this again after each `git pull`:

```shell
docker compose up -d --build fastfi
```

## YNAB Note Commands

Override values pulled from YNAB by adding commands to category or account notes:

| Command | Where | Effect |
|---------|-------|--------|
| `FF + amount` | Category/Account Notes | Override balance or contribution with a specific amount |
| `FF +` | Category/Account Notes | Include YNAB balance regardless of group name |
| `FF +m amount` | Account Notes | Log a monthly contribution from an account |
| `FF takehome amount` | Account Notes | Monthly pay after tax and RRSP/tax-deferred contributions (don't subtract TFSA or taxable). Once a partner retires, all household expenses are charged against it: any surplus is saved, any gap comes from RRSP contributions, then savings. Without it, that person keeps saving as today. Person = first word of account name |
| `FF FI amount` | Category Notes | Override the FI budget for a category |
| `FF LFI amount` | Category Notes | Override the Lean FI budget for a category |
