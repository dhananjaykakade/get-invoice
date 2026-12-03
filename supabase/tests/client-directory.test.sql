begin;
create extension if not exists pgtap with schema extensions;
set local search_path to extensions, public;
grant usage on schema extensions to invoice_app;
select plan(14);

insert into auth.users (id, email) values
  ('01000000-0000-4000-8000-000000000001', 'directory-owner@example.com'),
  ('01000000-0000-4000-8000-000000000002', 'directory-other@example.com'),
  ('01000000-0000-4000-8000-000000000003', 'directory-billing@example.com'),
  ('01000000-0000-4000-8000-000000000004', 'directory-revoked@example.com');
insert into invoice_workbench.agencies (id, owner_id, name) values
  ('01000000-0000-4000-8000-000000000011', '01000000-0000-4000-8000-000000000001', 'Directory A'),
  ('01000000-0000-4000-8000-000000000012', '01000000-0000-4000-8000-000000000002', 'Directory B');
insert into invoice_workbench.memberships (agency_id, user_id, role, active) values
  ('01000000-0000-4000-8000-000000000011', '01000000-0000-4000-8000-000000000001', 'owner', true),
  ('01000000-0000-4000-8000-000000000012', '01000000-0000-4000-8000-000000000002', 'owner', true),
  ('01000000-0000-4000-8000-000000000011', '01000000-0000-4000-8000-000000000003', 'billing', true),
  ('01000000-0000-4000-8000-000000000011', '01000000-0000-4000-8000-000000000004', 'billing', false);
insert into invoice_workbench.clients (agency_id, name) values ('01000000-0000-4000-8000-000000000012', 'Meridian');

set local role invoice_app;
set local invoice.actor = '01000000-0000-4000-8000-000000000001';
select is_empty('select name from invoice_workbench.clients', 'Owner cannot see another agency client');
select lives_ok($$insert into invoice_workbench.clients (agency_id, name) values ('01000000-0000-4000-8000-000000000011', 'Meridian')$$,
  'Recipient names may repeat across agencies');
select throws_ok($$insert into invoice_workbench.clients (agency_id, name) values ('01000000-0000-4000-8000-000000000011', 'MERIDIAN')$$,
  '23505', null, 'Client name is unique within an agency regardless of case');
select throws_ok($$insert into invoice_workbench.clients (agency_id, name) values ('01000000-0000-4000-8000-000000000012', 'Foreign')$$,
  '42501', null, 'Owner cannot insert into another agency');
select is_empty($$update invoice_workbench.clients set name = 'Foreign' where agency_id = '01000000-0000-4000-8000-000000000012' returning id$$,
  'Owner cannot edit another agency client');
select throws_ok('update invoice_workbench.clients set agency_id = gen_random_uuid()', '42501', null, 'The request role cannot move a client');
select throws_ok('delete from invoice_workbench.clients', '42501', null, 'The request role cannot delete a client');
select results_eq('update invoice_workbench.clients set archived = true, revision = revision + 1 returning archived', array[true], 'Owner can archive a client');
select results_eq('select revision from invoice_workbench.clients', array[2], 'The scoped row and revision are retained');

set local invoice.actor = '01000000-0000-4000-8000-000000000003';
select results_eq('select name from invoice_workbench.clients', array['Meridian'], 'Billing can read only its agency directory');
select is_empty('update invoice_workbench.clients set archived = false returning id', 'Billing cannot modify a client');
select throws_ok($$insert into invoice_workbench.clients (agency_id, name) values ('01000000-0000-4000-8000-000000000011', 'Unauthorized')$$,
  '42501', null, 'Billing cannot add a client');
set local invoice.actor = '01000000-0000-4000-8000-000000000004';
select is_empty('select id from invoice_workbench.clients', 'Revoked members cannot read the directory');

reset role;
set local role authenticated;
select throws_ok('select id from invoice_workbench.clients', '42501', null, 'Browser role cannot read the table directly');
reset role;
select * from finish();
rollback;
