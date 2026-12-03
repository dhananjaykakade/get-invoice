begin;
create extension if not exists pgtap with schema extensions;
set local search_path to extensions, public;
grant usage on schema extensions to invoice_app;
select plan(11);

insert into auth.users (id, email) values
  ('01100000-0000-4000-8000-000000000001', 'rules-owner@example.com'),
  ('01100000-0000-4000-8000-000000000002', 'rules-other@example.com'),
  ('01100000-0000-4000-8000-000000000003', 'rules-billing@example.com');
insert into invoice_workbench.agencies (id, owner_id, name) values
  ('01100000-0000-4000-8000-000000000011', '01100000-0000-4000-8000-000000000001', 'Rules A'),
  ('01100000-0000-4000-8000-000000000012', '01100000-0000-4000-8000-000000000002', 'Rules B');
insert into invoice_workbench.memberships (agency_id, user_id, role) values
  ('01100000-0000-4000-8000-000000000011', '01100000-0000-4000-8000-000000000001', 'owner'),
  ('01100000-0000-4000-8000-000000000012', '01100000-0000-4000-8000-000000000002', 'owner'),
  ('01100000-0000-4000-8000-000000000011', '01100000-0000-4000-8000-000000000003', 'billing');
insert into invoice_workbench.clients (agency_id, id, name, archived) values
  ('01100000-0000-4000-8000-000000000011', '01100000-0000-4000-8000-000000000021', 'Meridian', false),
  ('01100000-0000-4000-8000-000000000011', '01100000-0000-4000-8000-000000000022', 'Retired', true),
  ('01100000-0000-4000-8000-000000000012', '01100000-0000-4000-8000-000000000023', 'Meridian', false);
insert into invoice_workbench.invoices (agency_id, id, number) values
  ('01100000-0000-4000-8000-000000000011', '01100000-0000-4000-8000-000000000031', 'RULES-001');
insert into invoice_workbench.client_rules (agency_id, client_key, version, requirements) values
  ('01100000-0000-4000-8000-000000000011', 'meridian', 1, '{}');
insert into invoice_workbench.directory_client_rules (agency_id, client_id, version, requirements) values
  ('01100000-0000-4000-8000-000000000012', '01100000-0000-4000-8000-000000000023', 1, '{}');

set local role invoice_app;
set local invoice.actor = '01100000-0000-4000-8000-000000000001';
select is_empty('select client_id from invoice_workbench.directory_client_rules', 'Owner cannot see the foreign directory policy');
select lives_ok($$insert into invoice_workbench.directory_client_rules (agency_id,client_id,version,requirements)
  values ('01100000-0000-4000-8000-000000000011','01100000-0000-4000-8000-000000000021',1,'{}')$$, 'Owner creates a policy for an active client');
select throws_ok($$insert into invoice_workbench.directory_client_rules (agency_id,client_id,version,requirements)
  values ('01100000-0000-4000-8000-000000000011','01100000-0000-4000-8000-000000000022',1,'{}')$$, '42501', null, 'Archived clients cannot receive rule edits');
select throws_ok('update invoice_workbench.directory_client_rules set requirements = ''{}''', '42501', null, 'Directory policy revisions are immutable');
select throws_ok($$insert into invoice_workbench.directory_client_rules (agency_id,client_id,version,requirements)
  values ('01100000-0000-4000-8000-000000000011','01100000-0000-4000-8000-000000000023',2,'{}')$$, '42501', null, 'A foreign client cannot receive a policy in this agency');

set local invoice.actor = '01100000-0000-4000-8000-000000000003';
select results_eq('select client_id::text from invoice_workbench.directory_client_rules', array['01100000-0000-4000-8000-000000000021'], 'Billing can read its own policies');
select throws_ok($$insert into invoice_workbench.directory_client_rules (agency_id,client_id,version,requirements)
  values ('01100000-0000-4000-8000-000000000011','01100000-0000-4000-8000-000000000021',2,'{}')$$, '42501', null, 'Billing cannot add a revision');
select lives_ok($$insert into invoice_workbench.versions (agency_id,invoice_id,actor_id,version,content_hash,renderer_revision,snapshot,pdf,tex,source_zip,client_key,rule_version)
  values ('01100000-0000-4000-8000-000000000011','01100000-0000-4000-8000-000000000031','01100000-0000-4000-8000-000000000003',1,repeat('a',64),'test','{}','12345','tex','zip','meridian',1)$$,
  'Legacy invoice versions still reference their original rule series');
select lives_ok($$insert into invoice_workbench.versions (agency_id,invoice_id,actor_id,version,content_hash,renderer_revision,snapshot,pdf,tex,source_zip,client_id,directory_rule_version)
  values ('01100000-0000-4000-8000-000000000011','01100000-0000-4000-8000-000000000031','01100000-0000-4000-8000-000000000003',2,repeat('b',64),'test','{}','12345','tex','zip','01100000-0000-4000-8000-000000000021',1)$$,
  'A directory invoice references a specific local rule revision');
select throws_ok($$insert into invoice_workbench.versions (agency_id,invoice_id,actor_id,version,content_hash,renderer_revision,snapshot,pdf,tex,source_zip,client_id,directory_rule_version)
  values ('01100000-0000-4000-8000-000000000011','01100000-0000-4000-8000-000000000031','01100000-0000-4000-8000-000000000003',3,repeat('c',64),'test','{}','12345','tex','zip','01100000-0000-4000-8000-000000000023',1)$$,
  '23503', null, 'Foreign directory revisions cannot be attached to a version');
select throws_ok($$insert into invoice_workbench.versions (agency_id,invoice_id,actor_id,version,content_hash,renderer_revision,snapshot,pdf,tex,source_zip,client_id,directory_rule_version)
  values ('01100000-0000-4000-8000-000000000011','01100000-0000-4000-8000-000000000031','01100000-0000-4000-8000-000000000003',3,repeat('d',64),'test','{}','12345','tex','zip','01100000-0000-4000-8000-000000000021',999)$$,
  '23503', null, 'A nonexistent revision cannot be attached to a version');

reset role;
select * from finish();
rollback;
