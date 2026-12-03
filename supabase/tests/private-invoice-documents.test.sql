begin;
create extension if not exists pgtap with schema extensions;
set local search_path to extensions, public;
grant usage on schema extensions to invoice_app;

select plan(11);

insert into auth.users (id, email) values
  ('01300000-0000-4000-8000-000000000001', 'document-owner@example.com'),
  ('01300000-0000-4000-8000-000000000002', 'document-stranger@example.com');

set local role invoice_app;

set local invoice.actor = '01300000-0000-4000-8000-000000000001';
select lives_ok($$insert into invoice_workbench.invoice_documents (account_id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
  values ('01300000-0000-4000-8000-000000000001', repeat('a',64), 'test', '{}', '%PDF-', 'test source', 'zip')$$, 'Account can publish its own document');
select results_eq('select tex from invoice_workbench.invoice_documents', array['test source'], 'Owner can read stored source');
select throws_ok($$insert into invoice_workbench.invoice_documents (account_id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
  values ('01300000-0000-4000-8000-000000000002', repeat('b',64), 'test', '{}', '%PDF-', 'tex', 'zip')$$, '42501', null, 'Cannot publish into another account');
select throws_ok('update invoice_workbench.invoice_documents set tex = ''different''', '42501', null, 'Published source is immutable');
select throws_ok('delete from invoice_workbench.invoice_documents', '42501', null, 'App role cannot delete documents');

set local invoice.actor = '';
select is_empty('select id from invoice_workbench.invoice_documents', 'No actor means no visible documents');

set local invoice.actor = '01300000-0000-4000-8000-000000000002';
select is_empty('select id from invoice_workbench.invoice_documents', 'Other account cannot see the owner’s document');
select lives_ok($$insert into invoice_workbench.invoice_documents (account_id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
  values ('01300000-0000-4000-8000-000000000002', repeat('a',64), 'test', '{}', '%PDF-', 'another source', 'zip')$$, 'Equivalent content is scoped to the account');
select throws_ok($$insert into invoice_workbench.invoice_documents (account_id, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
  values ('01300000-0000-4000-8000-000000000002', repeat('a',64), 'test', '{}', '%PDF-', 'duplicate source', 'zip')$$, '23505', null, 'An account cannot publish the same input twice');

reset role;
set local role authenticated;
select throws_ok('select id from invoice_workbench.invoice_documents', '42501', null, 'Session JWT role has no direct access');
reset role;
set local role anon;
select throws_ok('select id from invoice_workbench.invoice_documents', '42501', null, 'Anonymous role has no direct access');
reset role;

select * from finish();
rollback;
