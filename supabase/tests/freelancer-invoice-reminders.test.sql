begin;
set local search_path to extensions, public;
create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to invoice_app;
select plan(10);

set local role invoice_app;
set local invoice.freelancer = 'user_reminderowner';
insert into invoice_workbench.freelancer_invoice_documents
  (account_id, id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
values ('user_reminderowner','02200000-0000-4000-8000-000000000001',repeat('a',64),'test','{}','%PDF-','source','zip');
select lives_ok($$insert into invoice_workbench.freelancer_invoice_reminders (account_id,document_id,request_key)
  values ('user_reminderowner','02200000-0000-4000-8000-000000000001','02200000-0000-4000-8000-000000000002')$$, 'Owner reserves an attempt');
select results_eq('select state from invoice_workbench.freelancer_invoice_reminders', array['pending'], 'A new attempt starts pending');
select throws_ok($$insert into invoice_workbench.freelancer_invoice_reminders (account_id,document_id,request_key)
  values ('user_reminderowner','02200000-0000-4000-8000-000000000001','02200000-0000-4000-8000-000000000002')$$, '23505', null, 'An owner request key is unique');
select throws_ok($$insert into invoice_workbench.freelancer_invoice_reminders (account_id,document_id,request_key,state)
  values ('user_reminderowner','02200000-0000-4000-8000-000000000001','02200000-0000-4000-8000-000000000003','sent')$$, '42501', null, 'No attempt can start already sent');
select results_eq($$update invoice_workbench.freelancer_invoice_reminders set state='sent' returning state$$,
  array['sent'], 'An owner can record delivery acceptance');
select is_empty($$update invoice_workbench.freelancer_invoice_reminders set state='pending' returning state$$, 'A terminal attempt cannot be reset');

set local invoice.freelancer = 'user_reminderstranger';
select is_empty('select * from invoice_workbench.freelancer_invoice_reminders', 'Other account cannot see attempts');
select throws_ok($$insert into invoice_workbench.freelancer_invoice_reminders (account_id,document_id,request_key)
  values ('user_reminderowner','02200000-0000-4000-8000-000000000001','02200000-0000-4000-8000-000000000003')$$, '42501', null, 'Other account cannot reserve for the owner');
select throws_ok($$insert into invoice_workbench.freelancer_invoice_reminders (account_id,document_id,request_key)
  values ('user_reminderstranger','02200000-0000-4000-8000-000000000001','02200000-0000-4000-8000-000000000003')$$, '23503', null, 'Document reference must belong to the same account');
reset role;
set local role authenticated;
select throws_ok('select * from invoice_workbench.freelancer_invoice_reminders', '42501', null, 'Browser role has no direct access');
reset role;
select * from finish();
rollback;
