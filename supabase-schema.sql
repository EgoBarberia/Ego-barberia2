-- EGO BARBERÍA · Esquema inicial para Supabase
-- Ejecuta todo este archivo en Supabase > SQL Editor > New query > Run.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null, username text not null unique,
 role text not null default 'barber' check (role in ('admin','barber')),
 commission_rate numeric(4,3) not null default 0.500 check (commission_rate between 0 and 1),
 created_at timestamptz not null default now()
);
create table if not exists public.sales (
 id uuid primary key default gen_random_uuid(), barber_id uuid not null references public.profiles(id),
 service_type text not null check (service_type in ('cut','beard')),
 amount integer not null default 0 check (amount >= 0), barber_share integer not null default 0 check (barber_share >= 0),
 shop_share integer not null default 0 check (shop_share >= 0),
 payment_method text not null check (payment_method in ('cash','nequi')), created_at timestamptz not null default now()
);
create table if not exists public.payments (
 id uuid primary key default gen_random_uuid(), barber_id uuid not null references public.profiles(id),
 amount integer not null check (amount > 0), method text not null check (method in ('cash','nequi')),
 note text, created_at timestamptz not null default now()
);
create table if not exists public.expenses (
 id uuid primary key default gen_random_uuid(), title text not null, category text not null,
 amount integer not null check (amount > 0), payment_method text not null check (payment_method in ('cash','nequi')),
 created_by uuid not null references public.profiles(id), created_at timestamptz not null default now()
);
-- El servidor recalcula precios y porcentajes; no confía en el navegador.
create or replace function public.set_ego_sale_amounts() returns trigger language plpgsql security definer set search_path=public as $$
declare v_role text;
begin
 select role into v_role from public.profiles where id=new.barber_id;
 if v_role is null then raise exception 'Perfil de barbero no encontrado'; end if;
 if v_role='admin' then
  if new.service_type='beard' then new.amount:=50000; new.barber_share:=50000; new.shop_share:=0;
  else new.amount:=35000; new.barber_share:=35000; new.shop_share:=0; end if;
 else
  if new.service_type='beard' then new.amount:=40000; new.barber_share:=20000; new.shop_share:=20000;
  else new.amount:=30000; new.barber_share:=15000; new.shop_share:=15000; end if;
 end if;
 return new;
end; $$;
drop trigger if exists trg_set_ego_sale_amounts on public.sales;
create trigger trg_set_ego_sale_amounts before insert on public.sales for each row execute function public.set_ego_sale_amounts();
create or replace function public.ego_is_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin'); $$;
alter table public.profiles enable row level security;
alter table public.sales enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
drop policy if exists "profiles read self or admin" on public.profiles;
create policy "profiles read self or admin" on public.profiles for select to authenticated using(id=auth.uid() or public.ego_is_admin());
drop policy if exists "profiles admin manage" on public.profiles;
create policy "profiles admin manage" on public.profiles for all to authenticated using(public.ego_is_admin()) with check(public.ego_is_admin());
drop policy if exists "sales read self or admin" on public.sales;
create policy "sales read self or admin" on public.sales for select to authenticated using(barber_id=auth.uid() or public.ego_is_admin());
drop policy if exists "sales insert own" on public.sales;
create policy "sales insert own" on public.sales for insert to authenticated with check(barber_id=auth.uid());
drop policy if exists "payments read self or admin" on public.payments;
create policy "payments read self or admin" on public.payments for select to authenticated using(barber_id=auth.uid() or public.ego_is_admin());
drop policy if exists "payments insert own" on public.payments;
create policy "payments insert own" on public.payments for insert to authenticated with check(barber_id=auth.uid());
drop policy if exists "expenses admin only" on public.expenses;
create policy "expenses admin only" on public.expenses for all to authenticated using(public.ego_is_admin()) with check(public.ego_is_admin());
grant usage on schema public to authenticated;
grant select,insert on public.sales to authenticated;
grant select,insert on public.payments to authenticated;
grant select,insert,update,delete on public.expenses to authenticated;
grant select,insert,update,delete on public.profiles to authenticated;
-- Crea primero las cuatro cuentas en Authentication > Users con estos correos y contraseñas.
insert into public.profiles(id,full_name,username,role,commission_rate) select id,'Frank','EGO01','admin',1.000 from auth.users where email='ego01@ego-barberia.app' on conflict(id) do update set full_name=excluded.full_name,username=excluded.username,role=excluded.role,commission_rate=excluded.commission_rate;
insert into public.profiles(id,full_name,username,role,commission_rate) select id,'Miguel','01','barber',0.500 from auth.users where email='01@ego-barberia.app' on conflict(id) do update set full_name=excluded.full_name,username=excluded.username,role=excluded.role,commission_rate=excluded.commission_rate;
insert into public.profiles(id,full_name,username,role,commission_rate) select id,'Carlos','02','barber',0.500 from auth.users where email='02@ego-barberia.app' on conflict(id) do update set full_name=excluded.full_name,username=excluded.username,role=excluded.role,commission_rate=excluded.commission_rate;
insert into public.profiles(id,full_name,username,role,commission_rate) select id,'Diego','03','barber',0.500 from auth.users where email='03@ego-barberia.app' on conflict(id) do update set full_name=excluded.full_name,username=excluded.username,role=excluded.role,commission_rate=excluded.commission_rate;
