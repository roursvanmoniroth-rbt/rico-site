-- A code for each colour of a style. One item page per style (products.code, e.g. 2202),
-- and each colour can carry its own code from the label/POS (e.g. Black = 2202-16).
create table if not exists public.product_colour_codes (
  product_id uuid not null references public.products(id) on delete cascade,
  colour_id  uuid not null references public.colours(id) on delete cascade,
  code       text not null unique check (code ~ '^[A-Z0-9][A-Z0-9-]{1,30}$'),
  primary key (product_id, colour_id)
);
alter table public.product_colour_codes enable row level security;
drop policy if exists colour_codes_read on public.product_colour_codes;
create policy colour_codes_read on public.product_colour_codes for select to anon, authenticated
  using (public.is_staff() or exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
drop policy if exists colour_codes_admin on public.product_colour_codes;
create policy colour_codes_admin on public.product_colour_codes for all to authenticated
  using (public.has_role(array['admin']::public.app_role[]))
  with check (public.has_role(array['admin']::public.app_role[]));

-- Search also finds a style by any of its colour codes
create or replace function public._search_products(
  p_q          text,
  p_category   uuid,
  p_colour     uuid,
  p_size       uuid,
  p_min_price  numeric,
  p_max_price  numeric,
  p_branch     uuid,
  p_stock      text,     -- 'any' | 'in_stock' | 'out_of_stock'
  p_status     text,     -- 'active' | 'draft' | 'archived' | 'all'
  p_flag       text,     -- null | 'new' | 'featured' | 'best'
  p_sort       text,     -- 'newest' | 'oldest' | 'code' | 'price_asc' | 'price_desc'
  p_limit      int,
  p_offset     int
)
returns table (
  id uuid, code text, name_en text, name_km text, category_id uuid, price numeric,
  status public.product_status, is_new_arrival boolean, created_at timestamptz,
  thumb_path text, image_path text,
  colours jsonb, sizes jsonb,
  total_stock bigint, total_count bigint
)
language sql stable security definer set search_path = public, extensions set jit = off as $$
  with q as (
    select nullif(btrim(p_q), '') as term
  ),
  base as (
    select p.*
      from public.products p, q
     where (p_status = 'all' or p.status::text = p_status)
       and (p_category  is null or p.category_id = p_category)
       and (p_min_price is null or p.price >= p_min_price)
       and (p_max_price is null or p.price <= p_max_price)
       and (p_flag is null
            or (p_flag = 'new' and p.is_new_arrival)
            or (p_flag = 'featured' and p.is_featured)
            or (p_flag = 'best' and p.is_best_seller))
       and (q.term is null
            or p.code ilike '%' || q.term || '%'
            or p.name_en ilike '%' || q.term || '%'
            or p.name_km ilike '%' || q.term || '%'
            or exists (select 1 from public.product_colour_codes pc
                        where pc.product_id = p.id and pc.code ilike '%' || q.term || '%'))
  ),
  -- colour / size / stock conditions are checked per product through the
  -- variant indexes, so unfiltered searches never touch the stock table.
  matched as (
    select b.*
      from base b
     where ((p_colour is null and p_size is null)
            or exists (select 1 from public.product_variants v
                        where v.product_id = b.id and v.is_active
                          and (p_colour is null or v.colour_id = p_colour)
                          and (p_size   is null or v.size_id   = p_size)))
       and (p_stock = 'any'
            or ((p_stock = 'in_stock') = exists (
                  select 1 from public.product_variants v
                    join public.branch_stock bs on bs.variant_id = v.id
                   where v.product_id = b.id and v.is_active
                     and (p_colour is null or v.colour_id = p_colour)
                     and (p_size   is null or v.size_id   = p_size)
                     and (p_branch is null or bs.branch_id = p_branch)
                     and bs.quantity > 0)))
  ),
  page as (
    select b.*, count(*) over () as total_count
      from matched b
     order by
       case when p_sort = 'price_asc'  then b.price end asc nulls last,
       case when p_sort = 'price_desc' then b.price end desc nulls last,
       case when p_sort = 'code'       then b.code end asc,
       case when p_sort = 'oldest'     then b.created_at end asc,
       b.created_at desc, b.code
     limit greatest(1, least(coalesce(p_limit, 24), 100))
    offset greatest(0, coalesce(p_offset, 0))
  )
  select pg.id, pg.code, pg.name_en, pg.name_km, pg.category_id, pg.price, pg.status,
         pg.is_new_arrival, pg.created_at,
         img.thumb_path, img.storage_path,
         coalesce(col.colours, '[]'::jsonb),
         coalesce(sz.sizes, '[]'::jsonb),
         coalesce(tot.qty, 0)::bigint,
         pg.total_count
    from page pg
    left join lateral (
      select i.thumb_path, i.storage_path
        from public.product_images i
       where i.product_id = pg.id
       order by i.is_primary desc, (i.colour_id = p_colour) desc nulls last, i.sort_order, i.created_at
       limit 1
    ) img on true
    left join lateral (
      select jsonb_agg(jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_km', c.name_km, 'hex', c.hex)
                       order by c.sort_order, c.name_en) as colours
        from public.colours c
       where exists (select 1 from public.product_variants v
                      where v.product_id = pg.id and v.colour_id = c.id and v.is_active)
    ) col on true
    left join lateral (
      -- sizes for this product (within chosen colour if any), with stock in scope
      select jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label, 'qty', x.qty) order by s.sort_order) as sizes
        from (
          select v.size_id, coalesce(sum(bs.quantity), 0)::bigint as qty
            from public.product_variants v
            left join public.branch_stock bs
                   on bs.variant_id = v.id and (p_branch is null or bs.branch_id = p_branch)
           where v.product_id = pg.id and v.is_active
             and (p_colour is null or v.colour_id = p_colour)
           group by v.size_id
        ) x join public.sizes s on s.id = x.size_id
    ) sz on true
    left join lateral (
      select sum(bs.quantity) as qty
        from public.product_variants v
        join public.branch_stock bs on bs.variant_id = v.id
       where v.product_id = pg.id and v.is_active
         and (p_colour is null or v.colour_id = p_colour)
         and (p_branch is null or bs.branch_id = p_branch)
    ) tot on true
    order by
       case when p_sort = 'price_asc'  then pg.price end asc nulls last,
       case when p_sort = 'price_desc' then pg.price end desc nulls last,
       case when p_sort = 'code'       then pg.code end asc,
       case when p_sort = 'oldest'     then pg.created_at end asc,
       pg.created_at desc, pg.code
$$;

-- Item page: each colour carries its code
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
                                                            'type', i.image_type, 'colour_id', i.colour_id,
                                                            'caption_en', i.caption_en, 'caption_km', i.caption_km)
                                         order by i.is_primary desc, i.sort_order, i.created_at)
                          from public.product_images i where i.product_id = p.id), '[]'::jsonb),
    'variants', coalesce((select jsonb_agg(jsonb_build_object(
                              'colour_id', v.colour_id, 'size_id', v.size_id,
                              'in_stock', coalesce((select sum(bs.quantity) from public.branch_stock bs where bs.variant_id = v.id), 0) > 0)
                            order by v.sku)
                          from public.product_variants v where v.product_id = p.id and v.is_active), '[]'::jsonb),
    'colours', coalesce((select jsonb_agg(jsonb_build_object('id', co.id, 'name_en', co.name_en, 'name_km', co.name_km, 'hex', co.hex,
                                                           'code', (select pc.code from public.product_colour_codes pc where pc.product_id = p.id and pc.colour_id = co.id))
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

-- A link or search with a colour code opens the style on that colour
create or replace function public.public_find_colour_code(p_code text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', p.code, 'colour_id', pc.colour_id)
    from public.product_colour_codes pc
    join public.products p on p.id = pc.product_id
   where pc.code = upper(p_code) and p.status = 'active'
$$;
revoke all on function public.public_find_colour_code(text) from public;
grant execute on function public.public_find_colour_code(text) to anon, authenticated;

-- Same table access as product_images; row level security still decides which rows
grant select on public.product_colour_codes to anon;
grant select, insert, update, delete on public.product_colour_codes to authenticated;
