create table invoice_workbench.directory_client_rules (
  agency_id uuid not null,
  client_id uuid not null,
  version integer not null check (version > 0),
  requirements jsonb not null check (pg_column_size(requirements) < 8192),
  created_at timestamptz not null default now(),
  primary key (agency_id, client_id, version),
  foreign key (agency_id, client_id) references invoice_workbench.clients(agency_id, id)
);

insert into invoice_workbench.directory_client_rules (agency_id, client_id, version, requirements, created_at)
select r.agency_id, c.id, r.version, r.requirements, r.created_at
from invoice_workbench.client_rules r
join invoice_workbench.clients c on c.agency_id = r.agency_id and lower(c.name) = r.client_key;

alter table invoice_workbench.directory_client_rules enable row level security;
grant select, insert on invoice_workbench.directory_client_rules to invoice_app;
create policy directory_rule_read on invoice_workbench.directory_client_rules for select to invoice_app
  using (invoice_workbench.has_membership(agency_id));
create policy directory_rule_write on invoice_workbench.directory_client_rules for insert to invoice_app
  with check (invoice_workbench.has_membership(agency_id, true) and exists (
    select 1 from invoice_workbench.clients c
    where c.agency_id = directory_client_rules.agency_id and c.id = directory_client_rules.client_id and not c.archived
  ));

alter table invoice_workbench.versions
  add column client_id uuid,
  add column directory_rule_version integer,
  add foreign key (agency_id, client_id) references invoice_workbench.clients(agency_id, id),
  add foreign key (agency_id, client_id, directory_rule_version)
    references invoice_workbench.directory_client_rules(agency_id, client_id, version),
  add check (directory_rule_version is null or client_id is not null),
  add check (client_id is null or client_key is null);
