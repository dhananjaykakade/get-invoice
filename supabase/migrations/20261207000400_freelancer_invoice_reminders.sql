create table invoice_workbench.freelancer_invoice_reminders (
  account_id text not null,
  document_id uuid not null,
  request_key uuid not null,
  state text not null default 'pending' check (state in ('pending','sent','failed','unconfirmed')),
  created_at timestamptz not null default now(),
  primary key (account_id, request_key),
  foreign key (account_id, document_id)
    references invoice_workbench.freelancer_invoice_documents (account_id, id) on delete cascade
);

create index freelancer_reminders_account_time
  on invoice_workbench.freelancer_invoice_reminders (account_id, created_at desc);
create index freelancer_reminders_invoice_time
  on invoice_workbench.freelancer_invoice_reminders (account_id, document_id, created_at desc);

alter table invoice_workbench.freelancer_invoice_reminders enable row level security;
grant select, insert on invoice_workbench.freelancer_invoice_reminders to invoice_app;
grant update (state) on invoice_workbench.freelancer_invoice_reminders to invoice_app;

create policy freelancer_reminder_read on invoice_workbench.freelancer_invoice_reminders
  for select to invoice_app using (account_id = nullif(current_setting('invoice.freelancer', true), ''));
create policy freelancer_reminder_reserve on invoice_workbench.freelancer_invoice_reminders
  for insert to invoice_app with check (account_id = nullif(current_setting('invoice.freelancer', true), '') and state = 'pending');
create policy freelancer_reminder_finish on invoice_workbench.freelancer_invoice_reminders
  for update to invoice_app using (account_id = nullif(current_setting('invoice.freelancer', true), '') and state = 'pending')
  with check (account_id = nullif(current_setting('invoice.freelancer', true), '') and state in ('sent','failed','unconfirmed'));
