create table invoice_workbench.freelancer_invoice_payment_events (
  account_id text not null,
  document_id uuid not null,
  version integer not null check (version > 0),
  paid boolean not null,
  recorded_at timestamptz not null default now(),
  primary key (account_id, document_id, version),
  foreign key (account_id, document_id)
    references invoice_workbench.freelancer_invoice_documents (account_id, id) on delete cascade
);

alter table invoice_workbench.freelancer_invoice_payment_events enable row level security;
grant select, insert on invoice_workbench.freelancer_invoice_payment_events to invoice_app;

create policy freelancer_payment_event_read on invoice_workbench.freelancer_invoice_payment_events
  for select to invoice_app using (account_id = nullif(current_setting('invoice.freelancer', true), ''));

create policy freelancer_payment_event_insert on invoice_workbench.freelancer_invoice_payment_events
  for insert to invoice_app with check (account_id = nullif(current_setting('invoice.freelancer', true), ''));
