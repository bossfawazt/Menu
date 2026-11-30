-- Public pricing for the marketing site (active + public plans only).
create or replace function public.get_public_plans() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', p.code, 'name_ar', p.name_ar, 'name_en', p.name_en, 'description_ar', p.description_ar, 'description_en', p.description_en,
    'price_monthly_minor', p.price_monthly_minor, 'price_yearly_minor', p.price_yearly_minor,
    'max_branches', p.max_branches, 'max_products', p.max_products, 'max_staff', p.max_staff, 'trial_days', p.trial_days,
    'features', coalesce((select jsonb_agg(f.feature_key) from public.plan_features f where f.plan_id = p.id and f.enabled), '[]'::jsonb)
  ) order by p.sort_order), '[]'::jsonb)
  from public.plans p where p.is_active and p.is_public;
$$;
revoke execute on function public.get_public_plans() from public;
grant execute on function public.get_public_plans() to anon, authenticated;

create or replace function public.get_public_contact() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select value from public.platform_settings where key = 'support.contact' and is_public), '{}'::jsonb);
$$;
revoke execute on function public.get_public_contact() from public;
grant execute on function public.get_public_contact() to anon, authenticated;
