-- Read-only lookup used by the menu page to display the table/branch encoded in a QR token.
-- (resolve_qr is only called once by the /q redirect so scans are counted once.)
create or replace function public.get_table_by_token(p_slug text, p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('table_label', t.label, 'branch_id', t.branch_id)
  from public.qr_codes q
  join public.organizations o on o.id = q.org_id and o.slug = lower(p_slug) and o.deleted_at is null
  join public.restaurant_tables t on t.id = q.table_id and t.is_active and t.deleted_at is null
  where p_token ~ '^[0-9a-f]{24}$' and q.token = p_token and q.is_active;
$$;
revoke execute on function public.get_table_by_token(text, text) from public;
grant execute on function public.get_table_by_token(text, text) to anon, authenticated;
