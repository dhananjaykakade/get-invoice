begin;
set local search_path to extensions, public;
create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to invoice_app;
select plan(9);

set local role invoice_app;
set local invoice.freelancer = 'user_paymentowner';
insert into invoice_workbench.freelancer_invoice_documents
  (account_id, id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
values ('user_paymentowner','02100000-0000-4000-8000-000000000001',repeat('a',64),'test','{}','%PDF-','source','zip');
select lives_ok($$insert into invoice_workbench.freelancer_invoice_payment_events (account_id,document_id,version,paid)
  values ('user_paymentowner','02100000-0000-4000-8000-000000000001',1,true),
         ('user_paymentowner','02100000-0000-4000-8000-000000000001',2,false)$$,
  'Owner records payment and its correction as separate events');
select results_eq('select paid from invoice_workbench.freelancer_invoice_payment_events order by version',
  array[true,false], 'Owner sees both immutable events');
select throws_ok($$insert into invoice_workbench.freelancer_invoice_payment_events (account_id,document_id,version,paid)
  values ('user_paymentowner','02100000-0000-4000-8000-000000000001',2,false)$$,
  '23505', null, 'One event per document and version');
select throws_ok('update invoice_workbench.freelancer_invoice_payment_events set paid=true', '42501', null, 'Existing events cannot be edited by the app');
select throws_ok('delete from invoice_workbench.freelancer_invoice_payment_events', '42501', null, 'Existing events cannot be deleted by the app');

set local invoice.freelancer = 'user_paymentstranger';
select is_empty('select * from invoice_workbench.freelancer_invoice_payment_events', 'Other account cannot see payment events');
select throws_ok($$insert into invoice_workbench.freelancer_invoice_payment_events (account_id,document_id,version,paid)
  values ('user_paymentowner','02100000-0000-4000-8000-000000000001',3,true)$$,
  '42501', null, 'Other account cannot act as owner');
select throws_ok($$insert into invoice_workbench.freelancer_invoice_payment_events (account_id,document_id,version,paid)
  values ('user_paymentstranger','02100000-0000-4000-8000-000000000001',1,true)$$,
  '23503', null, 'Document reference must belong to the same account');

reset role;
set local role authenticated;
select throws_ok('select * from invoice_workbench.freelancer_invoice_payment_events', '42501', null, 'Browser role has no direct access');
reset role;
select * from finish();
rollback;
