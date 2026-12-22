-- A description for each product picture, shown with the detail pictures on the item page
alter table public.product_images
  add column if not exists caption_en text not null default '' check (char_length(caption_en) <= 1000),
  add column if not exists caption_km text not null default '' check (char_length(caption_km) <= 1000);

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
