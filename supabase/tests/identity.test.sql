begin;
create extension if not exists pgtap with schema extensions;
set local search_path to extensions, public;

select plan(6);

select col_is_pk('auth', 'users', 'id', 'Supabase user IDs are the canonical identity key');
select has_index('auth', 'users', 'users_email_partial_key', 'Auth indexes unique email identities');

set local role anon;
select throws_ok('select id from auth.users', '42501', null, 'Anonymous role cannot read identities');
select throws_ok('insert into auth.users default values', '42501', null, 'Anonymous role cannot create identities');
reset role;

set local role authenticated;
select throws_ok('select id from auth.users', '42501', null, 'Signed-in role cannot read identity records directly');
select throws_ok('update auth.users set email = null', '42501', null, 'Signed-in role cannot modify identity records directly');
reset role;

select * from finish();
rollback;
