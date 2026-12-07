begin;
set local search_path to extensions, public;
create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to invoice_app;

select plan(9);
set local role invoice_app;
set local invoice.freelancer = 'user_owner';
set local invoice.actor = '';

select lives_ok($$insert into invoice_workbench.freelancer_invoice_documents
  (account_id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
  values ('user_owner', repeat('a',64), 'test', '{}', '%PDF-', 'owner source', 'zip')$$,
  'Verified freelancer context can publish its own document');
select results_eq('select tex from invoice_workbench.freelancer_invoice_documents', array['owner source'], 'Freelancer can read their own source');
select throws_ok($$insert into invoice_workbench.freelancer_invoice_documents
  (account_id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
  values ('user_other', repeat('a',64), 'test', '{}', '%PDF-', 'source', 'zip')$$,
  '42501', null, 'Cannot publish for another freelancer');
select throws_ok('update invoice_workbench.freelancer_invoice_documents set tex = ''other''', '42501', null, 'Published documents are immutable');
select throws_ok('delete from invoice_workbench.freelancer_invoice_documents', '42501', null, 'App role cannot delete published documents');

set local invoice.freelancer = 'user_other';
select is_empty('select id from invoice_workbench.freelancer_invoice_documents', 'Another freelancer cannot read the document');
set local invoice.freelancer = '';
set local invoice.actor = '01300000-0000-4000-8000-000000000001';
select is_empty('select id from invoice_workbench.freelancer_invoice_documents', 'Agency identity does not establish freelancer ownership');

reset role;
set local role authenticated;
select throws_ok('select id from invoice_workbench.freelancer_invoice_documents', '42501', null, 'Browser session role cannot query artifacts');
reset role;
set local role anon;
select throws_ok('select id from invoice_workbench.freelancer_invoice_documents', '42501', null, 'Anonymous role cannot query artifacts');
reset role;
select * from finish();
rollback;
