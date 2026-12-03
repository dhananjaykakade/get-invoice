begin;
create extension if not exists pgtap with schema extensions;
set local search_path to extensions, public;
grant usage on schema extensions to invoice_app;
select plan(18);

insert into auth.users (id, email, email_confirmed_at) values
  ('00900000-0000-4000-8000-000000000001', 'membership-owner@example.com', now()),
  ('00900000-0000-4000-8000-000000000002', 'membership-other@example.com', now()),
  ('00900000-0000-4000-8000-000000000003', 'membership-billing@example.com', now()),
  ('00900000-0000-4000-8000-000000000004', 'membership-unconfirmed@example.com', null);
insert into invoice_workbench.agencies (id, owner_id, name) values
  ('00900000-0000-4000-8000-000000000011', '00900000-0000-4000-8000-000000000001', 'Roster A'),
  ('00900000-0000-4000-8000-000000000012', '00900000-0000-4000-8000-000000000002', 'Roster B');
insert into invoice_workbench.memberships (agency_id, user_id, role) values
  ('00900000-0000-4000-8000-000000000011', '00900000-0000-4000-8000-000000000001', 'owner'),
  ('00900000-0000-4000-8000-000000000012', '00900000-0000-4000-8000-000000000002', 'owner');

set local role invoice_app;
set local invoice.actor = '00900000-0000-4000-8000-000000000001';
select throws_ok('select email from auth.users', '42501', null, 'No direct account directory access');
select throws_ok('update invoice_workbench.memberships set active=false', '42501', null, 'No direct access state mutation');
select throws_ok($$select * from invoice_workbench.list_agency_members('00900000-0000-4000-8000-000000000012')$$, '42501', null, 'Owner cannot list a foreign agency');
select throws_ok($$select invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000012', 'membership-billing@example.com', null, null)$$, '42501', null, 'Owner cannot grant access to a foreign agency');
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', null, '00900000-0000-4000-8000-000000000002', false), 'MEMBER_NOT_FOUND', 'A target outside the agency is unavailable');
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', null, '00900000-0000-4000-8000-000000000001', false), 'OWNER_PROTECTED', 'Owner cannot revoke own access');
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', 'membership-unconfirmed@example.com', null, null), 'ACCOUNT_NOT_FOUND', 'Unconfirmed accounts are ineligible');
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', 'MEMBERSHIP-BILLING@example.com', null, null), 'CHANGED', 'Owner grants billing access by normalized email');
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', 'membership-billing@example.com', null, null), 'UNCHANGED', 'Repeat grant is a no-op');
select results_eq($$select role from invoice_workbench.list_agency_members('00900000-0000-4000-8000-000000000011')$$, array['owner','billing'], 'Owner sees only the selected roster');

set local invoice.actor = '00900000-0000-4000-8000-000000000003';
select throws_ok($$select * from invoice_workbench.list_agency_members('00900000-0000-4000-8000-000000000011')$$, '42501', null, 'Billing member cannot read roster');
select throws_ok($$select invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', null, '00900000-0000-4000-8000-000000000003', false)$$, '42501', null, 'Billing member cannot mutate membership');
select is_empty($$select action from invoice_workbench.events where action like 'membership.%'$$, 'Billing member cannot view membership audit events');

set local invoice.actor = '00900000-0000-4000-8000-000000000001';
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', null, '00900000-0000-4000-8000-000000000003', false), 'CHANGED', 'Owner revokes billing access');
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', null, '00900000-0000-4000-8000-000000000003', false), 'UNCHANGED', 'A repeated revoke is a no-op');
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', 'membership-billing@example.com', null, null), 'MEMBER_REVOKED', 'Grant does not silently restore access');
select is(invoice_workbench.change_agency_member('00900000-0000-4000-8000-000000000011', null, '00900000-0000-4000-8000-000000000003', true), 'CHANGED', 'Owner restores the same membership');
select results_eq($$select action from invoice_workbench.events where action like 'membership.%' order by action$$,
  array['membership.granted','membership.restored','membership.revoked'], 'Only actual transitions produce audit events');

reset role;
select * from finish();
rollback;
