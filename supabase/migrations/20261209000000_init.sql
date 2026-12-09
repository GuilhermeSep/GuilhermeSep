-- =====================================================================
-- Felipex · Agenda — esquema do banco (Supabase / Postgres)
--
-- Princípios de segurança:
--   * RLS ligado em TODAS as tabelas; nada é público por padrão.
--   * Clientes nunca escrevem direto em `bookings`: só via funções
--     (RPC) que validam horário, conflito e limite por cliente.
--   * Papel de barbeiro fica em `profiles.role` e só pode ser alterado
--     pelo dono do projeto no SQL Editor (coluna sem permissão de UPDATE).
--   * Funções SECURITY DEFINER usam search_path vazio (evita sequestro
--     de schema) e têm EXECUTE concedido só a quem precisa.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 80),
  email       text,
  role        text not null default 'client' check (role in ('client', 'barber')),
  created_at  timestamptz not null default now()
);

create table public.services (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 2 and 60),
  description   text check (description is null or char_length(description) <= 160),
  duration_min  int  not null check (duration_min between 15 and 240 and duration_min % 15 = 0),
  price_cents   int  not null check (price_cents between 0 and 1000000),
  active        boolean not null default true,
  sort          int not null default 0,
  created_at    timestamptz not null default now()
);

-- Expediente semanal padrão. weekday segue extract(dow): 0 = domingo.
create table public.weekly_hours (
  weekday     smallint primary key check (weekday between 0 and 6),
  is_open     boolean not null,
  open_time   time not null default '09:00',
  close_time  time not null default '18:00',
  check (close_time > open_time)
);

-- Exceções por data: fechar o dia, fechar mais cedo, abrir mais tarde...
create table public.day_overrides (
  day         date primary key,
  is_closed   boolean not null default false,
  open_time   time,
  close_time  time,
  note        text check (note is null or char_length(note) <= 120),
  created_at  timestamptz not null default now(),
  check (is_closed or (open_time is not null and close_time is not null and close_time > open_time))
);

create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.profiles (id) on delete cascade,
  service_id    uuid references public.services (id) on delete set null,
  service_name  text not null,
  price_cents   int  not null,
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  status        text not null default 'pending'
                check (status in ('pending', 'confirmed', 'declined', 'cancelled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Garantia no próprio banco: dois horários ativos nunca se sobrepõem,
  -- mesmo com duas pessoas clicando ao mesmo tempo.
  constraint bookings_no_overlap exclude using gist (
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);

-- Dados de contato da barbearia (uma única linha), editáveis pelo barbeiro.
create table public.shop_settings (
  id          boolean primary key default true check (id),
  name        text not null default 'Felipex' check (char_length(name) between 2 and 60),
  whatsapp    text check (whatsapp is null or whatsapp ~ '^\+?[0-9]{10,15}$'),
  instagram   text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  address     text check (address is null or char_length(address) <= 160)
);

create index bookings_client_idx on public.bookings (client_id, starts_at desc);
create index bookings_starts_idx on public.bookings (starts_at);

-- ---------------------------------------------------------------------
-- Dados iniciais
-- ---------------------------------------------------------------------

insert into public.weekly_hours (weekday, is_open, open_time, close_time) values
  (0, false, '09:00', '18:00'),
  (1, false, '09:00', '18:00'),
  (2, true,  '09:00', '18:00'),
  (3, true,  '09:00', '18:00'),
  (4, true,  '09:00', '18:00'),
  (5, true,  '09:00', '18:00'),
  (6, true,  '09:00', '18:00');

insert into public.shop_settings (name, whatsapp, instagram)
values ('Felipex', '+5511949188441', 'felipexxcorts_');

-- Valores de exemplo: o barbeiro ajusta tudo pelo painel.
insert into public.services (name, description, duration_min, price_cents, sort) values
  ('Corte',          'Tesoura ou máquina, finalizado com pomada.', 45, 4000, 1),
  ('Barba',          'Toalha quente, navalha e balm.',             30, 3000, 2),
  ('Corte + Barba',  'O combo completo.',                          75, 6500, 3),
  ('Pezinho',        'Acabamento do contorno.',                    15, 1500, 4),
  ('Sobrancelha',    'Limpeza na navalha.',                        15, 1500, 5);

-- ---------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------

create or replace function public.is_barber()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'barber'
  );
$$;

-- Cria o perfil automaticamente no cadastro. O papel é sempre 'client':
-- nada que venha do navegador consegue virar barbeiro.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'name'), 80), ''), 'Cliente'),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Horário de funcionamento efetivo de um dia (exceção > padrão semanal).
-- Retorna zero linhas se a barbearia estiver fechada.
create or replace function public.day_hours(p_day date)
returns table (open_time time, close_time time)
language sql stable security definer set search_path = ''
as $$
  with o as (select * from public.day_overrides where day = p_day)
  select coalesce(o.open_time, w.open_time), coalesce(o.close_time, w.close_time)
  from public.weekly_hours w
  left join o on true
  where w.weekday = extract(dow from p_day)
    and case when o.day is not null then not o.is_closed else w.is_open end;
$$;

-- Horários livres para um serviço num dia (fuso de São Paulo).
-- SECURITY DEFINER porque precisa enxergar reservas de outros clientes,
-- mas devolve apenas os horários, nunca quem reservou.
create or replace function public.get_available_slots(p_day date, p_service_id uuid)
returns table (slot timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  tz constant text := 'America/Sao_Paulo';
  v_dur   int;
  v_open  time;
  v_close time;
  v_today date := (now() at time zone tz)::date;
begin
  if p_day < v_today or p_day > v_today + 45 then
    return;
  end if;

  select s.duration_min into v_dur
  from public.services s where s.id = p_service_id and s.active;
  if v_dur is null then return; end if;

  select h.open_time, h.close_time into v_open, v_close from public.day_hours(p_day) h;
  if v_open is null then return; end if;

  return query
  select g.s
  from generate_series(
         (p_day + v_open) at time zone tz,
         (p_day + v_close) at time zone tz - make_interval(mins => v_dur),
         interval '30 minutes'
       ) as g(s)
  where g.s > now() + interval '20 minutes'
    and not exists (
      select 1 from public.bookings b
      where b.status in ('pending', 'confirmed')
        and tstzrange(b.starts_at, b.ends_at, '[)')
            && tstzrange(g.s, g.s + make_interval(mins => v_dur), '[)')
    )
  order by g.s;
end;
$$;

-- Cliente solicita um horário. Todas as regras são checadas aqui.
create or replace function public.request_booking(p_service_id uuid, p_starts_at timestamptz)
returns public.bookings
language plpgsql volatile security definer set search_path = ''
as $$
declare
  tz constant text := 'America/Sao_Paulo';
  v_uid uuid := (select auth.uid());
  v_service public.services;
  v_row public.bookings;
begin
  if v_uid is null then
    raise exception 'Entre na sua conta para reservar.' using errcode = '42501';
  end if;

  select * into v_service from public.services where id = p_service_id and active;
  if v_service.id is null then
    raise exception 'Esse serviço não está mais disponível.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.bookings
      where client_id = v_uid and status in ('pending', 'confirmed') and starts_at > now()) >= 3 then
    raise exception 'Você já tem 3 horários marcados. Cancele um para marcar outro.' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.get_available_slots((p_starts_at at time zone tz)::date, p_service_id) g
    where g.slot = p_starts_at
  ) then
    raise exception 'Esse horário acabou de ser ocupado. Escolha outro.' using errcode = 'P0001';
  end if;

  insert into public.bookings (client_id, service_id, service_name, price_cents, starts_at, ends_at)
  values (v_uid, v_service.id, v_service.name, v_service.price_cents,
          p_starts_at, p_starts_at + make_interval(mins => v_service.duration_min))
  returning * into v_row;

  return v_row;
exception
  when exclusion_violation then
    raise exception 'Esse horário acabou de ser ocupado. Escolha outro.' using errcode = 'P0001';
end;
$$;

-- Cliente cancela um horário próprio que ainda não aconteceu.
create or replace function public.cancel_my_booking(p_id uuid)
returns public.bookings
language plpgsql volatile security definer set search_path = ''
as $$
declare v_row public.bookings;
begin
  update public.bookings
     set status = 'cancelled', updated_at = now()
   where id = p_id
     and client_id = (select auth.uid())
     and status in ('pending', 'confirmed')
     and starts_at > now()
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Não foi possível cancelar esse horário.' using errcode = 'P0001';
  end if;
  return v_row;
end;
$$;

-- Barbeiro confirma, recusa ou cancela.
create or replace function public.set_booking_status(p_id uuid, p_status text)
returns public.bookings
language plpgsql volatile security definer set search_path = ''
as $$
declare v_row public.bookings;
begin
  if not public.is_barber() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if p_status not in ('confirmed', 'declined', 'cancelled') then
    raise exception 'Status inválido.' using errcode = '22023';
  end if;

  update public.bookings
     set status = p_status, updated_at = now()
   where id = p_id
     and status in ('pending', 'confirmed')
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Esse horário já foi atualizado.' using errcode = 'P0001';
  end if;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table public.profiles      enable row level security;
alter table public.services      enable row level security;
alter table public.weekly_hours  enable row level security;
alter table public.day_overrides enable row level security;
alter table public.bookings      enable row level security;
alter table public.shop_settings enable row level security;

create policy "shop_settings: ver" on public.shop_settings
  for select to anon, authenticated using (true);
create policy "shop_settings: barbeiro edita" on public.shop_settings
  for update to authenticated
  using ((select public.is_barber())) with check ((select public.is_barber()));

-- profiles
create policy "profiles: ler o próprio ou barbeiro" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_barber()));
create policy "profiles: editar o próprio" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- services: todos veem os ativos; barbeiro vê e edita tudo
create policy "services: ver ativos" on public.services
  for select to anon, authenticated
  using (active or (select public.is_barber()));
create policy "services: barbeiro insere" on public.services
  for insert to authenticated with check ((select public.is_barber()));
create policy "services: barbeiro edita" on public.services
  for update to authenticated
  using ((select public.is_barber())) with check ((select public.is_barber()));
create policy "services: barbeiro remove" on public.services
  for delete to authenticated using ((select public.is_barber()));

-- weekly_hours
create policy "weekly_hours: ver" on public.weekly_hours
  for select to anon, authenticated using (true);
create policy "weekly_hours: barbeiro edita" on public.weekly_hours
  for update to authenticated
  using ((select public.is_barber())) with check ((select public.is_barber()));

-- day_overrides
create policy "day_overrides: ver" on public.day_overrides
  for select to anon, authenticated using (true);
create policy "day_overrides: barbeiro insere" on public.day_overrides
  for insert to authenticated with check ((select public.is_barber()));
create policy "day_overrides: barbeiro edita" on public.day_overrides
  for update to authenticated
  using ((select public.is_barber())) with check ((select public.is_barber()));
create policy "day_overrides: barbeiro remove" on public.day_overrides
  for delete to authenticated using ((select public.is_barber()));

-- bookings: só leitura direta; escrita apenas pelas funções acima
create policy "bookings: ver os próprios ou barbeiro" on public.bookings
  for select to authenticated
  using (client_id = (select auth.uid()) or (select public.is_barber()));

-- ---------------------------------------------------------------------
-- Permissões (o Supabase concede tudo por padrão; aqui fechamos)
-- ---------------------------------------------------------------------

revoke all on public.profiles, public.services, public.weekly_hours,
              public.day_overrides, public.bookings, public.shop_settings from anon, authenticated;
grant select on public.shop_settings to anon, authenticated;
grant update (name, whatsapp, instagram, address) on public.shop_settings to authenticated;

grant select on public.services, public.weekly_hours, public.day_overrides to anon, authenticated;
grant insert, update, delete on public.services, public.day_overrides to authenticated;
grant update (is_open, open_time, close_time) on public.weekly_hours to authenticated;
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;   -- role e email nunca
grant select on public.bookings to authenticated;

-- day_hours fica privada: só as outras funções a usam por dentro.
-- As demais são RPCs intencionais; cada uma confere quem está chamando.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_barber()                          to anon, authenticated;
grant execute on function public.get_available_slots(date, uuid)      to anon, authenticated;
grant execute on function public.request_booking(uuid, timestamptz)   to authenticated;
grant execute on function public.cancel_my_booking(uuid)              to authenticated;
grant execute on function public.set_booking_status(uuid, text)       to authenticated;

-- Tempo real: o barbeiro vê pedidos novos na hora e o cliente vê a confirmação.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.bookings;
  end if;
end $$;
