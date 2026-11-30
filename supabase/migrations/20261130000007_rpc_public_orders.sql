-- Public (anonymous) menu + ordering RPCs and staff order operations.
-- Prices are ALWAYS computed here from database values; client-sent prices are ignored.

create or replace function private.local_now(p_tz text) returns timestamp
language sql stable as $$
  select now() at time zone coalesce(p_tz, 'Asia/Riyadh');
$$;

create or replace function private.time_in_window(p_t time, p_from time, p_to time) returns boolean
language sql immutable as $$
  select case when p_from is null or p_to is null then true
              when p_from <= p_to then p_t >= p_from and p_t < p_to
              else p_t >= p_from or p_t < p_to end;  -- overnight window
$$;

-- working_hours: {"0":[{"open":"08:00","close":"23:00"}], ...} where key = day of week (0 = Sunday).
-- Empty object = open around the clock (when status active).
create or replace function private.branch_is_open(b public.branches, p_tz text) returns boolean
language plpgsql stable set search_path = '' as $$
declare
  v_local timestamp := now() at time zone coalesce(p_tz, 'Asia/Riyadh');
  v_day text := extract(dow from v_local)::int::text;
  v_prev text := ((extract(dow from v_local)::int + 6) % 7)::text;
  v_t time := v_local::time;
  v_slot jsonb;
begin
  if b.status <> 'active' or b.deleted_at is not null then return false; end if;
  if v_local::date = any(b.holidays) then return false; end if;
  if b.working_hours is null or b.working_hours = '{}'::jsonb then return true; end if;
  for v_slot in select * from jsonb_array_elements(coalesce(b.working_hours->v_day, '[]'::jsonb)) loop
    if (v_slot->>'open')::time <= (v_slot->>'close')::time then
      if v_t >= (v_slot->>'open')::time and v_t < (v_slot->>'close')::time then return true; end if;
    elsif v_t >= (v_slot->>'open')::time then
      return true;  -- slot crosses midnight, we're in the evening part
    end if;
  end loop;
  -- overnight slot that started yesterday
  for v_slot in select * from jsonb_array_elements(coalesce(b.working_hours->v_prev, '[]'::jsonb)) loop
    if (v_slot->>'open')::time > (v_slot->>'close')::time and v_t < (v_slot->>'close')::time then
      return true;
    end if;
  end loop;
  return false;
end $$;

create or replace function private.hit_rate_limit(p_bucket text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into public.rate_limits (bucket, window_start, hits) values (p_bucket, v_window, 1)
  on conflict (bucket, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_max;
end $$;

-- ---------------------------------------------------------------------------
-- Public menu
-- ---------------------------------------------------------------------------
create or replace function public.get_public_menu(p_slug text, p_branch uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_org public.organizations;
  v_settings public.restaurant_settings;
  v_theme public.menu_themes;
  v_branch uuid := p_branch;
  v_local_t time;
  v_ordering boolean;
  v_result jsonb;
begin
  select * into v_org from public.organizations where slug = lower(p_slug) and deleted_at is null;
  if v_org.id is null then return null; end if;
  if v_org.status <> 'active' then
    return jsonb_build_object('unavailable', true, 'org', jsonb_build_object('name', v_org.name, 'slug', v_org.slug));
  end if;
  select * into v_settings from public.restaurant_settings where org_id = v_org.id;
  select * into v_theme from public.menu_themes where org_id = v_org.id;
  v_local_t := (now() at time zone v_org.timezone)::time;
  v_ordering := private.org_has_feature(v_org.id, 'online_orders');

  if v_branch is not null and not exists (select 1 from public.branches where id = v_branch and org_id = v_org.id
                                          and deleted_at is null and status = 'active') then
    v_branch := null;
  end if;

  select jsonb_build_object(
    'org', jsonb_build_object(
      'id', v_org.id, 'name', v_org.name, 'slug', v_org.slug, 'logo_path', v_org.logo_path,
      'cover_path', v_org.cover_path, 'business_type', v_org.business_type, 'currency', v_org.currency,
      'timezone', v_org.timezone, 'phone', v_org.phone,
      'ordering_enabled', v_ordering,
      'show_branding', not private.org_has_feature(v_org.id, 'remove_branding')),
    'settings', jsonb_build_object(
      'tax_rate_bps', v_settings.tax_rate_bps, 'prices_include_tax', v_settings.prices_include_tax,
      'require_customer_name', v_settings.require_customer_name,
      'require_customer_phone', v_settings.require_customer_phone,
      'allow_order_notes', v_settings.allow_order_notes, 'default_locale', v_settings.default_locale,
      'welcome_message_ar', v_settings.welcome_message_ar, 'welcome_message_en', v_settings.welcome_message_en),
    'theme', jsonb_build_object(
      'template', v_theme.template, 'primary_color', v_theme.primary_color, 'button_color', v_theme.button_color,
      'background_color', v_theme.background_color, 'font', v_theme.font, 'product_layout', v_theme.product_layout,
      'show_cover', v_theme.show_cover, 'show_logo', v_theme.show_logo, 'show_search', v_theme.show_search,
      'show_calories', v_theme.show_calories, 'show_featured', v_theme.show_featured),
    'branches', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'name_ar', b.name_ar, 'name_en', b.name_en, 'address', b.address, 'city', b.city,
        'phone', b.phone, 'latitude', b.latitude, 'longitude', b.longitude,
        'accepting_orders', b.accepting_orders and v_ordering, 'accepts_dine_in', b.accepts_dine_in,
        'accepts_pickup', b.accepts_pickup, 'is_open', private.branch_is_open(b, v_org.timezone),
        'working_hours', b.working_hours) order by b.sort_order, b.created_at)
      from public.branches b where b.org_id = v_org.id and b.deleted_at is null and b.status = 'active'), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name_ar', c.name_ar, 'name_en', c.name_en, 'description_ar', c.description_ar,
        'description_en', c.description_en, 'image_path', c.image_path,
        'products', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', p.id, 'name_ar', p.name_ar, 'name_en', p.name_en,
            'description_ar', p.description_ar, 'description_en', p.description_en,
            'image_path', p.image_path, 'price_minor', p.price_minor, 'sale_price_minor', p.sale_price_minor,
            'calories', p.calories, 'allergens', p.allergens, 'is_featured', p.is_featured,
            'prep_minutes', p.prep_minutes,
            'is_available', p.is_available and (v_branch is null or p.all_branches or exists (
                select 1 from public.product_branches pb where pb.product_id = p.id and pb.branch_id = v_branch
                  and pb.is_available)),
            'modifier_group_ids', coalesce((select jsonb_agg(pmg.group_id order by pmg.sort_order)
                                            from public.product_modifier_groups pmg
                                            join public.modifier_groups g on g.id = pmg.group_id and g.deleted_at is null
                                            where pmg.product_id = p.id), '[]'::jsonb))
            order by p.sort_order, p.created_at)
          from public.products p
          where p.category_id = c.id and p.deleted_at is null and p.is_visible
            and (v_branch is null or p.all_branches or exists (
                 select 1 from public.product_branches pb where pb.product_id = p.id and pb.branch_id = v_branch))),
          '[]'::jsonb))
        order by c.sort_order, c.created_at)
      from public.categories c
      where c.org_id = v_org.id and c.deleted_at is null and c.is_visible
        and private.time_in_window(v_local_t, c.available_from, c.available_to)
        and (v_branch is null or c.all_branches or exists (
             select 1 from public.category_branches cb where cb.category_id = c.id and cb.branch_id = v_branch))),
      '[]'::jsonb),
    'modifier_groups', coalesce((
      select jsonb_object_agg(g.id, jsonb_build_object(
        'id', g.id, 'name_ar', g.name_ar, 'name_en', g.name_en, 'selection_type', g.selection_type,
        'min_select', g.min_select, 'max_select', g.max_select,
        'options', coalesce((select jsonb_agg(jsonb_build_object(
            'id', o.id, 'name_ar', o.name_ar, 'name_en', o.name_en, 'price_minor', o.price_minor,
            'is_default', o.is_default, 'is_available', o.is_available) order by o.sort_order, o.created_at)
          from public.modifier_options o where o.group_id = g.id and o.deleted_at is null), '[]'::jsonb)))
      from public.modifier_groups g
      where g.org_id = v_org.id and g.deleted_at is null
        and exists (select 1 from public.product_modifier_groups pmg where pmg.group_id = g.id)), '{}'::jsonb)
  ) into v_result;
  return v_result;
end $$;

create or replace function public.resolve_qr(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_q public.qr_codes;
  v_slug text;
  v_label text;
begin
  if p_token !~ '^[0-9a-f]{24}$' then return null; end if;
  update public.qr_codes set scan_count = scan_count + 1
   where token = p_token and is_active returning * into v_q;
  if v_q.id is null then return null; end if;
  select slug into v_slug from public.organizations where id = v_q.org_id and deleted_at is null;
  if v_q.table_id is not null then
    select label into v_label from public.restaurant_tables
     where id = v_q.table_id and is_active and deleted_at is null;
    if v_label is null then return null; end if;
  end if;
  return jsonb_build_object('slug', v_slug, 'kind', v_q.kind, 'branch_id', v_q.branch_id,
                            'table_id', v_q.table_id, 'table_label', v_label);
end $$;

-- ---------------------------------------------------------------------------
-- Place order (anonymous). Atomic: everything happens in this one transaction.
-- ---------------------------------------------------------------------------
create or replace function public.place_order(p_slug text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_org public.organizations;
  v_settings public.restaurant_settings;
  v_branch public.branches;
  v_table_id uuid;
  v_table_label text;
  v_type text := p->>'order_type';
  v_idem uuid := private.try_uuid(p->>'idempotency_key');
  v_device uuid := private.try_uuid(p->>'device_id');
  v_hash text;
  v_existing public.orders;
  v_item jsonb;
  v_product public.products;
  v_cat public.categories;
  v_opt_ids uuid[];
  v_mod_total int;
  v_line int;
  v_qty int;
  v_subtotal int := 0;     -- at list prices (incl. modifiers)
  v_discount int := 0;     -- savings from sale prices
  v_net int;
  v_tax int;
  v_total int;
  v_order_id uuid;
  v_order_number int;
  v_item_id uuid;
  v_group record;
  v_count int;
  v_name text := nullif(trim(p->>'customer_name'), '');
  v_phone text := nullif(regexp_replace(coalesce(p->>'customer_phone',''), '[\s-]', '', 'g'), '');
  v_notes text := nullif(trim(p->>'notes'), '');
  v_locale text := case when p->>'locale' = 'en' then 'en' else 'ar' end;
  v_local_t time;
  v_token text;
begin
  -- --- basic validation ---------------------------------------------------
  if v_idem is null then perform private.raise_error('invalid_idempotency_key'); end if;
  if v_type not in ('dine_in','pickup') then perform private.raise_error('invalid_order_type'); end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then
    perform private.raise_error('empty_cart');
  end if;
  if jsonb_array_length(p->'items') > 50 then perform private.raise_error('too_many_items'); end if;
  if v_name is not null and char_length(v_name) > 80 then perform private.raise_error('invalid_name'); end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9]{7,15}$' then perform private.raise_error('invalid_phone'); end if;
  if v_notes is not null and char_length(v_notes) > 500 then perform private.raise_error('notes_too_long'); end if;

  select * into v_org from public.organizations where slug = lower(p_slug) and deleted_at is null;
  if v_org.id is null or v_org.status <> 'active' then perform private.raise_error('restaurant_unavailable'); end if;

  -- --- idempotency ---------------------------------------------------------
  v_hash := encode(extensions.digest(convert_to(p::text, 'utf8'), 'sha256'), 'hex');
  select * into v_existing from public.orders where org_id = v_org.id and idempotency_key = v_idem;
  if v_existing.id is not null then
    if v_existing.request_hash <> v_hash then perform private.raise_error('idempotency_conflict'); end if;
    return jsonb_build_object('order_number', v_existing.order_number, 'public_token', v_existing.public_token,
                              'total_minor', v_existing.total_minor, 'duplicate', true);
  end if;

  if not private.org_has_feature(v_org.id, 'online_orders') then perform private.raise_error('ordering_disabled'); end if;

  select * into v_settings from public.restaurant_settings where org_id = v_org.id;
  if v_settings.require_customer_name and v_name is null then perform private.raise_error('name_required'); end if;
  if v_settings.require_customer_phone and v_phone is null then perform private.raise_error('phone_required'); end if;
  if not v_settings.allow_order_notes then v_notes := null; end if;

  -- --- branch & table ---------------------------------------------------------
  select * into v_branch from public.branches
   where id = private.try_uuid(p->>'branch_id') and org_id = v_org.id and deleted_at is null;
  if v_branch.id is null then perform private.raise_error('invalid_branch'); end if;
  if not v_branch.accepting_orders or not private.branch_is_open(v_branch, v_org.timezone) then
    perform private.raise_error('branch_closed');
  end if;
  if (v_type = 'dine_in' and not v_branch.accepts_dine_in) or (v_type = 'pickup' and not v_branch.accepts_pickup) then
    perform private.raise_error('order_type_not_accepted');
  end if;
  if v_type = 'dine_in' then
    -- Table is identified only via the unguessable QR token, verified against the branch.
    select t.id, t.label into v_table_id, v_table_label
      from public.qr_codes q join public.restaurant_tables t on t.id = q.table_id
     where q.token = p->>'table_token' and q.is_active and q.org_id = v_org.id
       and t.branch_id = v_branch.id and t.is_active and t.deleted_at is null;
    if v_table_id is null then perform private.raise_error('table_required'); end if;
  end if;

  -- --- abuse protection ------------------------------------------------------
  if v_device is not null and (select count(*) from public.orders where device_id = v_device
                               and created_at > now() - interval '10 minutes') >= 5 then
    perform private.raise_error('rate_limited');
  end if;
  if not private.hit_rate_limit('order:branch:' || v_branch.id, 60, 60) then
    perform private.raise_error('rate_limited');
  end if;

  v_local_t := (now() at time zone v_org.timezone)::time;

  -- --- create order shell (number allocated under row lock) ------------------
  update public.org_counters set next_order_number = next_order_number + 1
   where org_id = v_org.id returning next_order_number - 1 into v_order_number;

  begin
    insert into public.orders (org_id, branch_id, table_id, order_number, order_type, customer_name, customer_phone,
                               notes, locale, subtotal_minor, discount_minor, tax_minor, total_minor, tax_rate_bps,
                               prices_include_tax, currency, idempotency_key, request_hash, device_id,
                               table_label, branch_name, payment_method)
    values (v_org.id, v_branch.id, v_table_id, v_order_number, v_type::public.order_type, v_name, v_phone,
            v_notes, v_locale, 0, 0, 0, 0, v_settings.tax_rate_bps, v_settings.prices_include_tax, v_org.currency,
            v_idem, v_hash, v_device, v_table_label, v_branch.name_ar, 'cash')
    returning id, public_token into v_order_id, v_token;
  exception when unique_violation then
    -- concurrent duplicate submit: return the winner
    select * into v_existing from public.orders where org_id = v_org.id and idempotency_key = v_idem;
    if v_existing.id is null or v_existing.request_hash <> v_hash then
      perform private.raise_error('idempotency_conflict');
    end if;
    return jsonb_build_object('order_number', v_existing.order_number, 'public_token', v_existing.public_token,
                              'total_minor', v_existing.total_minor, 'duplicate', true);
  end;

  -- --- items -------------------------------------------------------------------
  for v_item in select * from jsonb_array_elements(p->'items') loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 99 then perform private.raise_error('invalid_quantity'); end if;

    select * into v_product from public.products
     where id = private.try_uuid(v_item->>'product_id') and org_id = v_org.id
       and deleted_at is null and is_visible and is_available;
    if v_product.id is null then perform private.raise_error('product_unavailable'); end if;
    if not v_product.all_branches and not exists (
         select 1 from public.product_branches pb where pb.product_id = v_product.id
           and pb.branch_id = v_branch.id and pb.is_available) then
      perform private.raise_error('product_unavailable');
    end if;
    select * into v_cat from public.categories where id = v_product.category_id;
    if v_cat.deleted_at is not null or not v_cat.is_visible
       or not private.time_in_window(v_local_t, v_cat.available_from, v_cat.available_to)
       or (not v_cat.all_branches and not exists (select 1 from public.category_branches cb
                                                  where cb.category_id = v_cat.id and cb.branch_id = v_branch.id)) then
      perform private.raise_error('product_unavailable');
    end if;

    -- modifiers: parse + dedupe check
    select coalesce(array_agg(private.try_uuid(x)), '{}') into v_opt_ids
      from jsonb_array_elements_text(coalesce(v_item->'option_ids', '[]'::jsonb)) x;
    if array_position(v_opt_ids, null) is not null then perform private.raise_error('invalid_modifier'); end if;
    if cardinality(v_opt_ids) <> (select count(distinct u) from unnest(v_opt_ids) u) then
      perform private.raise_error('invalid_modifier');
    end if;
    -- every option must belong to a group attached to this product, and be available
    if exists (select 1 from unnest(v_opt_ids) oid
               where not exists (
                 select 1 from public.modifier_options o
                 join public.modifier_groups g on g.id = o.group_id and g.deleted_at is null
                 join public.product_modifier_groups pmg on pmg.group_id = g.id and pmg.product_id = v_product.id
                 where o.id = oid and o.org_id = v_org.id and o.deleted_at is null and o.is_available)) then
      perform private.raise_error('invalid_modifier');
    end if;
    -- min/max per group
    for v_group in select g.* from public.modifier_groups g
                   join public.product_modifier_groups pmg on pmg.group_id = g.id
                   where pmg.product_id = v_product.id and g.deleted_at is null loop
      select count(*) into v_count from public.modifier_options o
       where o.group_id = v_group.id and o.id = any(v_opt_ids);
      if v_count < v_group.min_select or v_count > v_group.max_select then
        perform private.raise_error('modifier_selection_invalid');
      end if;
    end loop;

    select coalesce(sum(o.price_minor), 0) into v_mod_total
      from public.modifier_options o where o.id = any(v_opt_ids);

    v_line := (coalesce(v_product.sale_price_minor, v_product.price_minor) + v_mod_total) * v_qty;
    v_subtotal := v_subtotal + (v_product.price_minor + v_mod_total) * v_qty;
    v_discount := v_discount + (v_product.price_minor - coalesce(v_product.sale_price_minor, v_product.price_minor)) * v_qty;

    insert into public.order_items (org_id, order_id, product_id, category_id, name_ar, name_en, unit_price_minor,
                                    unit_sale_price_minor, modifiers_total_minor, quantity, line_total_minor, notes)
    values (v_org.id, v_order_id, v_product.id, v_product.category_id, v_product.name_ar, v_product.name_en,
            v_product.price_minor, coalesce(v_product.sale_price_minor, v_product.price_minor), v_mod_total, v_qty,
            v_line, nullif(left(trim(v_item->>'notes'), 200), ''))
    returning id into v_item_id;

    insert into public.order_item_modifiers (org_id, order_item_id, option_id, group_name_ar, group_name_en,
                                             option_name_ar, option_name_en, price_minor)
    select v_org.id, v_item_id, o.id, g.name_ar, g.name_en, o.name_ar, o.name_en, o.price_minor
      from public.modifier_options o join public.modifier_groups g on g.id = o.group_id
     where o.id = any(v_opt_ids);
  end loop;

  -- --- totals (VAT) --------------------------------------------------------------
  v_net := v_subtotal - v_discount;
  if v_settings.prices_include_tax then
    v_tax := round(v_net::numeric * v_settings.tax_rate_bps / (10000 + v_settings.tax_rate_bps));
    v_total := v_net;
  else
    v_tax := round(v_net::numeric * v_settings.tax_rate_bps / 10000);
    v_total := v_net + v_tax;
  end if;

  update public.orders set subtotal_minor = v_subtotal, discount_minor = v_discount,
         tax_minor = v_tax, total_minor = v_total
   where id = v_order_id;

  insert into public.order_status_history (org_id, order_id, from_status, to_status)
  values (v_org.id, v_order_id, null, 'new');

  perform private.notify_org(v_org.id, 'orders.view', 'order_new', 'طلب جديد #' || v_order_number,
                             v_branch.name_ar, '/dashboard/orders/' || v_order_id,
                             jsonb_build_object('order_id', v_order_id), v_branch.id);

  return jsonb_build_object('order_number', v_order_number, 'public_token', v_token,
                            'total_minor', v_total, 'duplicate', false);
end $$;

create or replace function public.get_order_tracking(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'order_number', o.order_number, 'status', o.status, 'order_type', o.order_type,
    'payment_status', o.payment_status, 'table_label', o.table_label, 'branch_name', o.branch_name,
    'subtotal_minor', o.subtotal_minor, 'discount_minor', o.discount_minor, 'tax_minor', o.tax_minor,
    'total_minor', o.total_minor, 'prices_include_tax', o.prices_include_tax, 'tax_rate_bps', o.tax_rate_bps,
    'currency', o.currency, 'created_at', o.created_at, 'accepted_at', o.accepted_at,
    'preparing_at', o.preparing_at, 'ready_at', o.ready_at, 'completed_at', o.completed_at,
    'rejected_at', o.rejected_at, 'cancelled_at', o.cancelled_at,
    'org', jsonb_build_object('name', org.name, 'slug', org.slug, 'logo_path', org.logo_path),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'name_ar', i.name_ar, 'name_en', i.name_en, 'quantity', i.quantity, 'line_total_minor', i.line_total_minor,
        'notes', i.notes,
        'modifiers', coalesce((select jsonb_agg(jsonb_build_object('name_ar', m.option_name_ar, 'name_en', m.option_name_en,
                                                                   'price_minor', m.price_minor))
                               from public.order_item_modifiers m where m.order_item_id = i.id), '[]'::jsonb))
        order by i.created_at) from public.order_items i where i.order_id = o.id), '[]'::jsonb))
  from public.orders o join public.organizations org on org.id = o.org_id
  where p_token ~ '^[0-9a-f]{48}$' and o.public_token = p_token
    and o.created_at > now() - interval '7 days';
$$;

-- ---------------------------------------------------------------------------
-- Staff order operations
-- ---------------------------------------------------------------------------
create or replace function public.update_order_status(p_order uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_o public.orders;
  v_to public.order_status;
  v_allowed boolean;
begin
  if p_status not in ('accepted','preparing','ready','completed','rejected','cancelled') then
    perform private.raise_error('invalid_status');
  end if;
  v_to := p_status::public.order_status;
  select * into v_o from public.orders where id = p_order for update;
  if v_o.id is null then perform private.raise_error('not_found'); end if;
  -- write permissions never come from support grants
  if not private.has_perm(v_o.org_id, case when p_status in ('rejected','cancelled') then 'orders.manage'
                                           else 'orders.update_status' end)
     or not exists (select 1 from public.organization_members m
                    where m.org_id = v_o.org_id and m.user_id = auth.uid() and m.status = 'active'
                      and (m.all_branches or exists (select 1 from public.branch_members bm
                                                     where bm.member_id = m.id and bm.branch_id = v_o.branch_id))) then
    perform private.raise_error('forbidden');
  end if;

  v_allowed := case v_o.status
    when 'new' then v_to in ('accepted','preparing','rejected','cancelled')
    when 'accepted' then v_to in ('preparing','ready','cancelled')
    when 'preparing' then v_to in ('ready','cancelled')
    when 'ready' then v_to in ('completed','cancelled')
    else false end;
  if not v_allowed then perform private.raise_error('invalid_transition'); end if;

  update public.orders set
    status = v_to,
    accepted_at = case when v_to in ('accepted','preparing') and accepted_at is null then now() else accepted_at end,
    preparing_at = case when v_to = 'preparing' then now() else preparing_at end,
    ready_at = case when v_to = 'ready' then now() else ready_at end,
    completed_at = case when v_to = 'completed' then now() else completed_at end,
    rejected_at = case when v_to = 'rejected' then now() else rejected_at end,
    cancelled_at = case when v_to = 'cancelled' then now() else cancelled_at end
  where id = p_order;

  insert into public.order_status_history (org_id, order_id, from_status, to_status, changed_by, note)
  values (v_o.org_id, p_order, v_o.status, v_to, auth.uid(), nullif(left(trim(p_note), 300), ''));
end $$;

create or replace function public.update_order_payment(p_order uuid, p_status text, p_method text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_o public.orders;
begin
  if p_status not in ('unpaid','paid','refunded') or p_method not in ('cash','card','online','other') then
    perform private.raise_error('invalid_payment');
  end if;
  select * into v_o from public.orders where id = p_order for update;
  if v_o.id is null then perform private.raise_error('not_found'); end if;
  if not private.has_perm(v_o.org_id, 'orders.manage')
     or not exists (select 1 from public.organization_members m
                    where m.org_id = v_o.org_id and m.user_id = auth.uid() and m.status = 'active'
                      and (m.all_branches or exists (select 1 from public.branch_members bm
                                                     where bm.member_id = m.id and bm.branch_id = v_o.branch_id))) then
    perform private.raise_error('forbidden');
  end if;
  -- Online payments must be confirmed by a payment provider webhook, never manually.
  if p_method = 'online' and p_status = 'paid' then perform private.raise_error('online_payment_requires_provider'); end if;
  update public.orders set payment_status = p_status::public.order_payment_status,
         payment_method = p_method::public.order_payment_method,
         paid_at = case when p_status = 'paid' then now() else null end
   where id = p_order;
  perform private.log_audit(v_o.org_id, 'order.payment_updated', 'orders', p_order::text,
                            jsonb_build_object('status', p_status, 'method', p_method));
end $$;
