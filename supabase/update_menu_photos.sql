-- ============================================================================
-- Apply the new menu photos to the LIVE menu.
--
-- The seed file (supabase/seed.sql) only affects a fresh `supabase db reset`
-- locally. Your production menu lives in the hosted database, so run this once
-- to point each live item at the new artwork.
--
-- The images are served by the web app itself from apps/web/public/images/menu/
-- (deployed with the site), so these relative URLs resolve with no storage
-- upload needed. Match is by item name, so it is safe to re-run.
--
-- HOW TO RUN: Supabase dashboard -> SQL Editor -> paste -> Run.
-- (Or: `supabase db execute --file supabase/update_menu_photos.sql` against the
-- linked project.)
--
-- Real photos (.jpg) are from our Facebook Marketplace listings; the soup,
-- sel roti, chai and lassi are on-brand illustrations (swap for real photos
-- anytime via /admin/menu once you have them).
-- ============================================================================

update public.menu_items set image_url = '/images/menu/chicken-steamed.jpg' where name = 'Chicken Steamed Momo';
update public.menu_items set image_url = '/images/menu/veg-steamed.jpg'     where name = 'Veg Steamed Momo';
update public.menu_items set image_url = '/images/menu/chicken-fried.jpg'   where name = 'Chicken Fried Momo';
update public.menu_items set image_url = '/images/menu/veg-fried.jpg'       where name = 'Veg Fried Momo';
update public.menu_items set image_url = '/images/menu/chicken-jhol.svg'    where name = 'Chicken Jhol Momo';
update public.menu_items set image_url = '/images/menu/veg-jhol.svg'        where name = 'Veg Jhol Momo';
update public.menu_items set image_url = '/images/menu/chilli-achar.jpg'    where name = 'Chilli Achar';
update public.menu_items set image_url = '/images/menu/sel-roti.svg'        where name = 'Sel Roti';
update public.menu_items set image_url = '/images/menu/masala-chai.svg'     where name = 'Masala Chai';
update public.menu_items set image_url = '/images/menu/mango-lassi.svg'     where name = 'Mango Lassi';
