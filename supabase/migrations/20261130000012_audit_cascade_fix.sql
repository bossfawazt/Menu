-- Audit rows written while an organization is being hard-deleted (cascade) must not reference it.
create or replace function private.audit_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb;
  v_old jsonb;
  v_org uuid;
  v_changed text[];
begin
  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_org := case when tg_table_name = 'organizations' then (v_row->>'id')::uuid
                else private.try_uuid(v_row->>'org_id') end;
  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    select array_agg(k order by k) into v_changed
    from jsonb_object_keys(v_row) k
    where k not in ('updated_at') and v_row->k is distinct from v_old->k;
    if v_changed is null then return new; end if;
  end if;
  if tg_op = 'DELETE' and v_org is not null
     and not exists (select 1 from public.organizations where id = v_org) then
    v_org := null;
  end if;
  insert into public.audit_logs (org_id, actor_id, action, entity_type, entity_id, metadata)
  values (v_org, auth.uid(), tg_table_name || '.' || lower(tg_op), tg_table_name,
          coalesce(v_row->>'id', v_row->>'org_id', v_row->>'key'),
          case when tg_op = 'UPDATE' then jsonb_build_object('changed', to_jsonb(v_changed))
               when tg_op = 'DELETE' and v_org is null then jsonb_build_object('org_id', v_row->>'org_id')
               else '{}'::jsonb end);
  return case when tg_op = 'DELETE' then old else new end;
end $$;

-- Hard deletion of a whole tenant (platform-level data removal) must cascade through categories.
-- Restaurants can't hard-delete categories (DELETE is revoked; UI soft-deletes).
alter table public.products drop constraint products_org_id_category_id_fkey;
alter table public.products add constraint products_org_id_category_id_fkey
  foreign key (org_id, category_id) references public.categories(org_id, id) on delete cascade;
