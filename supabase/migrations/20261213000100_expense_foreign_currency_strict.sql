-- Tightens expenses_foreign_complete: in a check constraint a NULL counts as passing, so "amount and
-- currency but no rate" slipped through. Now the three columns are all present or all absent, explicitly.
alter table public.expenses drop constraint expenses_foreign_complete;

alter table public.expenses
  add constraint expenses_foreign_complete check (
    (original_amount_minor is null and original_currency is null and exchange_rate is null)
    or (
      original_amount_minor is not null and original_currency is not null and exchange_rate is not null
      and original_amount_minor > 0 and original_currency ~ '^[A-Z]{3}$' and exchange_rate > 0
    )
  );
