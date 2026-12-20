-- =====================================================================
-- Seed data: categories, sizes, colours, settings + DEMO products/branches
-- Demo products, prices, branches and stock are EXAMPLES for testing only.
-- Replace them with real data (Bulk Upload / Branch Management) before launch.
-- Safe to re-run: uses ON CONFLICT.
-- =====================================================================

-- Categories ----------------------------------------------------------
insert into public.categories (slug, name_en, name_km, sort_order) values
  ('formal-shirts',    'Formal Shirts',    'អាវសឺមីផ្លូវការ', 10),
  ('polo-shirts',      'Polo Shirts',      'អាវប៉ូឡូ',        20),
  ('t-shirts',         'T-shirts',         'អាវយឺត',          30),
  ('jeans',            'Jeans',            'ខោខូវប៊យ',        40),
  ('formal-trousers',  'Formal Trousers',  'ខោផ្លូវការ',       50),
  ('casual-trousers',  'Casual Trousers',  'ខោធម្មតា',        60),
  ('shorts',           'Shorts',           'ខោខ្លី',          70),
  ('jackets',          'Jackets',          'អាវក្រៅ',         80),
  ('shoes',            'Shoes',            'ស្បែកជើង',        90),
  ('accessories',      'Accessories',      'គ្រឿងតុបតែង',     100),
  ('underwear',        'Underwear',        'ខោអាវក្នុង',      110)
on conflict (slug) do nothing;

-- Sizes ---------------------------------------------------------------
insert into public.sizes (label, sort_order) values
  ('S',10),('M',20),('L',30),('XL',40),('2XL',50),('3XL',60),
  ('28',110),('29',120),('30',130),('31',140),('32',150),('33',160),('34',170),('36',180),('38',190),('40',200),
  ('39',300),('41',310),('42',320),('43',330),('44',340),('45',350),
  ('Free size',900)
on conflict (label) do nothing;

-- Sizes per category (admin can change these in Product Sizes) ----------
with m(slug, labels) as (values
  ('formal-shirts',   array['S','M','L','XL','2XL','3XL']),
  ('polo-shirts',     array['S','M','L','XL','2XL','3XL']),
  ('t-shirts',        array['S','M','L','XL','2XL','3XL']),
  ('jackets',         array['S','M','L','XL','2XL','3XL']),
  ('jeans',           array['28','29','30','31','32','33','34','36','38','40']),
  ('formal-trousers', array['28','29','30','31','32','33','34','36','38','40']),
  ('casual-trousers', array['28','29','30','31','32','33','34','36','38','40']),
  ('shorts',          array['28','29','30','31','32','33','34','36','38','40']),
  ('shoes',           array['39','40','41','42','43','44','45']),
  ('accessories',     array['Free size'])
  -- 'underwear': sizes not specified yet — set them in Product Sizes
)
insert into public.category_sizes (category_id, size_id, sort_order)
select c.id, s.id, s.sort_order
  from m
  join public.categories c on c.slug = m.slug
  join lateral unnest(m.labels) l(label) on true
  join public.sizes s on s.label = l.label
on conflict do nothing;

-- Colours -------------------------------------------------------------
insert into public.colours (code, name_en, name_km, hex, sort_order) values
  ('BLK','Black',      'ខ្មៅ',          '#111111', 10),
  ('WHT','White',      'ស',             '#f7f7f5', 20),
  ('NVY','Navy',       'ខៀវទឹកសមុទ្រ',  '#1f2a44', 30),
  ('GRY','Grey',       'ប្រផេះ',        '#8a8d91', 40),
  ('LBL','Light Blue', 'ខៀវខ្ចី',       '#a9c6e8', 50),
  ('DBL','Dark Blue',  'ខៀវចាស់',       '#22395e', 60),
  ('BEI','Beige',      'ពណ៌ក្រែម',      '#d9c8a9', 70),
  ('KHA','Khaki',      'កាគី',          '#b8a272', 80),
  ('BRN','Brown',      'ត្នោត',         '#6b4a2f', 90),
  ('OLV','Olive',      'បៃតងអូលីវ',     '#5e6b3a', 100),
  ('MRN','Maroon',     'ក្រហមចាស់',     '#6d1f2a', 110)
on conflict (code) do nothing;

-- Site settings (contact details intentionally blank: fill in Settings) --
insert into public.site_settings (key, value, is_public) values
  ('brand_name',          '"RICO BUNTHOEUN"', true),
  ('show_prices',         'true',  true),
  ('currency_symbol',     '"$"',   true),
  ('contact_phone',       '""',    true),
  ('telegram_username',   '""',    true),
  ('messenger_username',  '""',    true),
  ('facebook_url',        '""',    true),
  ('contact_email',       '""',    true),
  ('contact_address_en',  '""',    true),
  ('contact_address_km',  '""',    true),
  ('store_hours',         '""',    true),
  ('pos_last_sync_note',  '"POS integration not connected. Stock is entered manually or imported from POS CSV exports."', false)
on conflict (key) do nothing;

-- =====================================================================
-- DEMO DATA (for testing). Delete or archive before going live.
-- =====================================================================
insert into public.branches (code, name_en, name_km, address, sort_order) values
  ('BR-A', 'Demo Branch A', 'សាខាសាកល្បង A', 'Set the real address in Branch Management', 10),
  ('BR-B', 'Demo Branch B', 'សាខាសាកល្បង B', 'Set the real address in Branch Management', 20),
  ('BR-C', 'Demo Branch C', 'សាខាសាកល្បង C', 'Set the real address in Branch Management', 30)
on conflict (code) do nothing;

do $$
declare
  rec record;
  v_pid uuid;
  v_cat uuid;
  v_i int := 0;
begin
  perform setseed(0.42);
  for rec in
    select * from (values
      -- code,    name_en,                         name_km,                         category,         price, colours,                    new,   feat,  best
      ('FS-001','Classic Oxford Formal Shirt',    'អាវសឺមីផ្លូវការ Oxford',          'formal-shirts',  'BLK,WHT,LBL,NVY', true,  true,  false),
      ('FS-002','Slim Fit Poplin Shirt',          'អាវសឺមី Poplin រាងស្លីម',          'formal-shirts',  'WHT,LBL,GRY',     true,  false, true ),
      ('FS-003','Easy-Iron Business Shirt',       'អាវសឺមីការងារ ងាយអ៊ុត',            'formal-shirts',  'WHT,LBL',         false, true,  true ),
      ('FS-004','Fine Stripe Formal Shirt',       'អាវសឺមីផ្លូវការ ឆ្នូតតូច',          'formal-shirts',  'LBL,WHT,NVY',     false, false, false),
      ('FS-005','Mandarin Collar Shirt',          'អាវសឺមីកអាវចិន',                  'formal-shirts',  'WHT,BLK,BEI',     true,  false, false),
      ('FS-006','Linen Blend Long Sleeve Shirt',  'អាវសឺមីដៃវែង ក្រណាត់លីនីន',        'formal-shirts',  'WHT,BEI,LBL',     false, true,  false),
      ('PL-001','Premium Polo Shirt',             'អាវប៉ូឡូ ពិសេស',                  'polo-shirts',    'BLK,WHT,NVY,GRY', true,  true,  true ),
      ('PL-002','Pique Cotton Polo',              'អាវប៉ូឡូ កប្បាស Pique',            'polo-shirts',    'NVY,MRN,OLV,WHT', false, false, true ),
      ('PL-003','Tipped Collar Polo',             'អាវប៉ូឡូ កអាវមានឆ្នូត',            'polo-shirts',    'NVY,WHT,BLK',     true,  false, false),
      ('PL-004','Performance Golf Polo',          'អាវប៉ូឡូ វាយកូនហ្គោល',            'polo-shirts',    'WHT,GRY,NVY',     false, true,  false),
      ('PL-005','Knitted Polo Shirt',             'អាវប៉ូឡូ ក្រណាត់ត្បាញ',            'polo-shirts',    'BEI,BRN,NVY',     true,  false, false),
      ('TS-001','Essential Crew Neck T-shirt',    'អាវយឺត កមូល',                    't-shirts',       'BLK,WHT,GRY,NVY', false, false, true ),
      ('TS-002','V-Neck Cotton T-shirt',          'អាវយឺត កអក្សរ V',                 't-shirts',       'WHT,BLK,GRY',     false, false, false),
      ('TS-003','Heavyweight Pocket Tee',         'អាវយឺត ក្រាស់ មានហោប៉ៅ',           't-shirts',       'OLV,BEI,BLK',     true,  false, false),
      ('TS-004','Henley Long Sleeve Tee',         'អាវយឺតដៃវែង Henley',              't-shirts',       'GRY,NVY,MRN',     false, true,  false),
      ('JN-001','Slim Fit Stretch Jeans',         'ខោខូវប៊យ រាងស្លីម យឺត',            'jeans',          'DBL,BLK,LBL',     true,  true,  true ),
      ('JN-002','Regular Fit Classic Jeans',      'ខោខូវប៊យ រាងធម្មតា',              'jeans',          'DBL,LBL',         false, false, true ),
      ('JN-003','Straight Leg Dark Wash Jeans',   'ខោខូវប៊យ ជើងត្រង់ ពណ៌ចាស់',         'jeans',          'DBL,BLK',         false, false, false),
      ('JN-004','Tapered Comfort Jeans',          'ខោខូវប៊យ ស្រួលពាក់',              'jeans',          'DBL,GRY',         true,  false, false),
      ('FT-001','Wool Blend Dress Trousers',      'ខោផ្លូវការ ក្រណាត់រោមចៀមលាយ',      'formal-trousers','BLK,NVY,GRY',     false, true,  true ),
      ('FT-002','Slim Fit Suit Trousers',         'ខោឈុត រាងស្លីម',                 'formal-trousers','BLK,GRY,NVY',     true,  false, false),
      ('FT-003','Pleated Formal Trousers',        'ខោផ្លូវការ មានផ្នត់',              'formal-trousers','BLK,BRN,GRY',     false, false, false),
      ('FT-004','Easy-Care Office Trousers',      'ខោការិយាល័យ ងាយថែទាំ',            'formal-trousers','BLK,NVY',         false, false, true ),
      ('CT-001','Cotton Chino Trousers',          'ខោ Chino កប្បាស',                 'casual-trousers','KHA,NVY,BEI,OLV', true,  true,  true ),
      ('CT-002','Stretch Twill Trousers',         'ខោ Twill យឺត',                   'casual-trousers','BLK,GRY,KHA',     false, false, false),
      ('CT-003','Drawstring Linen Trousers',      'ខោលីនីន មានខ្សែចង',               'casual-trousers','BEI,WHT,OLV',     true,  false, false),
      ('SH-001','Chino Shorts',                   'ខោខ្លី Chino',                   'shorts',         'KHA,NVY,BEI',     true,  false, true ),
      ('SH-002','Denim Shorts',                   'ខោខ្លី ខូវប៊យ',                  'shorts',         'DBL,LBL',         false, false, false),
      ('SH-003','Linen Blend Shorts',             'ខោខ្លី ក្រណាត់លីនីន',              'shorts',         'BEI,OLV,NVY',     false, true,  false),
      ('JK-001','Lightweight Bomber Jacket',      'អាវក្រៅ Bomber ស្រាល',             'jackets',        'BLK,OLV,NVY',     true,  true,  false),
      ('JK-002','Denim Trucker Jacket',           'អាវក្រៅ ខូវប៊យ',                 'jackets',        'DBL,BLK',         false, false, true ),
      ('JK-003','Unstructured Blazer',            'អាវធំ Blazer ស្រាល',              'jackets',        'NVY,GRY,BEI',     false, true,  false),
      ('JK-004','Water-Resistant Rain Jacket',    'អាវភ្លៀង ការពារទឹក',              'jackets',        'BLK,NVY',         true,  false, false),
      ('SW-001','Leather Oxford Shoes',           'ស្បែកជើង Oxford ស្បែកពិត',         'shoes',          'BLK,BRN',         false, true,  true ),
      ('SW-002','Suede Loafers',                  'ស្បែកជើង Loafer ស្បែកស៊ុយអែត',      'shoes',          'BRN,NVY,BEI',     true,  false, false),
      ('SW-003','Leather Derby Shoes',            'ស្បែកជើង Derby ស្បែក',            'shoes',          'BLK,BRN',         false, false, false),
      ('SW-004','Canvas Sneakers',                'ស្បែកជើងប៉ាតា ក្រណាត់',            'shoes',          'WHT,BLK,NVY',     true,  false, true ),
      ('AC-001','Reversible Leather Belt',        'ខ្សែក្រវ៉ាត់ស្បែក ប្រើពីរមុខ',       'accessories',    'BLK,BRN',         false, true,  true ),
      ('AC-002','Silk Necktie',                   'ក្រវ៉ាត់ក សូត្រ',                  'accessories',    'NVY,MRN,BLK',     false, false, false),
      ('AC-003','Cotton Baseball Cap',            'មួកកប្បាស',                       'accessories',    'BLK,NVY,BEI',     true,  false, false),
      ('AC-004','Leather Bifold Wallet',          'កាបូបលុយ ស្បែក',                  'accessories',    'BLK,BRN',         false, false, true )
    ) as t(code, name_en, name_km, cat, colours, is_new, is_feat, is_best)
  loop
    v_i := v_i + 1;
    select id into v_cat from public.categories where slug = rec.cat;

    insert into public.products (code, name_en, name_km, category_id, description_en, description_km, price,
                                 status, is_new_arrival, is_featured, is_best_seller, created_at)
    values (rec.code, rec.name_en, rec.name_km, v_cat,
            'DEMO PRODUCT. ' || rec.name_en || ' — replace this description with the real fabric, fit and care details.',
            'ផលិតផលសាកល្បង។ សូមប្ដូរការពិពណ៌នានេះ ជាព័ត៌មានពិតអំពីក្រណាត់ និងរាង។',
            -- demo prices only (whole dollars between 9 and 89); set real prices before launch
            (9 + floor(random() * 80))::numeric,
            'active', rec.is_new, rec.is_feat, rec.is_best,
            now() - make_interval(days => (60 - v_i)))
    on conflict (code) do nothing
    returning id into v_pid;

    continue when v_pid is null;

    insert into public.product_variants (product_id, colour_id, size_id, sku)
    select v_pid, c.id, cs.size_id, ''
      from public.colours c
      join public.category_sizes cs on cs.category_id = v_cat
     where c.code = any(string_to_array(rec.colours, ','));

    -- Random demo stock, with ~20% of cells empty so out-of-stock is testable
    insert into public.branch_stock (variant_id, branch_id, quantity, source)
    select v.id, b.id,
           case when random() < 0.2 then 0 else 1 + floor(random() * 12)::int end,
           'manual'
      from public.product_variants v
      cross join public.branches b
     where v.product_id = v_pid;
  end loop;
end $$;
