begin;
create extension if not exists pgtap with schema extensions;
set local search_path to extensions, public;
grant usage on schema extensions to invoice_app;

select plan(12);

insert into auth.users (id, email) values
  ('00600000-0000-4000-8000-000000000001', 'invoice-owner-a@example.com'),
  ('00600000-0000-4000-8000-000000000002', 'invoice-owner-b@example.com'),
  ('00600000-0000-4000-8000-000000000003', 'invoice-billing@example.com'),
  ('00600000-0000-4000-8000-000000000004', 'invoice-inactive@example.com');

insert into invoice_workbench.agencies (id, owner_id, name) values
  ('00600000-0000-4000-8000-000000000011', '00600000-0000-4000-8000-000000000001', 'Agency A'),
  ('00600000-0000-4000-8000-000000000012', '00600000-0000-4000-8000-000000000002', 'Agency B');

insert into invoice_workbench.memberships (agency_id, user_id, role, active) values
  ('00600000-0000-4000-8000-000000000011', '00600000-0000-4000-8000-000000000001', 'owner', true),
  ('00600000-0000-4000-8000-000000000012', '00600000-0000-4000-8000-000000000002', 'owner', true),
  ('00600000-0000-4000-8000-000000000011', '00600000-0000-4000-8000-000000000003', 'billing', true),
  ('00600000-0000-4000-8000-000000000011', '00600000-0000-4000-8000-000000000004', 'billing', false);

insert into invoice_workbench.templates (agency_id, name, settings, company, is_default) values
  ('00600000-0000-4000-8000-000000000011', 'Local ledger', '{}', '{}', true),
  ('00600000-0000-4000-8000-000000000012', 'Private ledger', '{}', '{}', true);

insert into invoice_workbench.invoices (agency_id, id, number) values
  ('00600000-0000-4000-8000-000000000011', '00600000-0000-4000-8000-000000000021', 'A-001'),
  ('00600000-0000-4000-8000-000000000012', '00600000-0000-4000-8000-000000000022', 'B-001');

set local role invoice_app;
set local invoice.actor = '00600000-0000-4000-8000-000000000003';

select results_eq('select name from invoice_workbench.templates', array['Local ledger'], 'Billing reads only own agency templates');
select results_eq('select number from invoice_workbench.invoices', array['A-001'], 'Billing reads only own invoices');
select throws_ok($$insert into invoice_workbench.templates (agency_id, name, settings, company)
  values ('00600000-0000-4000-8000-000000000011', 'Unauthorized', '{}', '{}')$$, '42501', null, 'Billing cannot create a template');
select throws_ok($$insert into invoice_workbench.client_rules (agency_id, client_key, version, requirements)
  values ('00600000-0000-4000-8000-000000000011', 'test', 1, '{}')$$, '42501', null, 'Billing cannot save client policy');
select throws_ok($$insert into invoice_workbench.invoices (agency_id, number)
  values ('00600000-0000-4000-8000-000000000012', 'B-002')$$, '42501', null, 'Billing cannot write to another agency');
select lives_ok($$insert into invoice_workbench.versions (agency_id, invoice_id, actor_id, version, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
  values ('00600000-0000-4000-8000-000000000011', '00600000-0000-4000-8000-000000000021',
    '00600000-0000-4000-8000-000000000003', 1, repeat('a',64), 'test', '{}', '12345', 'tex', 'zip')$$, 'Billing can preserve a version in its agency');
select throws_ok($$insert into invoice_workbench.versions (agency_id, invoice_id, actor_id, version, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
  values ('00600000-0000-4000-8000-000000000011', '00600000-0000-4000-8000-000000000022',
    '00600000-0000-4000-8000-000000000003', 1, repeat('b',64), 'test', '{}', '12345', 'tex', 'zip')$$, '23503', null, 'A version cannot reference a foreign invoice');
select throws_ok('update invoice_workbench.versions set tex = null', '42501', null, 'Historical sources are immutable to the app role');
select throws_ok('delete from invoice_workbench.events', '42501', null, 'Audit history is immutable to the app role');

set local invoice.actor = '00600000-0000-4000-8000-000000000004';
select is_empty('select id from invoice_workbench.versions', 'Inactive billing members cannot read versions');

set local invoice.actor = '00600000-0000-4000-8000-000000000002';
select is_empty('select id from invoice_workbench.versions', 'Other agency owners cannot read private versions');

reset role;
set local role authenticated;
select throws_ok('select id from invoice_workbench.versions', '42501', null, 'Supabase browser role has no direct access to invoice artifacts');
reset role;

select * from finish();
rollback;
