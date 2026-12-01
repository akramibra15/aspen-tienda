-- =====================================================================
-- ASPEN · TIENDA EN LÍNEA · base de datos
-- Pégalo completo en el SQL Editor de tu proyecto NUEVO de Supabase
-- (el de la tienda, NO el del ERP) y presiona Run.
-- Se puede volver a correr sin problema: no borra nada.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Tablas ------------------------------------------------------------
-- Toda la información de la tienda: categorías, productos, textos y pedidos.
create table if not exists public.docs (
  collection text not null check (collection in ('categorias', 'productos', 'config', 'pedidos')),
  id text not null check (length(id) between 1 and 120),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);
-- Las personas que pueden entrar al panel (la contraseña la guarda Supabase Auth, cifrada).
create table if not exists public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  name text not null default '',
  role text not null default 'editor' check (role in ('admin', 'editor')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_login timestamptz
);
create sequence if not exists public.pedido_num start 1001;

create or replace function public.docs_touch() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before update on public.docs for each row execute function public.docs_touch();

-- 2. ¿Quién es del equipo? ---------------------------------------------
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and active) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and active and role = 'admin') $$;
-- La pantalla "crea tu administrador" solo aparece mientras no exista nadie.
create or replace function public.panel_needs_setup() returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.perfiles) $$;
create or replace function public.touch_login() returns void language sql security definer set search_path = public as $$
  update public.perfiles set last_login = now() where id = auth.uid() $$;

-- 3. Seguridad (RLS) ---------------------------------------------------
-- Cualquiera puede VER categorías, productos y los textos de la tienda.
-- Los pedidos y los usuarios solo los ve el equipo.
-- Solo el equipo puede cambiar cosas. Los clientes solo crean pedidos con place_order().
alter table public.docs enable row level security;
alter table public.perfiles enable row level security;
drop policy if exists "docs: ver" on public.docs;
drop policy if exists "docs: crear (equipo)" on public.docs;
drop policy if exists "docs: cambiar (equipo)" on public.docs;
drop policy if exists "docs: borrar (equipo)" on public.docs;
create policy "docs: ver" on public.docs for select to anon, authenticated
  using (collection in ('categorias', 'productos') or (collection = 'config' and id = 'sitio') or public.is_staff());
create policy "docs: crear (equipo)" on public.docs for insert to authenticated with check (public.is_staff());
create policy "docs: cambiar (equipo)" on public.docs for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "docs: borrar (equipo)" on public.docs for delete to authenticated using (public.is_staff());
drop policy if exists "perfiles: ver (equipo)" on public.perfiles;
create policy "perfiles: ver (equipo)" on public.perfiles for select to authenticated using (public.is_staff() or id = auth.uid());

revoke all on public.docs, public.perfiles from anon, authenticated;
grant select on public.docs to anon, authenticated;
grant insert, update, delete on public.docs to authenticated;
grant select on public.perfiles to authenticated;
grant all on public.docs, public.perfiles to service_role;
revoke all on function public.panel_needs_setup() from public;
grant execute on function public.panel_needs_setup() to anon, authenticated;
grant execute on function public.is_staff(), public.is_admin() to anon, authenticated;
revoke all on function public.touch_login() from public;
grant execute on function public.touch_login() to authenticated;

-- 4. Hacer un pedido desde la tienda ------------------------------------
-- Corre en el servidor: toma precios, stock y descuentos de la base de datos
-- (el cliente no los puede alterar), descuenta el stock y numera el pedido.
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb; c jsonb := coalesce(p -> 'customer', '{}'::jsonb); it jsonb; prod jsonb;
  items jsonb := '[]'::jsonb; out_items jsonb := '[]'::jsonb; l jsonb;
  qty int; st int; frm int; price numeric; sub numeric := 0; disc numeric := 0; ship numeric := 0;
  pct numeric; cat_a text; cat_b text; good text[] := '{}'; g record;
  v_ship text := coalesce(p ->> 'ship', ''); v_pay text := coalesce(p ->> 'pay', '');
  v_color text; v_img text; v_id text; v_num text; v_at text; v_order jsonb;
  v_name text := btrim(coalesce(c ->> 'name', '')); v_phone text := btrim(coalesce(c ->> 'phone', ''));
begin
  if length(v_name) < 2 then raise exception 'Escribe tu nombre.'; end if;
  if length(regexp_replace(v_phone, '\D', '', 'g')) < 8 then raise exception 'Escribe un teléfono válido de 8 dígitos.'; end if;
  if v_ship not in ('domicilio', 'recoger') then raise exception 'Elige cómo quieres recibir tu pedido.'; end if;
  if v_pay not in ('transferencia', 'contraentrega', 'tienda') or (v_pay = 'tienda' and v_ship <> 'recoger') then raise exception 'Elige una forma de pago válida.'; end if;
  if v_ship = 'domicilio' and (btrim(coalesce(c ->> 'address', '')) = '' or btrim(coalesce(c ->> 'zone', '')) = '') then raise exception 'Escribe la dirección de entrega.'; end if;
  if jsonb_typeof(p -> 'items') <> 'array' or jsonb_array_length(p -> 'items') = 0 then raise exception 'Tu carrito está vacío.'; end if;
  if jsonb_array_length(p -> 'items') > 30 then raise exception 'Tu pedido tiene demasiados productos. Escríbenos por WhatsApp.'; end if;

  select data into cfg from docs where collection = 'config' and id = 'sitio';
  cfg := coalesce(cfg, '{}'::jsonb);
  pct := case when coalesce((cfg ->> 'comboOn')::boolean, true) then least(90, greatest(0, coalesce((cfg ->> 'comboPct')::numeric, 10))) else 0 end;
  cat_a := coalesce(cfg ->> 'comboA', 'escritorios'); cat_b := coalesce(cfg ->> 'comboB', 'sillas');

  for it in select * from jsonb_array_elements(p -> 'items') loop
    qty := least(99, greatest(1, coalesce((it ->> 'qty')::int, 1)));
    select data into prod from docs where collection = 'productos' and id = it ->> 'id' for update;
    if prod is null or coalesce((prod ->> 'active')::boolean, true) = false then raise exception 'Un producto de tu carrito ya no está disponible.'; end if;
    st := greatest(0, floor(coalesce((prod ->> 'stock')::numeric, 0)))::int;
    if qty > st and not coalesce((prod ->> 'backorder')::boolean, false) then raise exception 'Solo quedan % unidades de %.', st, prod ->> 'name'; end if;
    price := case when coalesce((prod ->> 'sale')::numeric, 0) > 0 and (prod ->> 'sale')::numeric < coalesce((prod ->> 'price')::numeric, 0)
                  then (prod ->> 'sale')::numeric else coalesce((prod ->> 'price')::numeric, 0) end;
    frm := least(qty, st);
    v_color := case when coalesce(prod -> 'colors', '[]'::jsonb) ? coalesce(it ->> 'color', '') then it ->> 'color' else '' end;
    v_img := coalesce(prod -> 'imgs' ->> greatest(0, coalesce((select (ord - 1)::int from jsonb_array_elements_text(prod -> 'colors') with ordinality x(v, ord) where v = v_color and jsonb_array_length(prod -> 'imgs') >= jsonb_array_length(prod -> 'colors')), 0)), '');
    items := items || jsonb_build_object('pid', it ->> 'id', 'combo', left(coalesce(it ->> 'combo', ''), 40), 'cat', prod ->> 'cat', 'name', prod ->> 'name',
      'sku', coalesce(prod ->> 'sku', ''), 'color', v_color, 'img', v_img, 'price', price, 'qty', qty, 'fromStock', frm, 'backorder', qty - frm);
    update docs set data = jsonb_set(data, '{stock}', to_jsonb(st - frm)) where collection = 'productos' and id = it ->> 'id';
    sub := sub + price * qty;
  end loop;

  -- combos válidos: tienen al menos un escritorio y una silla
  for g in select x ->> 'combo' as k, sum((x ->> 'price')::numeric * (x ->> 'qty')::int) as tot,
                  bool_or(x ->> 'cat' = cat_a) as has_a, bool_or(x ->> 'cat' = cat_b) as has_b
           from jsonb_array_elements(items) x where coalesce(x ->> 'combo', '') <> '' group by 1 loop
    if g.has_a and g.has_b and pct > 0 then good := good || g.k; disc := disc + round(g.tot * pct / 100, 2); end if;
  end loop;
  for l in select * from jsonb_array_elements(items) loop
    out_items := out_items || ((l - 'cat') || jsonb_build_object('combo', case when l ->> 'combo' = any (good) then l ->> 'combo' else '' end));
  end loop;

  ship := case when v_ship = 'domicilio' then greatest(0, coalesce((cfg ->> 'shipFee')::numeric, 0)) else 0 end;
  v_num := 'ASP-' || nextval('pedido_num');
  v_id := 'o' || replace(gen_random_uuid()::text, '-', '');
  v_at := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_order := jsonb_build_object(
    'num', v_num, 'at', v_at, 'date', to_char(now() at time zone 'America/Guatemala', 'YYYY-MM-DD'),
    'items', out_items, 'sub', round(sub, 2), 'disc', disc, 'discPct', case when disc > 0 then pct else 0 end, 'ship', ship,
    'total', round(sub - disc + ship, 2),
    'customer', jsonb_build_object('name', left(v_name, 80), 'phone', left(v_phone, 30), 'email', left(btrim(coalesce(c ->> 'email', '')), 120),
      'nit', left(coalesce(nullif(btrim(c ->> 'nit'), ''), 'CF'), 20), 'billName', left(btrim(coalesce(c ->> 'billName', '')), 120),
      'address', left(btrim(coalesce(c ->> 'address', '')), 200), 'zone', left(btrim(coalesce(c ->> 'zone', '')), 80), 'dept', left(btrim(coalesce(c ->> 'dept', '')), 60)),
    'shipMethod', v_ship, 'pay', v_pay, 'notes', left(btrim(coalesce(p ->> 'notes', '')), 600),
    'status', 'nuevo', 'history', jsonb_build_array(jsonb_build_object('at', v_at, 's', 'nuevo', 'by', 'Tienda en línea')));
  insert into docs (collection, id, data) values ('pedidos', v_id, v_order);
  return v_order || jsonb_build_object('id', v_id);
end $$;
revoke all on function public.place_order(jsonb) from public;
grant execute on function public.place_order(jsonb) to anon, authenticated;

-- 5. Fotos de productos --------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists "fotos: subir (equipo)" on storage.objects;
drop policy if exists "fotos: cambiar (equipo)" on storage.objects;
drop policy if exists "fotos: borrar (equipo)" on storage.objects;
create policy "fotos: subir (equipo)" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.is_staff());
create policy "fotos: cambiar (equipo)" on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.is_staff());
create policy "fotos: borrar (equipo)" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.is_staff());

-- 6. Avisos en vivo para el panel (pedidos nuevos sin recargar) ------------
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;

-- 7. Catálogo inicial (solo la primera vez; si ya existe, no lo cambia) -----
insert into public.docs (collection, id, data) values
  ('categorias', 'escritorios', '{"name": "Escritorios ejecutivos", "blurb": "Superficies amplias, iluminación integrada y acabados de alta gama.", "img": "img/ydl366d18-ue.jpg", "order": 10}'::jsonb),
  ('categorias', 'sillas', '{"name": "Sillas ejecutivas", "blurb": "Confort, soporte y presencia para cada jornada.", "img": "img/yfa398-9c.jpg", "order": 20}'::jsonb),
  ('productos', 'ydr375d20e', '{"name": "Escritorio Ejecutivo LED 2.00 m", "slug": "escritorio-ejecutivo-led-2-00-m", "cat": "escritorios", "sku": "YDR375D20E", "price": 12000, "sale": 0, "stock": 1, "backorder": true, "featured": true, "active": true, "dims": "2000 × 1600 × 750 mm", "short": "Estación de gerencia con cargador inalámbrico, iluminación LED perimetral y frente tapizado.", "desc": "", "colors": ["Nogal y champagne"], "material": "Melamina de alta densidad, cuero sintético, LED", "imgs": ["img/ydr375d20e.jpg", "img/h508.jpg"], "order": 10, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'ydl366d18-ue', '{"name": "Escritorio Ejecutivo LED 1.80 m", "slug": "escritorio-ejecutivo-led-1-80-m", "cat": "escritorios", "sku": "YDL366D18 UE", "price": 11500, "sale": 0, "stock": 0, "backorder": true, "featured": true, "active": true, "dims": "1800 × 1400 × 750 mm", "short": "Línea ejecutiva con cargador, luz LED integrada y retorno lateral.", "desc": "", "colors": ["Nogal"], "material": "Melamina de alta densidad, LED", "imgs": ["img/ydl366d18-ue.jpg", "img/ydl366d16-ue.jpg"], "order": 20, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'ydl366d16-ue', '{"name": "Escritorio Ejecutivo LED 1.60 m", "slug": "escritorio-ejecutivo-led-1-60-m", "cat": "escritorios", "sku": "YDL366D16 UE", "price": 10000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1600 × 1400 × 750 mm", "short": "La misma línea con iluminación y cargador, en formato más compacto.", "desc": "", "colors": ["Nogal"], "material": "Melamina de alta densidad, LED", "imgs": ["img/ydl366d16-ue.jpg"], "order": 30, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'h508', '{"name": "Estación Ejecutiva Prestige 2.00 m", "slug": "estacion-ejecutiva-prestige-2-00-m", "cat": "escritorios", "sku": "H508", "price": 10000, "sale": 9200, "stock": 0, "backorder": true, "featured": true, "active": true, "dims": "2.00 m", "short": "Estación ejecutiva de gran formato con frente texturizado y luz cálida.", "desc": "", "colors": ["Gris topo"], "material": "Melamina, aluminio, LED", "imgs": ["img/h508.jpg"], "order": 40, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'z8127', '{"name": "Escritorio Ejecutivo Z8127 2.00 m", "slug": "escritorio-ejecutivo-z8127-2-00-m", "cat": "escritorios", "sku": "Z8127", "price": 7500, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "2.00 m", "short": "Diseño sobrio de líneas rectas para gerencias y salas de dirección.", "desc": "", "colors": [], "material": "", "imgs": ["img/z8127.jpg"], "order": 50, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'h805', '{"name": "Escritorio Ejecutivo H805 1.80 m", "slug": "escritorio-ejecutivo-h805-1-80-m", "cat": "escritorios", "sku": "H805", "price": 7000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.80 m", "short": "Escritorio con retorno y gavetero integrado.", "desc": "", "colors": [], "material": "", "imgs": ["img/h805.jpg"], "order": 60, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'h809', '{"name": "Escritorio Ejecutivo H809 1.80 m", "slug": "escritorio-ejecutivo-h809-1-80-m", "cat": "escritorios", "sku": "H809", "price": 7000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.80 m", "short": "Superficie amplia con detalles en madera y metal.", "desc": "", "colors": [], "material": "", "imgs": ["img/h809.jpg"], "order": 70, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'yd368d16e', '{"name": "Escritorio Ejecutivo 1.60 m", "slug": "escritorio-ejecutivo-1-60-m", "cat": "escritorios", "sku": "YD368D16E", "price": 6300, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1600 × 1400 × 750 mm", "short": "Versión sin cargador de la línea ejecutiva, con retorno lateral.", "desc": "", "colors": [], "material": "", "imgs": ["img/yd368d16e.jpg"], "order": 80, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'z1620', '{"name": "Escritorio Ejecutivo Z1620 1.80 m", "slug": "escritorio-ejecutivo-z1620-1-80-m", "cat": "escritorios", "sku": "Z1620", "price": 6000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.80 m", "short": "Escritorio ejecutivo con frente decorativo.", "desc": "", "colors": [], "material": "", "imgs": ["img/z1620.jpg"], "order": 90, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', '08-y6218', '{"name": "Escritorio con Iluminación 1.80 m", "slug": "escritorio-con-iluminacion-1-80-m", "cat": "escritorios", "sku": "08-Y6218", "price": 5000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.80 m", "short": "Diseño contemporáneo con luz integrada.", "desc": "", "colors": [], "material": "", "imgs": ["img/08-y6218.jpg"], "order": 100, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'd6975', '{"name": "Escritorio Ejecutivo D6975 1.60 m", "slug": "escritorio-ejecutivo-d6975-1-60-m", "cat": "escritorios", "sku": "D6975", "price": 5000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.60 m", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/d6975.jpg"], "order": 110, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'jc-01', '{"name": "Escritorio Ejecutivo JC-01 1.60 m", "slug": "escritorio-ejecutivo-jc-01-1-60-m", "cat": "escritorios", "sku": "JC-01", "price": 5000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.60 m", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/jc-01.jpg"], "order": 120, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', '6972', '{"name": "Escritorio Ejecutivo 6972 1.40 m", "slug": "escritorio-ejecutivo-6972-1-40-m", "cat": "escritorios", "sku": "6972", "price": 3500, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.40 m", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/6972.jpg"], "order": 130, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'yd342d14a', '{"name": "Escritorio Ejecutivo 1.40 m", "slug": "escritorio-ejecutivo-1-40-m", "cat": "escritorios", "sku": "YD342D14A", "price": 3500, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1400 × 1200 × 750 mm", "short": "Formato compacto con retorno lateral.", "desc": "", "colors": [], "material": "", "imgs": ["img/yd342d14a.jpg"], "order": 140, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', '0516', '{"name": "Escritorio Ejecutivo 0516 1.60 m", "slug": "escritorio-ejecutivo-0516-1-60-m", "cat": "escritorios", "sku": "0516", "price": 3000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.60 m", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/0516.jpg"], "order": 150, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'd05', '{"name": "Escritorio Ejecutivo D05 1.20 m", "slug": "escritorio-ejecutivo-d05-1-20-m", "cat": "escritorios", "sku": "D05", "price": 3000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "1.20 m", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/d05.jpg"], "order": 160, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'yfa398-9c', '{"name": "Silla Ejecutiva Premium YFA398", "slug": "silla-ejecutiva-premium-yfa398", "cat": "sillas", "sku": "YFA398", "price": 5200, "sale": 0, "stock": 2, "backorder": true, "featured": true, "active": true, "dims": "", "short": "Silla ejecutiva de respaldo alto en cuero sintético, con reposapiés y mecanismo reclinable.", "desc": "", "colors": ["Crema", "Café", "Negro"], "material": "Cuero sintético, base cromada", "imgs": ["img/yfa398-9c.jpg", "img/yfa398-9b.jpg", "img/yfa398-9n.jpg"], "order": 170, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'f072', '{"name": "Silla Ejecutiva F072", "slug": "silla-ejecutiva-f072", "cat": "sillas", "sku": "F072", "price": 3000, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/f072.jpg"], "order": 180, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'f086', '{"name": "Silla Ejecutiva F086", "slug": "silla-ejecutiva-f086", "cat": "sillas", "sku": "F086", "price": 2700, "sale": 0, "stock": 1, "backorder": true, "featured": true, "active": true, "dims": "", "short": "Respaldo alto acolchado y base cromada de cinco puntas.", "desc": "", "colors": ["Crema"], "material": "Cuero sintético, base cromada", "imgs": ["img/f086.jpg"], "order": 190, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', '084b', '{"name": "Silla Ejecutiva 084B", "slug": "silla-ejecutiva-084b", "cat": "sillas", "sku": "084B", "price": 1900, "sale": 0, "stock": 2, "backorder": false, "featured": false, "active": true, "dims": "", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/084b.jpg"], "order": 200, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', '807a', '{"name": "Silla Ejecutiva 807A", "slug": "silla-ejecutiva-807a", "cat": "sillas", "sku": "807A", "price": 1200, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/807a.jpg"], "order": 210, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'c35', '{"name": "Silla Ejecutiva C35", "slug": "silla-ejecutiva-c35", "cat": "sillas", "sku": "C35", "price": 1100, "sale": 0, "stock": 1, "backorder": false, "featured": false, "active": true, "dims": "", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/c35.jpg"], "order": 220, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', 'c51', '{"name": "Silla de Visita C51", "slug": "silla-de-visita-c51", "cat": "sillas", "sku": "C51", "price": 1100, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/c51.jpg"], "order": 230, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('productos', '606a', '{"name": "Silla Ejecutiva 606A", "slug": "silla-ejecutiva-606a", "cat": "sillas", "sku": "606A", "price": 900, "sale": 0, "stock": 0, "backorder": true, "featured": false, "active": true, "dims": "", "short": "", "desc": "", "colors": [], "material": "", "imgs": ["img/606a.jpg"], "order": 240, "created": "2026-11-30T12:00:00Z"}'::jsonb),
  ('config', 'sitio', '{"announce": "Entrega y armado incluidos en la Ciudad de Guatemala", "whatsapp": "", "email": "", "phone": "", "address": "Calzada Aguilar Batres 42-06, zona 11, Local B, Ciudad de Guatemala", "hours": "Lunes a viernes · 8:00 a 17:00", "bank": "", "shipFee": 0}'::jsonb)
on conflict (collection, id) do nothing;

-- Listo. Ahora sigue con el PASO 3 (función "usuarios-tienda").
