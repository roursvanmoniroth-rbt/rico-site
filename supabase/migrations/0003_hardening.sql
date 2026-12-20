-- Migration 0003: security hardening (applied 2026-12-20 after Supabase security advisor review)
alter function public.touch_updated_at() set search_path = public;
alter function public.variant_set_sku() set search_path = public;
revoke execute on function public.current_app_role() from public, anon, authenticated;
revoke execute on function public.setting_bool(text, boolean) from public, anon, authenticated;
revoke execute on function public.has_role(public.app_role[]) from public, anon;
revoke execute on function public.dashboard_stats() from public, anon;
revoke execute on function public.bootstrap_admin(text, text) from public, anon, authenticated;
revoke execute on function public.sync_product_variants(uuid, uuid[], uuid[]) from public, anon;
revoke execute on function public.set_branch_stock(jsonb) from public, anon;
revoke execute on function public.import_stock(jsonb, public.stock_source, text) from public, anon;
revoke execute on function public.import_products(jsonb) from public, anon;
revoke execute on function public.staff_search_products(text,uuid,uuid,uuid,numeric,numeric,uuid,text,text,text,text,int,int) from public, anon;
grant execute on function public.has_role(public.app_role[]) to authenticated;
grant execute on function public.is_staff() to anon, authenticated;
