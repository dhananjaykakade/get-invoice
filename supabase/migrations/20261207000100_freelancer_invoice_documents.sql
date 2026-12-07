create table invoice_workbench.freelancer_invoice_documents (
  like invoice_workbench.invoice_documents including all
);

alter table invoice_workbench.freelancer_invoice_documents
  alter column account_id type text,
  add constraint freelancer_document_account_check check (account_id ~ '^user_[A-Za-z0-9]+$' and length(account_id) <= 100),
  enable row level security;

grant select, insert on invoice_workbench.freelancer_invoice_documents to invoice_app;

create policy freelancer_document_read on invoice_workbench.freelancer_invoice_documents
  for select to invoice_app using (account_id = nullif(current_setting('invoice.freelancer', true), ''));

create policy freelancer_document_publish on invoice_workbench.freelancer_invoice_documents
  for insert to invoice_app with check (account_id = nullif(current_setting('invoice.freelancer', true), ''));
