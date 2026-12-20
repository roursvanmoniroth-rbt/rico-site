-- =====================================================================
-- RICO BUNTHOEUN — Product Catalogue & Staff Platform
-- Migration 0001: core schema, security (RLS), search & import functions
-- Target: Supabase (PostgreSQL 15+)
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('admin', 'stock_manager', 'staff');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.product_status as enum ('draft', 'active', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.image_type as enum ('front', 'back', 'side', 'fabric', 'detail', 'colour', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.stock_source as enum ('manual', 'csv_import', 'pos_sync');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Helper: updated_at trigger
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_en     text not null,
  name_km     text not null default '',
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.sizes (
  id          uuid primary key default gen_random_uuid(),
  label       text not null unique,          -- "M", "32", "42", "Free size"
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

-- Which sizes apply to which category (admin-customisable)
create table if not exists public.category_sizes (
  category_id uuid not null references public.categories(id) on delete cascade,
  size_id     uuid not null references public.sizes(id) on delete cascade,
  sort_order  int  not null default 0,
  primary key (category_id, size_id)
);

create table if not exists public.colours (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9]{2,6}$'),  -- used in SKUs: BLK, WHT, NVY
  name_en     text not null,
  name_km     text not null default '',
  hex         text not null default '#cccccc' check (hex ~ '^#[0-9a-fA-F]{6}$'),
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Branches & staff
-- ---------------------------------------------------------------------
create table if not exists public.branches (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9-]{2,12}$'),
  name_en     text not null,
  name_km     text not null default '',
  address     text not null default '',
  phone       text not null default '',
  telegram    text not null default '',
  is_active   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.staff_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  email       text not null default '',
  phone       text not null default '',
  branch_id   uuid references public.branches(id) on delete set null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  role        public.app_role not null default 'staff',
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Products, variants, images
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique check (code ~ '^[A-Z0-9][A-Z0-9-]{1,30}$'),
  name_en         text not null,
  name_km         text not null default '',
  category_id     uuid not null references public.categories(id) on delete restrict,
  description_en  text not null default '',
  description_km  text not null default '',
  price           numeric(12,2) not null default 0 check (price >= 0),
  status          public.product_status not null default 'draft',
  is_new_arrival  boolean not null default false,
  is_featured     boolean not null default false,
  is_best_seller  boolean not null default false,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  colour_id   uuid not null references public.colours(id) on delete restrict,
  size_id     uuid not null references public.sizes(id) on delete restrict,
  sku         text not null unique,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (product_id, colour_id, size_id)
);

create table if not exists public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid references public.products(id) on delete set null,  -- null = unlinked (in library)
  colour_id    uuid references public.colours(id) on delete set null,
  image_type   public.image_type not null default 'front',
  storage_path text not null unique,   -- full-size (max ~1600px) in bucket "product-images"
  thumb_path   text not null,          -- thumbnail (~480px)
  file_name    text not null default '',
  width        int,
  height       int,
  bytes        int,
  is_primary   boolean not null default false,
  sort_order   int not null default 0,
  uploaded_by  uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Stock: Product -> Colour -> Size (variant) -> Branch
-- ---------------------------------------------------------------------
create table if not exists public.branch_stock (
  variant_id  uuid not null references public.product_variants(id) on delete cascade,
  branch_id   uuid not null references public.branches(id) on delete cascade,
  quantity    int  not null default 0 check (quantity >= 0),
  version     int  not null default 1,          -- optimistic concurrency
  source      public.stock_source not null default 'manual',
  updated_by  uuid references auth.users(id) on delete set null,
  updated_at  timestamptz not null default now(),
  primary key (variant_id, branch_id)
);

-- ---------------------------------------------------------------------
-- Activity log & settings
-- ---------------------------------------------------------------------
create table if not exists public.activity_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid references auth.users(id) on delete set null,
  action       text not null,                 -- e.g. product.create, stock.update
  entity_type  text not null default '',
  entity_id    text not null default '',
  summary      text not null default '',
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create table if not exists public.site_settings (
  key         text primary key,
  value       jsonb not null,
  is_public   boolean not null default false,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- POS integration (future phase) — mapping, runs, errors
-- ---------------------------------------------------------------------
create table if not exists public.pos_product_mappings (
  pos_code    text primary key,
  variant_id  uuid not null references public.product_variants(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.pos_sync_runs (
  id            bigint generated always as identity primary key,
  source        public.stock_source not null,
  file_name     text not null default '',
  started_by    uuid references auth.users(id) on delete set null,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  status        text not null default 'running' check (status in ('running','success','partial','failed')),
  rows_total    int not null default 0,
  rows_applied  int not null default 0,
  rows_failed   int not null default 0
);

create table if not exists public.pos_sync_errors (
  id          bigint generated always as identity primary key,
  run_id      bigint not null references public.pos_sync_runs(id) on delete cascade,
  row_number  int not null,
  message     text not null,
  payload     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Indexes (built for 3,000+ products / ~100k variants)
-- ---------------------------------------------------------------------
create index if not exists products_category_idx      on public.products (category_id);
create index if not exists products_status_created_idx on public.products (status, created_at desc);
create index if not exists products_price_idx         on public.products (price);
create index if not exists products_flags_idx         on public.products (status) where is_new_arrival or is_featured or is_best_seller;
create index if not exists products_code_trgm         on public.products using gin (code extensions.gin_trgm_ops);
create index if not exists products_name_en_trgm      on public.products using gin (name_en extensions.gin_trgm_ops);
create index if not exists products_name_km_trgm      on public.products using gin (name_km extensions.gin_trgm_ops);
create index if not exists variants_product_idx       on public.product_variants (product_id);
create index if not exists variants_colour_size_idx   on public.product_variants (colour_id, size_id);
create index if not exists images_product_idx         on public.product_images (product_id, sort_order);
create index if not exists images_unlinked_idx        on public.product_images (created_at desc) where product_id is null;
create index if not exists stock_branch_idx           on public.branch_stock (branch_id);
create index if not exists activity_created_idx       on public.activity_logs (created_at desc);
create index if not exists pos_errors_run_idx         on public.pos_sync_errors (run_id);
create index if not exists category_sizes_size_idx    on public.category_sizes (size_id);

-- At most one primary image per product
create unique index if not exists images_one_primary on public.product_images (product_id) where is_primary and product_id is not null;

-- updated_at triggers
drop trigger if exists t_categories_touch on public.categories;
create trigger t_categories_touch before update on public.categories for each row execute function public.touch_updated_at();
drop trigger if exists t_branches_touch on public.branches;
create trigger t_branches_touch before update on public.branches for each row execute function public.touch_updated_at();
drop trigger if exists t_staff_touch on public.staff_profiles;
create trigger t_staff_touch before update on public.staff_profiles for each row execute function public.touch_updated_at();
drop trigger if exists t_products_touch on public.products;
create trigger t_products_touch before update on public.products for each row execute function public.touch_updated_at();
drop trigger if exists t_settings_touch on public.site_settings;
create trigger t_settings_touch before update on public.site_settings for each row execute function public.touch_updated_at();

-- SKU generation: CODE-COLOUR-SIZE  (e.g. PL-001-BLK-M)
create or replace function public.variant_set_sku()
returns trigger language plpgsql as $$
begin
  if new.sku is null or new.sku = '' then
    select p.code || '-' || c.code || '-' || upper(regexp_replace(s.label, '\s+', '', 'g'))
      into new.sku
      from public.products p, public.colours c, public.sizes s
     where p.id = new.product_id and c.id = new.colour_id and s.id = new.size_id;
  end if;
  return new;
end $$;
drop trigger if exists t_variant_sku on public.product_variants;
create trigger t_variant_sku before insert on public.product_variants for each row execute function public.variant_set_sku();

-- =====================================================================
-- Role helpers (SECURITY DEFINER so RLS policies can call them safely)
-- =====================================================================
create or replace function public.current_app_role()
returns public.app_role language sql stable security definer set search_path = public as $$
  select r.role
    from public.user_roles r
    join public.staff_profiles s on s.id = r.user_id and s.is_active
   where r.user_id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_app_role() is not null
$$;

create or replace function public.has_role(roles public.app_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() = any(roles), false)
$$;

create or replace function public.setting_bool(p_key text, p_default boolean)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::boolean from public.site_settings where key = p_key), p_default)
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.categories           enable row level security;
alter table public.sizes                enable row level security;
alter table public.category_sizes       enable row level security;
alter table public.colours              enable row level security;
alter table public.branches             enable row level security;
alter table public.staff_profiles       enable row level security;
alter table public.user_roles           enable row level security;
alter table public.products             enable row level security;
alter table public.product_variants     enable row level security;
alter table public.product_images       enable row level security;
alter table public.branch_stock         enable row level security;
alter table public.activity_logs        enable row level security;
alter table public.site_settings        enable row level security;
alter table public.pos_product_mappings enable row level security;
alter table public.pos_sync_runs        enable row level security;
alter table public.pos_sync_errors      enable row level security;

-- Reference data: readable by everyone, writable by admin
do $$
declare t text;
begin
  foreach t in array array['categories','sizes','category_sizes','colours'] loop
    execute format('drop policy if exists %I on public.%I', t||'_read', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t||'_read', t);
    execute format('drop policy if exists %I on public.%I', t||'_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.has_role(array[''admin'']::public.app_role[])) with check (public.has_role(array[''admin'']::public.app_role[]))', t||'_admin', t);
  end loop;
end $$;

-- Branches: public can read active branches (address/contact), admin writes
drop policy if exists branches_read on public.branches;
create policy branches_read on public.branches for select to anon, authenticated
  using (is_active or public.is_staff());
drop policy if exists branches_admin on public.branches;
create policy branches_admin on public.branches for all to authenticated
  using (public.has_role(array['admin']::public.app_role[]))
  with check (public.has_role(array['admin']::public.app_role[]));

-- Products: public sees active only; staff see all; admin writes
drop policy if exists products_public on public.products;
create policy products_public on public.products for select to anon, authenticated
  using (status = 'active' or public.is_staff());
drop policy if exists products_admin on public.products;
create policy products_admin on public.products for all to authenticated
  using (public.has_role(array['admin']::public.app_role[]))
  with check (public.has_role(array['admin']::public.app_role[]));

drop policy if exists variants_read on public.product_variants;
create policy variants_read on public.product_variants for select to anon, authenticated
  using (public.is_staff() or exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
drop policy if exists variants_admin on public.product_variants;
create policy variants_admin on public.product_variants for all to authenticated
  using (public.has_role(array['admin']::public.app_role[]))
  with check (public.has_role(array['admin']::public.app_role[]));

drop policy if exists images_read on public.product_images;
create policy images_read on public.product_images for select to anon, authenticated
  using (public.is_staff() or exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
drop policy if exists images_admin on public.product_images;
create policy images_admin on public.product_images for all to authenticated
  using (public.has_role(array['admin']::public.app_role[]))
  with check (public.has_role(array['admin']::public.app_role[]));

-- Stock quantities: staff only. Admin + stock manager write.
drop policy if exists stock_read on public.branch_stock;
create policy stock_read on public.branch_stock for select to authenticated using (public.is_staff());
drop policy if exists stock_write on public.branch_stock;
create policy stock_write on public.branch_stock for all to authenticated
  using (public.has_role(array['admin','stock_manager']::public.app_role[]))
  with check (public.has_role(array['admin','stock_manager']::public.app_role[]));

-- Staff profiles: staff read all (names in activity), admin manages
drop policy if exists staff_read on public.staff_profiles;
create policy staff_read on public.staff_profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
drop policy if exists staff_admin on public.staff_profiles;
create policy staff_admin on public.staff_profiles for all to authenticated
  using (public.has_role(array['admin']::public.app_role[]))
  with check (public.has_role(array['admin']::public.app_role[]));

drop policy if exists roles_read on public.user_roles;
create policy roles_read on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(array['admin']::public.app_role[]));
drop policy if exists roles_admin on public.user_roles;
create policy roles_admin on public.user_roles for all to authenticated
  using (public.has_role(array['admin']::public.app_role[]))
  with check (public.has_role(array['admin']::public.app_role[]));

-- Activity log: staff read; inserts only as yourself; nobody edits/deletes
drop policy if exists activity_read on public.activity_logs;
create policy activity_read on public.activity_logs for select to authenticated using (public.is_staff());
drop policy if exists activity_insert on public.activity_logs;
create policy activity_insert on public.activity_logs for insert to authenticated
  with check (public.is_staff() and actor_id = auth.uid());

-- Settings: public keys readable by everyone; admin writes
drop policy if exists settings_read on public.site_settings;
create policy settings_read on public.site_settings for select to anon, authenticated
  using (is_public or public.is_staff());
drop policy if exists settings_admin on public.site_settings;
create policy settings_admin on public.site_settings for all to authenticated
  using (public.has_role(array['admin']::public.app_role[]))
  with check (public.has_role(array['admin']::public.app_role[]));

-- POS tables: admin + stock manager
do $$
declare t text;
begin
  foreach t in array array['pos_product_mappings','pos_sync_runs','pos_sync_errors'] loop
    execute format('drop policy if exists %I on public.%I', t||'_rw', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.has_role(array[''admin'',''stock_manager'']::public.app_role[])) with check (public.has_role(array[''admin'',''stock_manager'']::public.app_role[]))', t||'_rw', t);
  end loop;
end $$;

-- =====================================================================
-- SEARCH — one internal function, two safe wrappers (public / staff)
-- =====================================================================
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
            or p.name_km ilike '%' || q.term || '%')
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
revoke all on function public._search_products(text,uuid,uuid,uuid,numeric,numeric,uuid,text,text,text,text,int,int) from public, anon, authenticated;

-- Staff search: full detail incl. quantities and branch filter
create or replace function public.staff_search_products(
  p_q text default null, p_category uuid default null, p_colour uuid default null, p_size uuid default null,
  p_min_price numeric default null, p_max_price numeric default null, p_branch uuid default null,
  p_stock text default 'any', p_status text default 'active', p_flag text default null,
  p_sort text default 'newest', p_limit int default 24, p_offset int default 0
)
returns table (
  id uuid, code text, name_en text, name_km text, category_id uuid, price numeric,
  status public.product_status, is_new_arrival boolean, created_at timestamptz,
  thumb_path text, image_path text, colours jsonb, sizes jsonb, total_stock bigint, total_count bigint
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  return query select * from public._search_products(p_q, p_category, p_colour, p_size, p_min_price, p_max_price,
                                                       p_branch, coalesce(p_stock,'any'), coalesce(p_status,'active'),
                                                       p_flag, p_sort, p_limit, p_offset);
end $$;
revoke all on function public.staff_search_products(text,uuid,uuid,uuid,numeric,numeric,uuid,text,text,text,text,int,int) from public, anon;
grant execute on function public.staff_search_products(text,uuid,uuid,uuid,numeric,numeric,uuid,text,text,text,text,int,int) to authenticated;

-- Public search: active products only, no quantities, price hidden if setting is off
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
           case when v_show_price then r.price end,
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
grant execute on function public.public_search_products(text,uuid,uuid,uuid,numeric,numeric,boolean,text,text,int,int) to anon, authenticated;

-- Public product detail (by code): product, images, colour/size availability (no quantities)
create or replace function public.public_product_detail(p_code text)
returns jsonb
language sql stable security definer set search_path = public set jit = off as $$
  select jsonb_build_object(
    'id', p.id, 'code', p.code, 'name_en', p.name_en, 'name_km', p.name_km,
    'description_en', p.description_en, 'description_km', p.description_km,
    'price', case when public.setting_bool('show_prices', true) then p.price end,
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
    'sizes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label) order by s.sort_order)
                        from public.sizes s
                       where exists (select 1 from public.product_variants v where v.product_id = p.id and v.size_id = s.id and v.is_active)), '[]'::jsonb)
  )
  from public.products p
  join public.categories c on c.id = p.category_id
  where p.code = upper(p_code) and p.status = 'active'
$$;
grant execute on function public.public_product_detail(text) to anon, authenticated;

-- =====================================================================
-- VARIANTS — create the colour x size grid for a product
-- =====================================================================
create or replace function public.sync_product_variants(p_product uuid, p_colours uuid[], p_sizes uuid[])
returns int
language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if not public.has_role(array['admin']::public.app_role[]) then
    raise exception 'not authorised' using errcode = '42501';
  end if;

  insert into public.product_variants (product_id, colour_id, size_id, sku)
  select p_product, c, s, ''
    from unnest(coalesce(p_colours, '{}')) c cross join unnest(coalesce(p_sizes, '{}')) s
  on conflict (product_id, colour_id, size_id) do update set is_active = true;

  -- Variants no longer selected: deactivate (keep history & stock records)
  update public.product_variants
     set is_active = false
   where product_id = p_product
     and (not (colour_id = any(coalesce(p_colours,'{}'))) or not (size_id = any(coalesce(p_sizes,'{}'))));

  select count(*) into n from public.product_variants where product_id = p_product and is_active;
  return n;
end $$;
grant execute on function public.sync_product_variants(uuid, uuid[], uuid[]) to authenticated;

-- =====================================================================
-- STOCK — safe updates with optimistic concurrency
-- p_rows: [{variant_id, branch_id, quantity, expected_version|null}]
-- If someone else changed a cell since you loaded it, the whole save is
-- rejected with STOCK_CONFLICT so nobody overwrites another person's count.
-- =====================================================================
create or replace function public.set_branch_stock(p_rows jsonb)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  r jsonb;
  v_cur public.branch_stock;
  n int := 0;
begin
  if not public.has_role(array['admin','stock_manager']::public.app_role[]) then
    raise exception 'not authorised' using errcode = '42501';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    if (r->>'quantity')::int < 0 then
      raise exception 'Quantity cannot be negative';
    end if;

    select * into v_cur from public.branch_stock
     where variant_id = (r->>'variant_id')::uuid and branch_id = (r->>'branch_id')::uuid
     for update;

    if found then
      if r ? 'expected_version' and r->>'expected_version' is not null
         and v_cur.version <> (r->>'expected_version')::int then
        raise exception 'STOCK_CONFLICT: stock was changed by someone else. Reload and try again.'
          using errcode = 'P0001';
      end if;
      if v_cur.quantity <> (r->>'quantity')::int then
        update public.branch_stock
           set quantity = (r->>'quantity')::int, version = version + 1,
               source = 'manual', updated_by = auth.uid(), updated_at = now()
         where variant_id = v_cur.variant_id and branch_id = v_cur.branch_id;
        n := n + 1;
      end if;
    else
      if r ? 'expected_version' and r->>'expected_version' is not null then
        raise exception 'STOCK_CONFLICT: stock was changed by someone else. Reload and try again.'
          using errcode = 'P0001';
      end if;
      insert into public.branch_stock (variant_id, branch_id, quantity, source, updated_by)
      values ((r->>'variant_id')::uuid, (r->>'branch_id')::uuid, (r->>'quantity')::int, 'manual', auth.uid());
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
grant execute on function public.set_branch_stock(jsonb) to authenticated;

-- =====================================================================
-- STOCK IMPORT (CSV export from POS today, POS API later)
-- p_rows: [{code, colour, size, branch, quantity, as_of?}]
--   code   = POS code (mapped), SKU, or product code (then colour+size required)
--   branch = branch code
--   as_of  = timestamp of the count in the POS. Rows older than the last
--            update in this system are rejected as conflicts (not applied).
-- =====================================================================
create or replace function public.import_stock(p_rows jsonb, p_source public.stock_source default 'csv_import', p_file_name text default '')
returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_run   bigint;
  r       jsonb;
  i       int := 0;
  ok      int := 0;
  bad     int := 0;
  v_var   uuid;
  v_br    uuid;
  v_qty   int;
  v_asof  timestamptz;
  v_cur   public.branch_stock;
  v_code  text;
  v_seen  text[] := '{}';
  v_key   text;
  v_msg   text;
begin
  if not public.has_role(array['admin','stock_manager']::public.app_role[]) then
    raise exception 'not authorised' using errcode = '42501';
  end if;

  insert into public.pos_sync_runs (source, file_name, started_by, rows_total)
  values (p_source, coalesce(p_file_name,''), auth.uid(), jsonb_array_length(p_rows))
  returning id into v_run;

  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    v_msg := null; v_var := null; v_br := null;
    v_code := upper(btrim(coalesce(r->>'code', '')));

    begin
      -- 1) explicit POS mapping  2) SKU  3) product code + colour + size
      select m.variant_id into v_var from public.pos_product_mappings m where m.pos_code = v_code;
      if v_var is null then
        select v.id into v_var from public.product_variants v where v.sku = v_code;
      end if;
      if v_var is null then
        select v.id into v_var
          from public.product_variants v
          join public.products p on p.id = v.product_id
          join public.colours c on c.id = v.colour_id
          join public.sizes s on s.id = v.size_id
         where p.code = v_code
           and (lower(c.name_en) = lower(btrim(r->>'colour')) or c.code = upper(btrim(r->>'colour')))
           and lower(s.label) = lower(btrim(r->>'size'));
      end if;
      if v_var is null then
        v_msg := 'Unknown product/variant: ' || coalesce(nullif(v_code,''), '(empty code)');
      end if;

      if v_msg is null then
        select b.id into v_br from public.branches b where b.code = upper(btrim(coalesce(r->>'branch','')));
        if v_br is null then v_msg := 'Unknown branch code: ' || coalesce(r->>'branch','(empty)'); end if;
      end if;

      if v_msg is null then
        if coalesce(r->>'quantity','') !~ '^\s*\d+\s*$' then
          v_msg := 'Quantity must be a whole number ≥ 0: ' || coalesce(r->>'quantity','(empty)');
        else
          v_qty := btrim(r->>'quantity')::int;
        end if;
      end if;

      if v_msg is null then
        v_key := v_var::text || '|' || v_br::text;
        if v_key = any(v_seen) then
          v_msg := 'Duplicate row for the same variant and branch in this file (first one kept)';
        else
          v_seen := v_seen || v_key;
        end if;
      end if;

      if v_msg is null then
        v_asof := nullif(btrim(coalesce(r->>'as_of','')), '')::timestamptz;
        select * into v_cur from public.branch_stock where variant_id = v_var and branch_id = v_br for update;
        if found and v_asof is not null and v_cur.updated_at > v_asof then
          v_msg := format('Conflict: stock was updated here at %s, after this file''s count (%s). Not applied.',
                          v_cur.updated_at, v_asof);
        end if;
      end if;

      if v_msg is null then
        insert into public.branch_stock (variant_id, branch_id, quantity, source, updated_by, updated_at)
        values (v_var, v_br, v_qty, p_source, auth.uid(), now())
        on conflict (variant_id, branch_id) do update
          set quantity = excluded.quantity, version = public.branch_stock.version + 1,
              source = excluded.source, updated_by = excluded.updated_by, updated_at = now();
        ok := ok + 1;
      end if;
    exception when others then
      v_msg := 'Row error: ' || sqlerrm;
    end;

    if v_msg is not null then
      bad := bad + 1;
      insert into public.pos_sync_errors (run_id, row_number, message, payload) values (v_run, i, v_msg, r);
    end if;
  end loop;

  update public.pos_sync_runs
     set finished_at = now(), rows_applied = ok, rows_failed = bad,
         status = case when bad = 0 then 'success' when ok = 0 then 'failed' else 'partial' end
   where id = v_run;

  return jsonb_build_object('run_id', v_run, 'total', i, 'applied', ok, 'failed', bad);
end $$;
grant execute on function public.import_stock(jsonb, public.stock_source, text) to authenticated;

-- =====================================================================
-- PRODUCT BULK IMPORT (CSV / Excel)
-- p_rows: [{code, name_en, name_km, category, description_en, description_km,
--           price, colours:"Black|White", sizes:"S|M|L", status,
--           new_arrival, featured, best_seller}]
-- Upserts by product code (no duplicates). Returns created/updated/errors.
-- =====================================================================
create or replace function public.import_products(p_rows jsonb)
returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  r        jsonb;
  i        int := 0;
  created  int := 0;
  updated  int := 0;
  errors   jsonb := '[]'::jsonb;
  v_code   text;
  v_cat    uuid;
  v_pid    uuid;
  v_new    boolean;
  v_cols   uuid[];
  v_sizes  uuid[];
  v_name   text;
  v_bad    text;
  v_status public.product_status;
  v_price  numeric;
begin
  if not public.has_role(array['admin']::public.app_role[]) then
    raise exception 'not authorised' using errcode = '42501';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    begin
      v_code := upper(btrim(coalesce(r->>'code','')));
      if v_code = '' then raise exception 'Missing product code'; end if;
      if coalesce(btrim(r->>'name_en'),'') = '' then raise exception 'Missing English name'; end if;

      select c.id into v_cat from public.categories c
       where c.slug = lower(btrim(r->>'category')) or lower(c.name_en) = lower(btrim(r->>'category'));
      if v_cat is null then raise exception 'Unknown category: %', coalesce(r->>'category','(empty)'); end if;

      v_price := nullif(regexp_replace(coalesce(r->>'price',''), '[^0-9.]', '', 'g'), '')::numeric;
      v_status := coalesce(nullif(lower(btrim(r->>'status')),''), 'active')::public.product_status;

      -- colours
      v_cols := '{}';
      foreach v_name in array string_to_array(coalesce(r->>'colours',''), '|') loop
        v_name := btrim(v_name);
        continue when v_name = '';
        select array_append(v_cols, c.id) into v_cols from public.colours c
         where lower(c.name_en) = lower(v_name) or c.code = upper(v_name);
        if not found then raise exception 'Unknown colour: % (add it in Colours first)', v_name; end if;
      end loop;

      -- sizes
      v_sizes := '{}';
      foreach v_name in array string_to_array(coalesce(r->>'sizes',''), '|') loop
        v_name := btrim(v_name);
        continue when v_name = '';
        select array_append(v_sizes, s.id) into v_sizes from public.sizes s where lower(s.label) = lower(v_name);
        if not found then raise exception 'Unknown size: % (add it in Product Sizes first)', v_name; end if;
      end loop;

      insert into public.products as p (code, name_en, name_km, category_id, description_en, description_km,
                                        price, status, is_new_arrival, is_featured, is_best_seller, created_by)
      values (v_code, btrim(r->>'name_en'), coalesce(btrim(r->>'name_km'),''), v_cat,
              coalesce(r->>'description_en',''), coalesce(r->>'description_km',''),
              coalesce(v_price, 0), v_status,
              coalesce(lower(r->>'new_arrival') in ('1','true','yes','y'), false),
              coalesce(lower(r->>'featured')    in ('1','true','yes','y'), false),
              coalesce(lower(r->>'best_seller') in ('1','true','yes','y'), false),
              auth.uid())
      on conflict (code) do update set
        name_en        = excluded.name_en,
        name_km        = case when excluded.name_km <> '' then excluded.name_km else p.name_km end,
        category_id    = excluded.category_id,
        description_en = case when excluded.description_en <> '' then excluded.description_en else p.description_en end,
        description_km = case when excluded.description_km <> '' then excluded.description_km else p.description_km end,
        price          = coalesce(v_price, p.price),
        status         = excluded.status,
        is_new_arrival = excluded.is_new_arrival,
        is_featured    = excluded.is_featured,
        is_best_seller = excluded.is_best_seller
      returning p.id, (xmax = 0) into v_pid, v_new;

      if array_length(v_cols,1) > 0 and array_length(v_sizes,1) > 0 then
        insert into public.product_variants (product_id, colour_id, size_id, sku)
        select v_pid, c, s, '' from unnest(v_cols) c cross join unnest(v_sizes) s
        on conflict (product_id, colour_id, size_id) do update set is_active = true;
      end if;

      if v_new then created := created + 1; else updated := updated + 1; end if;
    exception when others then
      errors := errors || jsonb_build_object('row', i, 'code', r->>'code', 'message', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('total', i, 'created', created, 'updated', updated, 'errors', errors);
end $$;
grant execute on function public.import_products(jsonb) to authenticated;

-- =====================================================================
-- Stock export view (CSV export / POS reconciliation)
-- =====================================================================
create or replace view public.stock_export
with (security_invoker = true) as
select p.code as product_code, v.sku, c.name_en as colour, s.label as size,
       b.code as branch, coalesce(bs.quantity, 0) as quantity, bs.updated_at, bs.source
  from public.product_variants v
  join public.products p on p.id = v.product_id
  join public.colours  c on c.id = v.colour_id
  join public.sizes    s on s.id = v.size_id
  cross join public.branches b
  left join public.branch_stock bs on bs.variant_id = v.id and bs.branch_id = b.id
 where v.is_active and b.is_active;

-- Overview stats for the dashboard
create or replace function public.dashboard_stats()
returns jsonb
language plpgsql stable security definer set search_path = public set jit = off as $$
begin
  if not public.is_staff() then raise exception 'not authorised' using errcode = '42501'; end if;
  return jsonb_build_object(
    'products_active',   (select count(*) from public.products where status = 'active'),
    'products_draft',    (select count(*) from public.products where status = 'draft'),
    'products_archived', (select count(*) from public.products where status = 'archived'),
    'variants',          (select count(*) from public.product_variants where is_active),
    'units_in_stock',    (select coalesce(sum(quantity),0) from public.branch_stock),
    'variants_out',      (select count(*) from public.product_variants v
                           where v.is_active and coalesce((select sum(quantity) from public.branch_stock bs where bs.variant_id = v.id),0) = 0),
    'no_photo',          (select count(*) from public.products p
                           where p.status <> 'archived' and not exists (select 1 from public.product_images i where i.product_id = p.id)),
    'unlinked_images',   (select count(*) from public.product_images where product_id is null),
    'branches',          (select count(*) from public.branches where is_active),
    'new_arrivals',      (select count(*) from public.products where status = 'active' and is_new_arrival),
    'last_import',       (select to_jsonb(r) from (select id, source, file_name, finished_at, status, rows_applied, rows_failed
                                                     from public.pos_sync_runs order by started_at desc limit 1) r)
  );
end $$;
grant execute on function public.dashboard_stats() to authenticated;

-- =====================================================================
-- First admin bootstrap (run once from the SQL editor, never from the app)
--   select public.bootstrap_admin('owner@example.com', 'Owner Name');
-- =====================================================================
create or replace function public.bootstrap_admin(p_email text, p_name text default '')
returns text
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then
    return 'No auth user with that email. Create it first in Authentication > Users.';
  end if;
  insert into public.staff_profiles (id, full_name, email, is_active)
  values (v_id, coalesce(p_name,''), p_email, true)
  on conflict (id) do update set is_active = true;
  insert into public.user_roles (user_id, role) values (v_id, 'admin')
  on conflict (user_id) do update set role = 'admin';
  return 'OK: ' || p_email || ' is now an admin.';
end $$;
revoke all on function public.bootstrap_admin(text, text) from public, anon, authenticated;

-- Grants for the API roles (RLS still applies)
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- Stock export exposes quantities: staff only
revoke select on public.stock_export from anon;
