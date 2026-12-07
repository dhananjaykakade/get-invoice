begin;
set local search_path to extensions, public;
create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to invoice_app;
select plan(8);

set local role invoice_app;
set local invoice.freelancer = 'user_contactowner';
select lives_ok($$insert into invoice_workbench.freelancer_contacts (account_id,id,kind,details)
  values ('user_contactowner','01900000-0000-4000-8000-000000000001','client','{"name":"Client"}')$$, 'Owner can save a client');
select results_eq('select details->>''name'' from invoice_workbench.freelancer_contacts', array['Client'], 'Owner can read their client');
select lives_ok('update invoice_workbench.freelancer_contacts set details=''{"name":"Updated"}''', 'Owner can update their client');
select throws_ok('delete from invoice_workbench.freelancer_contacts', '42501', null, 'App role has no deletion grant');

set local invoice.freelancer = 'user_other';
select is_empty('select id from invoice_workbench.freelancer_contacts', 'Other account cannot read the client');
select is_empty('update invoice_workbench.freelancer_contacts set details=''{}'' returning id', 'Other account cannot update the client');
select throws_ok($$insert into invoice_workbench.freelancer_contacts (account_id,id,kind,details)
  values ('user_contactowner','01900000-0000-4000-8000-000000000002','client','{"name":"Injected"}')$$,
  '42501', null, 'Other account cannot create contacts in the owner account');

reset role;
set local role authenticated;
select throws_ok('select id from invoice_workbench.freelancer_contacts', '42501', null, 'Browser role has no direct contact access');
reset role;
select * from finish();
rollback;
