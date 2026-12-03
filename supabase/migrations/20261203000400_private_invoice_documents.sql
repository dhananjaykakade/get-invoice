create table invoice_workbench.invoice_documents (
  account_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  renderer_revision text not null,
  snapshot jsonb not null check (pg_column_size(snapshot) < 1400000),
  pdf bytea not null check (octet_length(pdf) between 5 and 2000000),
  tex text not null check (octet_length(tex) between 1 and 1000000),
  source_zip bytea not null check (octet_length(source_zip) between 1 and 2000000),
  created_at timestamptz not null default now(),
  primary key (account_id, id),
  unique (account_id, content_hash)
);

alter table invoice_workbench.invoice_documents enable row level security;
grant select, insert on invoice_workbench.invoice_documents to invoice_app;

create policy document_read on invoice_workbench.invoice_documents
  for select to invoice_app using (account_id = invoice_workbench.actor());

create policy document_publish on invoice_workbench.invoice_documents
  for insert to invoice_app with check (account_id = invoice_workbench.actor());
