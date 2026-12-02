create schema invoice_workbench;
revoke all on schema invoice_workbench from public;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'invoice_app') then
    create role invoice_app nologin noinherit;
  end if;
end $$;
grant usage on schema invoice_workbench to invoice_app;

create function invoice_workbench.actor() returns uuid
language sql stable set search_path = '' as
$$ select nullif(current_setting('invoice.actor', true), '')::uuid $$;
revoke execute on function invoice_workbench.actor() from public;
grant execute on function invoice_workbench.actor() to invoice_app;

create table invoice_workbench.agencies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id),
  name text not null check (length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table invoice_workbench.memberships (
  agency_id uuid not null references invoice_workbench.agencies(id),
  user_id uuid not null references auth.users(id),
  role text not null check (role in ('owner', 'billing')),
  active boolean not null default true,
  primary key (agency_id, user_id)
);

create function invoice_workbench.has_membership(target uuid, owner_only boolean default false) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from invoice_workbench.memberships
    where agency_id = target and user_id = invoice_workbench.actor() and active
    and (not owner_only or role = 'owner'))
$$;
revoke execute on function invoice_workbench.has_membership(uuid, boolean) from public;
grant execute on function invoice_workbench.has_membership(uuid, boolean) to invoice_app;

create table invoice_workbench.templates (
  id uuid not null default gen_random_uuid(),
  agency_id uuid not null references invoice_workbench.agencies(id),
  name text not null check (length(name) between 1 and 70),
  settings jsonb not null check (pg_column_size(settings) < 8192),
  company jsonb not null check (pg_column_size(company) < 8192),
  is_default boolean not null default false,
  primary key (agency_id, id)
);
create unique index invoice_template_name on invoice_workbench.templates (agency_id, lower(name));
create unique index invoice_template_default on invoice_workbench.templates (agency_id) where is_default;

create table invoice_workbench.client_rules (
  agency_id uuid not null references invoice_workbench.agencies(id),
  client_key text not null check (length(client_key) between 1 and 160),
  version integer not null check (version > 0),
  requirements jsonb not null check (pg_column_size(requirements) < 8192),
  created_at timestamptz not null default now(),
  primary key (agency_id, client_key, version)
);

create table invoice_workbench.invoices (
  id uuid not null default gen_random_uuid(),
  agency_id uuid not null references invoice_workbench.agencies(id),
  number text not null check (length(number) between 1 and 48),
  primary key (agency_id, id),
  unique (agency_id, number)
);

create table invoice_workbench.versions (
  id uuid not null default gen_random_uuid(),
  agency_id uuid not null references invoice_workbench.agencies(id),
  invoice_id uuid not null,
  actor_id uuid not null,
  version integer not null check (version > 0),
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  renderer_revision text not null,
  client_key text,
  rule_version integer,
  snapshot jsonb not null check (pg_column_size(snapshot) < 1400000),
  pdf bytea not null check (octet_length(pdf) between 5 and 2000000),
  tex text not null check (octet_length(tex) between 1 and 1000000),
  source_zip bytea not null check (octet_length(source_zip) between 1 and 2000000),
  created_at timestamptz not null default now(),
  primary key (agency_id, id),
  unique (agency_id, content_hash),
  unique (agency_id, invoice_id, version),
  foreign key (agency_id, invoice_id) references invoice_workbench.invoices(agency_id, id),
  foreign key (agency_id, actor_id) references invoice_workbench.memberships(agency_id, user_id),
  foreign key (agency_id, client_key, rule_version) references invoice_workbench.client_rules(agency_id, client_key, version),
  check ((client_key is null) = (rule_version is null))
);

create table invoice_workbench.events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references invoice_workbench.agencies(id),
  actor_id uuid not null,
  action text not null check (action in ('draft.generated', 'template.created', 'template.renamed', 'template.deleted', 'template.default', 'template.updated', 'rule.saved')),
  subject text not null check (length(subject) between 1 and 160),
  created_at timestamptz not null default now(),
  foreign key (agency_id, actor_id) references invoice_workbench.memberships(agency_id, user_id)
);

alter table invoice_workbench.agencies enable row level security;
alter table invoice_workbench.memberships enable row level security;
alter table invoice_workbench.templates enable row level security;
alter table invoice_workbench.client_rules enable row level security;
alter table invoice_workbench.invoices enable row level security;
alter table invoice_workbench.versions enable row level security;
alter table invoice_workbench.events enable row level security;

grant select, insert on invoice_workbench.agencies, invoice_workbench.memberships,
  invoice_workbench.client_rules, invoice_workbench.invoices, invoice_workbench.versions, invoice_workbench.events to invoice_app;
grant select, insert, update, delete on invoice_workbench.templates to invoice_app;

create policy agency_read on invoice_workbench.agencies for select to invoice_app
  using (owner_id = invoice_workbench.actor() or invoice_workbench.has_membership(id));
create policy agency_create on invoice_workbench.agencies for insert to invoice_app
  with check (owner_id = invoice_workbench.actor());
create policy membership_read on invoice_workbench.memberships for select to invoice_app
  using (user_id = invoice_workbench.actor());
create policy membership_bootstrap on invoice_workbench.memberships for insert to invoice_app
  with check (user_id = invoice_workbench.actor() and role = 'owner' and active and exists (
    select 1 from invoice_workbench.agencies where id = agency_id and owner_id = invoice_workbench.actor()));
create policy template_read on invoice_workbench.templates for select to invoice_app
  using (invoice_workbench.has_membership(agency_id));
create policy template_owner on invoice_workbench.templates for all to invoice_app
  using (invoice_workbench.has_membership(agency_id, true)) with check (invoice_workbench.has_membership(agency_id, true));
create policy rule_read on invoice_workbench.client_rules for select to invoice_app
  using (invoice_workbench.has_membership(agency_id));
create policy rule_write on invoice_workbench.client_rules for insert to invoice_app
  with check (invoice_workbench.has_membership(agency_id, true));
create policy invoice_read on invoice_workbench.invoices for select to invoice_app
  using (invoice_workbench.has_membership(agency_id));
create policy invoice_create on invoice_workbench.invoices for insert to invoice_app
  with check (invoice_workbench.has_membership(agency_id));
create policy version_read on invoice_workbench.versions for select to invoice_app
  using (invoice_workbench.has_membership(agency_id));
create policy version_create on invoice_workbench.versions for insert to invoice_app
  with check (invoice_workbench.has_membership(agency_id) and actor_id = invoice_workbench.actor());
create policy event_read on invoice_workbench.events for select to invoice_app
  using (invoice_workbench.has_membership(agency_id));
create policy event_write on invoice_workbench.events for insert to invoice_app
  with check (invoice_workbench.has_membership(agency_id) and actor_id = invoice_workbench.actor());
