-- =====================================================================
-- Novas funções: telefone opcional, preferências de lembrete,
-- lista de espera, galeria de cortes e controle dos lembretes enviados.
-- =====================================================================

-- Perfil: telefone (opcional) e se o cliente quer lembretes.
alter table public.profiles
  add column if not exists phone text check (phone is null or phone ~ '^\+?[0-9]{10,15}$'),
  add column if not exists reminders boolean not null default true;
grant update (phone, reminders) on public.profiles to authenticated;

-- Login com Google manda o nome em full_name; e-mail/senha manda em name.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(
      nullif(left(btrim(new.raw_user_meta_data ->> 'name'), 80), ''),
      nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 80), ''),
      'Cliente'),
    new.email
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Controle de lembretes (só a função do servidor escreve; clientes não têm UPDATE).
alter table public.bookings
  add column if not exists reminded_24h boolean not null default false,
  add column if not exists reminded_2h  boolean not null default false;

-- ---------------------------------------------------------------------
-- Lista de espera: "me avise se vagar um horário nesse dia"
-- ---------------------------------------------------------------------
create table public.waitlist (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day         date not null,
  service_id  uuid not null references public.services (id) on delete cascade,
  notified_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (client_id, day)
);
alter table public.waitlist enable row level security;

create policy "waitlist: ver a própria ou barbeiro" on public.waitlist
  for select to authenticated
  using (client_id = (select auth.uid()) or (select public.is_barber()));
create policy "waitlist: entrar" on public.waitlist
  for insert to authenticated
  with check (
    client_id = (select auth.uid())
    and day >= (now() at time zone 'America/Sao_Paulo')::date
    and day <= (now() at time zone 'America/Sao_Paulo')::date + 45
  );

-- No máximo 5 pedidos de espera por cliente.
create or replace function public.waitlist_limit()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.waitlist where client_id = new.client_id) >= 5 then
    raise exception 'Você já está em 5 listas de espera.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.waitlist_limit() from public, anon, authenticated;
create trigger waitlist_limit before insert on public.waitlist
  for each row execute function public.waitlist_limit();
create policy "waitlist: sair" on public.waitlist
  for delete to authenticated using (client_id = (select auth.uid()));

revoke all on public.waitlist from anon, authenticated;
grant select, delete on public.waitlist to authenticated;
grant insert (day, service_id) on public.waitlist to authenticated;

-- ---------------------------------------------------------------------
-- Galeria de cortes
-- ---------------------------------------------------------------------
create table public.gallery (
  id          uuid primary key default gen_random_uuid(),
  path        text not null check (path ~ '^[A-Za-z0-9/_.-]{1,200}$'),
  caption     text check (caption is null or char_length(caption) <= 80),
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);
alter table public.gallery enable row level security;

create policy "gallery: ver" on public.gallery for select to anon, authenticated using (true);
create policy "gallery: barbeiro insere" on public.gallery for insert to authenticated with check ((select public.is_barber()));
create policy "gallery: barbeiro edita" on public.gallery for update to authenticated
  using ((select public.is_barber())) with check ((select public.is_barber()));
create policy "gallery: barbeiro remove" on public.gallery for delete to authenticated using ((select public.is_barber()));

revoke all on public.gallery from anon, authenticated;
grant select on public.gallery to anon, authenticated;
grant insert, update, delete on public.gallery to authenticated;

-- Armazenamento das fotos (bucket público para leitura; só o barbeiro envia).
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('gallery', 'gallery', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;

    execute $p$create policy "gallery: barbeiro envia" on storage.objects
      for insert to authenticated with check (bucket_id = 'gallery' and (select public.is_barber()))$p$;
    execute $p$create policy "gallery: barbeiro apaga" on storage.objects
      for delete to authenticated using (bucket_id = 'gallery' and (select public.is_barber()))$p$;
  end if;
end $$;
