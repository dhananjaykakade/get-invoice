alter table invoice_workbench.events drop constraint events_action_check;
alter table invoice_workbench.events add constraint events_action_check check (action in (
  'draft.generated', 'template.created', 'template.renamed', 'template.deleted', 'template.default', 'template.updated', 'rule.saved',
  'membership.granted', 'membership.revoked', 'membership.restored'
));

create policy membership_event_read on invoice_workbench.events as restrictive for select to invoice_app
  using (action not like 'membership.%' or invoice_workbench.has_membership(agency_id, true));
create policy membership_event_write on invoice_workbench.events as restrictive for insert to invoice_app
  with check (action not like 'membership.%');

create function invoice_workbench.list_agency_members(target_agency uuid)
returns table (id uuid, email text, role text, active boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not invoice_workbench.has_membership(target_agency, true) then
    raise insufficient_privilege;
  end if;

  return query select m.user_id, u.email::text, m.role, m.active
    from invoice_workbench.memberships m join auth.users u on u.id = m.user_id
    where m.agency_id = target_agency
    order by (m.role = 'owner') desc, m.active desc, lower(u.email), m.user_id;
end;
$$;

create function invoice_workbench.change_agency_member(target_agency uuid, account_email text, member_id uuid, access_active boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  candidates uuid[];
  event_action text;
  member_role text;
  member_active boolean;
begin
  if not invoice_workbench.has_membership(target_agency, true) then
    raise insufficient_privilege;
  end if;
  if not ((account_email is not null and member_id is null and access_active is null)
      or (account_email is null and member_id is not null and access_active is not null)) then
    raise invalid_parameter_value;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('invoice:members:' || target_agency::text, 0));
  if account_email is not null then
    select array(select u.id from auth.users u
      where lower(u.email) = lower(btrim(account_email)) and u.email_confirmed_at is not null
        and not u.is_sso_user and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
      limit 2) into candidates;
    if cardinality(candidates) <> 1 then return 'ACCOUNT_NOT_FOUND'; end if;
    member_id := candidates[1];
  end if;

  select m.role, m.active into member_role, member_active from invoice_workbench.memberships m
    where m.agency_id = target_agency and m.user_id = member_id;
  if member_role = 'owner' or member_id = invoice_workbench.actor() then return 'OWNER_PROTECTED'; end if;

  if account_email is not null then
    if member_role is not null then
      if member_active then return 'UNCHANGED'; end if;
      return 'MEMBER_REVOKED';
    end if;
    insert into invoice_workbench.memberships (agency_id, user_id, role) values (target_agency, member_id, 'billing');
    event_action := 'membership.granted';
  else
    if member_role is null then return 'MEMBER_NOT_FOUND'; end if;
    if member_active = access_active then return 'UNCHANGED'; end if;
    update invoice_workbench.memberships set active = access_active
      where agency_id = target_agency and user_id = member_id and role = 'billing';
    event_action := case when access_active then 'membership.restored' else 'membership.revoked' end;
  end if;

  insert into invoice_workbench.events (agency_id, actor_id, action, subject)
    values (target_agency, invoice_workbench.actor(), event_action, member_id::text);
  return 'CHANGED';
end;
$$;

revoke execute on function invoice_workbench.list_agency_members(uuid),
  invoice_workbench.change_agency_member(uuid, text, uuid, boolean) from public;
grant execute on function invoice_workbench.list_agency_members(uuid),
  invoice_workbench.change_agency_member(uuid, text, uuid, boolean) to invoice_app;
