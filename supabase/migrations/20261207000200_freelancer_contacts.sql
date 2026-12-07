create table invoice_workbench.freelancer_contacts (
  account_id text not null check (account_id ~ '^user_[A-Za-z0-9]+$' and length(account_id) <= 100),
  id uuid not null,
  kind text not null check (kind in ('company', 'client')),
  details jsonb not null check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 4200),
  primary key (account_id, id),
  check ((kind = 'company') = (id = '00000000-0000-4000-8000-000000000001'))
);

alter table invoice_workbench.freelancer_contacts enable row level security;
grant select, insert, update on invoice_workbench.freelancer_contacts to invoice_app;
create policy freelancer_contact_owner on invoice_workbench.freelancer_contacts
  for all to invoice_app
  using (account_id = nullif(current_setting('invoice.freelancer', true), ''))
  with check (account_id = nullif(current_setting('invoice.freelancer', true), ''));
