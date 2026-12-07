-- Multi-currency expenses. An expense can record what was actually paid in another currency, with the
-- exchange rate the person entered, locked at the time. amount_minor stays in the TRIP's currency
-- (the converted amount), so totals, budgets, splits and balances need no change.
--
-- All three columns are filled or all empty. Nothing existing changes; installed app versions ignore them.
alter table public.expenses
  add column original_amount_minor bigint,
  add column original_currency     text,
  add column exchange_rate         numeric(18, 6),
  add constraint expenses_foreign_complete check (
    (original_amount_minor is null and original_currency is null and exchange_rate is null)
    or (original_amount_minor > 0 and original_currency ~ '^[A-Z]{3}$' and exchange_rate > 0)
  );

comment on column public.expenses.original_amount_minor is 'What was paid, in original_currency minor units. Null: paid in the trip''s currency.';
comment on column public.expenses.original_currency is 'ISO 4217 code of the currency actually paid in.';
comment on column public.expenses.exchange_rate is 'Trip-currency units per 1 unit of original_currency, as entered and locked for this expense.';
