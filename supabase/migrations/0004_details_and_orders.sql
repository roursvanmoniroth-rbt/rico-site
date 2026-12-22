-- =====================================================================
-- Migration 0004: detailed item pages + web orders
--  * products: key features, fabric, fit and care (English + Khmer)
--  * site settings: ordering switches, payment methods, bank / KHQR details
--  * orders + order_items, written only through place_order()
-- Additive: the previous version of the website keeps working after it runs.
-- =====================================================================

alter table public.products
  add column if not exists features_en text not null default '',  -- one feature per line
  add column if not exists features_km text not null default '',
  add column if not exists fabric_en   text not null default '',
  add column if not exists fabric_km   text not null default '',
  add column if not exists fit_en      text not null default '',
  add column if not exists fit_km      text not null default '',
  add column if not exists care_en     text not null default '',
  add column if not exists care_km     text not null default '';

insert into public.site_settings (key, value, is_public) values
  ('order_web',      'true', true),
  ('order_telegram', 'true', true),
  ('pay_cod',        'true', true),
  ('pay_bank',       'true', true),
  ('bank_details',   '""',   true),   -- bank name, account name and number, typed by the admin
  ('khqr_path',      '""',   true)    -- KHQR picture in the product-images bucket
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Public functions: a price of 0 means "not set yet", so it is never shown
-- ---------------------------------------------------------------------
create or replace function public.public_search_products(
  p_q text default null, p_category uuid default null, p_colour uuid default null, p_size uuid default null,
  p_min_price numeric default null, p_max_price numeric default null,
  p_in_stock boolean default false, p_flag text default null,
  p_sort text default 'newest', p_limit int default 24, p_offset int default 0
)
returns table (
  id uuid, code text, name_en text, name_km text, category_id uuid, price numeric,
  is_new_arrival boolean, created_at timestamptz,
  thumb_path text, image_path text, colours jsonb, sizes jsonb, total_count bigint
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_show_price boolean := public.setting_bool('show_prices', true);
begin
  return query
    select r.id, r.code, r.name_en, r.name_km, r.category_id,
           case when v_show_price then nullif(r.price, 0) end,
           r.is_new_arrival, r.created_at, r.thumb_path, r.image_path, r.colours,
           -- strip quantities: expose only in/out of stock
           coalesce((select jsonb_agg(jsonb_build_object('id', e->'id', 'label', e->'label',
                                                         'in_stock', (e->>'qty')::bigint > 0))
                       from jsonb_array_elements(r.sizes) e), '[]'::jsonb),
           r.total_count
      from public._search_products(p_q, p_category, p_colour, p_size,
                                   case when v_show_price then p_min_price end,
                                   case when v_show_price then p_max_price end,
                                   null, case when p_in_stock then 'in_stock' else 'any' end,
                                   'active', p_flag,
                                   case when not v_show_price and p_sort in ('price_asc','price_desc') then 'newest' else p_sort end,
                                   p_limit, p_offset) r;
end $$;

create or replace function public.public_product_detail(p_code text)
returns jsonb
language sql stable security definer set search_path = public set jit = off as $$
  select jsonb_build_object(
    'id', p.id, 'code', p.code, 'name_en', p.name_en, 'name_km', p.name_km,
    'description_en', p.description_en, 'description_km', p.description_km,
    'features_en', p.features_en, 'features_km', p.features_km,
    'fabric_en', p.fabric_en, 'fabric_km', p.fabric_km,
    'fit_en', p.fit_en, 'fit_km', p.fit_km,
    'care_en', p.care_en, 'care_km', p.care_km,
    'price', case when public.setting_bool('show_prices', true) then nullif(p.price, 0) end,
    'has_price', p.price > 0,
    'is_new_arrival', p.is_new_arrival,
    'category', jsonb_build_object('id', c.id, 'slug', c.slug, 'name_en', c.name_en, 'name_km', c.name_km),
    'images', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'path', i.storage_path, 'thumb', i.thumb_path,
                                                            'type', i.image_type, 'colour_id', i.colour_id)
                                         order by i.is_primary desc, i.sort_order, i.created_at)
                          from public.product_images i where i.product_id = p.id), '[]'::jsonb),
    'variants', coalesce((select jsonb_agg(jsonb_build_object(
                              'colour_id', v.colour_id, 'size_id', v.size_id,
                              'in_stock', coalesce((select sum(bs.quantity) from public.branch_stock bs where bs.variant_id = v.id), 0) > 0)
                            order by v.sku)
                          from public.product_variants v where v.product_id = p.id and v.is_active), '[]'::jsonb),
    'colours', coalesce((select jsonb_agg(jsonb_build_object('id', co.id, 'name_en', co.name_en, 'name_km', co.name_km, 'hex', co.hex)
                                          order by co.sort_order, co.name_en)
                          from public.colours co
                         where exists (select 1 from public.product_variants v where v.product_id = p.id and v.colour_id = co.id and v.is_active)), '[]'::jsonb),
    'sizes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label) order by s.sort_order, s.label)
                        from public.sizes s
                       where exists (select 1 from public.product_variants v where v.product_id = p.id and v.size_id = s.id and v.is_active)), '[]'::jsonb)
  )
  from public.products p
  join public.categories c on c.id = p.category_id
  where p.code = upper(p_code) and p.status = 'active'
$$;

-- Categories that have something to show, so menus never lead to an empty page
create or replace function public.public_category_counts()
returns table (category_id uuid, products bigint)
language sql stable security definer set search_path = public as $$
  select p.category_id, count(*) from public.products p where p.status = 'active' group by p.category_id
$$;
revoke all on function public.public_category_counts() from public;
grant execute on function public.public_category_counts() to anon, authenticated;

-- ---------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  number        text not null unique,
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  phone         text not null check (char_length(phone) between 8 and 20),
  method        text not null check (method in ('delivery', 'pickup')),
  payment       text not null check (payment in ('cod', 'bank')),
  address       text not null default '' check (char_length(address) <= 500),
  note          text not null default '' check (char_length(note) <= 500),
  status        text not null default 'new' check (status in ('new', 'confirmed', 'completed', 'cancelled')),
  handled_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Names and prices are copied, so an old order still reads correctly after a product changes
create table if not exists public.order_items (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders(id) on delete cascade,
  variant_id  uuid references public.product_variants(id) on delete set null,
  code        text not null,
  name        text not null,
  colour      text not null,
  size        text not null,
  quantity    int  not null check (quantity between 1 and 20),
  unit_price  numeric(12,2) not null check (unit_price > 0)
);

create index if not exists orders_status_created_idx on public.orders (status, created_at desc);
create index if not exists orders_created_idx        on public.orders (created_at desc);
create index if not exists orders_handled_by_idx     on public.orders (handled_by);
create index if not exists order_items_order_idx     on public.order_items (order_id);
create index if not exists order_items_variant_idx   on public.order_items (variant_id);

drop trigger if exists t_orders_touch on public.orders;
create trigger t_orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- Customers' names and phone numbers: only signed-in staff can read them,
-- and nobody writes to the tables directly.
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
revoke all on public.orders, public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;
drop policy if exists orders_staff_read on public.orders;
create policy orders_staff_read on public.orders for select to authenticated using (public.is_staff());
drop policy if exists order_items_staff_read on public.order_items;
create policy order_items_staff_read on public.order_items for select to authenticated using (public.is_staff());

-- p_items: [{code, colour_id, size_id, quantity}]. Prices and names always come from the database.
-- Errors raised here are short codes that the website translates.
create or replace function public.place_order(
  p_name text, p_phone text, p_method text, p_payment text, p_address text, p_note text, p_items jsonb
)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  v_phone  text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_id     uuid;
  v_number text;
  r        record;
begin
  if not public.setting_bool('order_web', true) then raise exception 'ORDERS_OFF'; end if;
  if btrim(coalesce(p_name, '')) = '' or char_length(v_phone) not between 8 and 20 then raise exception 'BAD_CONTACT'; end if;
  if p_method is null or p_method not in ('delivery', 'pickup') then raise exception 'BAD_CONTACT'; end if;
  if p_payment is null or p_payment not in ('cod', 'bank')
     or not public.setting_bool('pay_' || p_payment, true) then raise exception 'BAD_PAYMENT'; end if;
  if p_method = 'delivery' and btrim(coalesce(p_address, '')) = '' then raise exception 'BAD_ADDRESS'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'BAD_ITEMS'; end if;

  -- Spam protection: per phone number, and a ceiling for the whole shop.
  -- The lock makes simultaneous requests count each other.
  perform pg_advisory_xact_lock(hashtext('place_order'));
  if (select count(*) from public.orders where phone = v_phone and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.orders where created_at > now() - interval '1 hour') >= 100 then
    raise exception 'TOO_MANY';
  end if;

  loop
    v_number := to_char(now() at time zone 'Asia/Phnom_Penh', 'YYMMDD') || '-' || lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from public.orders where number = v_number);
  end loop;

  insert into public.orders (number, customer_name, phone, method, payment, address, note)
  values (v_number, left(btrim(p_name), 100), v_phone, p_method, p_payment,
          case when p_method = 'delivery' then left(btrim(p_address), 500) else '' end,
          left(btrim(coalesce(p_note, '')), 500))
  returning id into v_id;

  for r in
    select x.quantity, v.id as variant_id, p.code, p.name_en, c.name_en as colour, s.label as size, p.price,
           coalesce((select sum(bs.quantity) from public.branch_stock bs where bs.variant_id = v.id), 0) as stock
      from (select upper(code) as code, colour_id, size_id, sum(quantity)::int as quantity
              from jsonb_to_recordset(p_items) as t(code text, colour_id uuid, size_id uuid, quantity int)
             group by 1, 2, 3) x
      left join public.products p on p.code = x.code and p.status = 'active'
      left join public.product_variants v on v.product_id = p.id and v.colour_id = x.colour_id and v.size_id = x.size_id and v.is_active
      left join public.colours c on c.id = v.colour_id
      left join public.sizes s on s.id = v.size_id
  loop
    if r.quantity is null or r.quantity not between 1 and 20 then raise exception 'BAD_ITEMS'; end if;
    if r.variant_id is null or r.stock < r.quantity then
      raise exception 'OUT_OF_STOCK' using detail = coalesce(r.code || ' ' || r.size, '');
    end if;
    if r.price <= 0 then raise exception 'NO_PRICE' using detail = r.code; end if;
    insert into public.order_items (order_id, variant_id, code, name, colour, size, quantity, unit_price)
    values (v_id, r.variant_id, r.code, r.name_en, r.colour, r.size, r.quantity, r.price);
  end loop;

  return v_number;
end $$;
revoke all on function public.place_order(text, text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, text, text, jsonb) to anon, authenticated;

create or replace function public.set_order_status(p_id uuid, p_status text)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_number text;
begin
  if not public.is_staff() then raise exception 'not authorised' using errcode = '42501'; end if;
  update public.orders set status = p_status, handled_by = auth.uid() where id = p_id returning number into v_number;
  if v_number is null then raise exception 'Order not found'; end if;
  return v_number;
end $$;
revoke all on function public.set_order_status(uuid, text) from public, anon;
grant execute on function public.set_order_status(uuid, text) to authenticated;
