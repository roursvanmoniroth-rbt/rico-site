-- OPTIONAL load test: adds 3,000 generated products (LT-00001 ...) with
-- variants and stock in every branch, to check search speed at full scale.
-- Remove afterwards with:
--   delete from public.products where code like 'LT-%';
do $$
declare cats uuid[]; cols uuid[];
begin
  select array_agg(id) into cats from public.categories where slug <> 'underwear';
  select array_agg(id) into cols from public.colours;
  insert into public.products (code, name_en, name_km, category_id, price, status, is_new_arrival, created_at)
  select 'LT-' || lpad(g::text, 5, '0'), 'Load Test Item ' || g, 'ទំនិញសាកល្បង ' || g,
         cats[1 + (g % array_length(cats,1))], 10 + (g % 90), 'active', g % 25 = 0,
         now() - make_interval(mins => g)
    from generate_series(1, 3000) g;
  insert into public.product_variants (product_id, colour_id, size_id, sku)
  select p.id, cols[1 + ((substr(p.code,4)::int + k) % array_length(cols,1))], cs.size_id, ''
    from public.products p
    join public.category_sizes cs on cs.category_id = p.category_id
    cross join generate_series(0, 3) k
   where p.code like 'LT-%'
  on conflict do nothing;
  insert into public.branch_stock (variant_id, branch_id, quantity)
  select v.id, b.id, floor(random() * 6)::int
    from public.product_variants v
    join public.products p on p.id = v.product_id and p.code like 'LT-%'
    cross join public.branches b
  on conflict do nothing;
end $$;
analyze;
