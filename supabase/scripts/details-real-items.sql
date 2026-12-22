-- One-off (run once, after migration 0004): hides the demo products and adds draft
-- details for the first five real items. Written from each item's photo.
-- Fabric content and care are left empty: a photo cannot show them. Fill them in from the label.
begin;

update public.products set status = 'draft'
 where status = 'active' and description_en like 'DEMO PRODUCT.%';

-- Pleated trousers: same cut in four colours
update public.products set
  features_en = E'Two pleats on each side at the front\nPressed crease down the front of each leg\nFlat waistband with belt loops\nSlanted side pockets\nPlain, single-colour fabric',
  features_km = E'មានភ្លីពីរនៅខាងមុខម្ខាងៗ\nមានគំនូសអ៊ុតត្រង់តាមជើងខោខាងមុខ\nចង្កេះរាបស្មើ មានរន្ធខ្សែក្រវាត់\nហោប៉ៅចំហៀងទាំងសងខាង\nក្រណាត់ពណ៌ដើមមួយពណ៌',
  fit_en = 'Straight leg, full length. The pleats give more room at the hips and thighs.',
  fit_km = 'ជើងត្រង់ ប្រវែងវែងពេញ។ ភ្លីខាងមុខធ្វើឱ្យធូរស្រួលត្រង់ត្រគាក និងភ្លៅ។'
where code in ('2202-16', '2202-19', '2202-20', '2202-35') and features_en = '' and fit_en = '';

update public.products set
  description_en = 'Black pleated trousers with a clean, formal look. Wear them with a shirt for work, meetings and events.',
  description_km = 'ខោជើងវែងពណ៌ខ្មៅមានភ្លី មើលទៅសមរម្យ និងផ្លូវការ។ ស្លៀកជាមួយអាវសឺមីសម្រាប់ធ្វើការ ប្រជុំ និងចូលរួមកម្មវិធី។'
where code = '2202-16' and description_en = '';

update public.products set
  description_en = 'Khaki shorts with a neat pressed crease. Easy to wear with a polo or T-shirt on days off.',
  description_km = 'ខោខ្លីពណ៌កាគី មានគំនូសអ៊ុតត្រង់ស្អាត។ ងាយស្រួលស្លៀកជាមួយអាវប៉ូឡូ ឬអាវយឺតនៅថ្ងៃសម្រាក។',
  features_en = E'Flat front with a pressed crease\nButton waist with metal zip\nBelt loops\nSlanted side pockets\nVisible stitching along the pockets',
  features_km = E'ខាងមុខរាបស្មើ មានគំនូសអ៊ុតត្រង់\nចង្កេះមានឡេវ និងរ៉ូតដែក\nមានរន្ធខ្សែក្រវាត់\nហោប៉ៅចំហៀងទាំងសងខាង\nមានថ្នេរដេរឃើញច្បាស់តាមមាត់ហោប៉ៅ',
  fit_en = 'Straight leg, ending around the knee.',
  fit_km = 'ជើងត្រង់ ប្រវែងប្រហែលត្រឹមជង្គង់។'
where code = '8128-8' and description_en = '' and features_en = '';

commit;
