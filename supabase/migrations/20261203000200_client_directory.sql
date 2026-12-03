create table invoice_workbench.clients (
  agency_id uuid not null references invoice_workbench.agencies(id),
  id uuid not null default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160 and name = btrim(name)),
  address text not null default '' check (char_length(address) <= 420),
  email text not null default '' check (char_length(email) <= 120),
  tax_id text not null default '' check (char_length(tax_id) <= 100),
  archived boolean not null default false,
  revision integer not null default 1 check (revision > 0),
  primary key (agency_id, id)
);
create unique index clients_agency_name on invoice_workbench.clients (agency_id, lower(name));

alter table invoice_workbench.clients enable row level security;
grant select, insert on invoice_workbench.clients to invoice_app;
grant update (name, address, email, tax_id, archived, revision) on invoice_workbench.clients to invoice_app;

create policy clients_read on invoice_workbench.clients for select to invoice_app
  using (invoice_workbench.has_membership(agency_id));
create policy clients_add on invoice_workbench.clients for insert to invoice_app
  with check (invoice_workbench.has_membership(agency_id, true));
create policy clients_edit on invoice_workbench.clients for update to invoice_app
  using (invoice_workbench.has_membership(agency_id, true))
  with check (invoice_workbench.has_membership(agency_id, true));

alter table invoice_workbench.events drop constraint events_action_check;
alter table invoice_workbench.events add constraint events_action_check check (action in (
  'draft.generated', 'template.created', 'template.renamed', 'template.deleted', 'template.default', 'template.updated', 'rule.saved',
  'membership.granted', 'membership.revoked', 'membership.restored', 'client.created', 'client.updated', 'client.archived', 'client.restored'
));

create policy client_event_write on invoice_workbench.events as restrictive for insert to invoice_app
  with check (action not like 'client.%' or invoice_workbench.has_membership(agency_id, true));
