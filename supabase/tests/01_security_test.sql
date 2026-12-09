-- Testes de regras e segurança. Rode com: npm run db:test (ver README)
\set ON_ERROR_STOP on
set client_min_messages = warning;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@x.com',   '{"name":"Ana"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bruno@x.com', '{"name":"Bruno","role":"barber"}'),
  ('00000000-0000-0000-0000-0000000000ff', 'felipe@x.com','{"name":"Felipe"}');
update public.profiles set role = 'barber' where id = '00000000-0000-0000-0000-0000000000ff';

do $$ begin
  assert (select role from public.profiles where id = '00000000-0000-0000-0000-00000000000b') = 'client',
    'metadata não pode criar barbeiro';
end $$;

-- próxima terça útil (pelo menos 2 dias à frente)
create temp table t as
select d::date as day from generate_series(current_date + 2, current_date + 9, '1 day') d
where extract(dow from d) = 2 limit 1;
grant select on t to anon, authenticated;

-- ---- cliente Ana ----
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';

do $$
declare v_svc uuid; v_n int; v_slot timestamptz; ok boolean;
begin
  select id into v_svc from public.services where name = 'Corte';
  select count(*) into v_n from public.get_available_slots((select day from t), v_svc);
  -- 10:00..18:00, Corte 45min em passos de 30 => 10:00..17:00 = 15 slots
  assert v_n = 15, format('esperava 15 slots, veio %s', v_n);

  -- slots estão no fuso de SP
  select min(slot) into v_slot from public.get_available_slots((select day from t), v_svc);
  assert to_char(v_slot at time zone 'America/Sao_Paulo', 'HH24:MI') = '10:00', 'primeiro slot 10:00';

  perform public.request_booking(v_svc, v_slot);
  select count(*) into v_n from public.get_available_slots((select day from t), v_svc);
  assert v_n = 13, format('10:00 e 10:30 ocupados, esperava 13, veio %s', v_n);

  -- horário fora da grade
  begin
    perform public.request_booking(v_svc, v_slot + interval '10 minutes');
    ok := false;
  exception when others then ok := true; end;
  assert ok, 'horário fora da grade deveria falhar';

  -- insert direto proibido
  begin
    insert into public.bookings (client_id, service_name, price_cents, starts_at, ends_at)
    values (auth.uid(), 'x', 0, now() + interval '1 day', now() + interval '1 day 1 hour');
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'insert direto deveria ser negado';

  -- virar barbeiro proibido
  begin
    update public.profiles set role = 'barber' where id = auth.uid();
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'cliente não pode mudar o próprio papel';

  -- mudar preço proibido (RLS: 0 linhas)
  update public.services set price_cents = 1 where name = 'Corte';
  assert (select price_cents from public.services where name = 'Corte') = 4000, 'cliente não muda preço';

  -- confirmar o próprio horário proibido
  begin
    perform public.set_booking_status((select id from public.bookings limit 1), 'confirmed');
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'cliente não confirma';

  -- limite de 3 horários ativos
  perform public.request_booking(v_svc, v_slot + interval '2 hours');
  perform public.request_booking(v_svc, v_slot + interval '4 hours');
  begin
    perform public.request_booking(v_svc, v_slot + interval '6 hours');
    ok := false;
  exception when others then ok := true; end;
  assert ok, 'limite de 3 horários';
end $$;

-- ---- cliente Bruno não vê dados da Ana ----
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$
declare v_svc uuid; v_slot timestamptz; ok boolean;
begin
  assert (select count(*) from public.bookings) = 0, 'Bruno não vê reservas da Ana';
  assert (select count(*) from public.profiles) = 1, 'Bruno só vê o próprio perfil';
  begin
    perform public.cancel_my_booking((select id from public.bookings limit 1));
  exception when others then null; end;

  -- tenta pegar o horário das 10:00 (ocupado pela Ana)
  select id into v_svc from public.services where name = 'Barba';
  v_slot := ((select day from t) + time '10:00') at time zone 'America/Sao_Paulo';
  begin
    perform public.request_booking(v_svc, v_slot);
    ok := false;
  exception when others then ok := true; end;
  assert ok, 'horário ocupado não pode ser reservado de novo';
end $$;

-- ---- anônimo ----
reset role;
set role anon;
set request.jwt.claim.sub = '';
do $$
declare ok boolean;
begin
  assert (select count(*) from public.services) = 5, 'anônimo vê serviços ativos';
  begin
    perform count(*) from public.bookings; ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'anônimo não lê reservas';
  begin
    perform public.request_booking((select id from public.services limit 1), now()); ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'anônimo não reserva';
end $$;

-- ---- barbeiro ----
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
do $$
declare v_svc uuid; v_n int;
begin
  assert (select count(*) from public.bookings) = 3, 'barbeiro vê todas as reservas';
  perform public.set_booking_status((select id from public.bookings order by starts_at limit 1), 'confirmed');
  update public.services set price_cents = 4500 where name = 'Corte';
  assert (select price_cents from public.services where name = 'Corte') = 4500, 'barbeiro muda preço';

  -- fechar mais cedo: 12h
  insert into public.day_overrides (day, open_time, close_time, note)
  values ((select day from t), '09:00', '12:00', 'Imprevisto');
  select id into v_svc from public.services where name = 'Barba';
  select count(*) into v_n from public.get_available_slots((select day from t), v_svc);
  -- Barba 30min, 09:00..11:30 = 6 slots; Ana tem 10:00-10:45 => 10:00 e 10:30 saem
  assert v_n = 4, format('esperava 4 slots com fechamento cedo, veio %s', v_n);

  -- fechar o dia
  update public.day_overrides set is_closed = true where day = (select day from t);
  select count(*) into v_n from public.get_available_slots((select day from t), v_svc);
  assert v_n = 0, 'dia fechado sem slots';

  -- segunda é fechada por padrão
  select count(*) into v_n from public.get_available_slots(
    (select d::date from generate_series(current_date + 1, current_date + 8, '1 day') d where extract(dow from d) = 1 limit 1), v_svc);
  assert v_n = 0, 'segunda fechada';

  update public.shop_settings set whatsapp = '+5511900000000', about = 'Texto';
  assert (select about from public.shop_settings) = 'Texto', 'barbeiro edita o sobre';
end $$;

\echo 'TODOS OS TESTES PASSARAM'

-- cliente não edita dados da barbearia
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  update public.shop_settings set about = 'hack';
  assert (select about from public.shop_settings) = 'Texto', 'cliente não edita o sobre';
end $$;
\echo 'TESTES INSTITUCIONAIS PASSARAM'

-- ---- novas funções ----
do $$
declare ok boolean; v_svc uuid;
begin
  select id into v_svc from public.services where name = 'Corte';
  -- telefone e lembrete: o próprio cliente edita
  update public.profiles set phone = '+5511988887777', reminders = false where id = auth.uid();
  assert (select phone from public.profiles where id = auth.uid()) = '+5511988887777', 'cliente salva telefone';

  -- lista de espera
  insert into public.waitlist (day, service_id) values ((select day from t), v_svc);
  assert (select count(*) from public.waitlist) = 1, 'entrou na lista de espera';
  begin
    insert into public.waitlist (client_id, day, service_id) values ('00000000-0000-0000-0000-00000000000b', (select day from t) + 1, v_svc);
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'não coloca outra pessoa na lista';
  begin
    insert into public.waitlist (day, service_id) values (current_date - 3, v_svc);
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'não entra na lista de dia passado';

  -- galeria só barbeiro
  begin
    insert into public.gallery (path) values ('x.jpg'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'cliente não envia foto';

  -- lembretes: cliente não marca como enviado
  begin
    update public.bookings set reminded_24h = true; ok := false;
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'cliente não mexe nos lembretes';
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from public.waitlist) = 0, 'Bruno não vê a lista da Ana';
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
do $$ begin
  insert into public.gallery (path, caption) values ('cortes/1.jpg', 'Degradê');
  assert (select count(*) from public.gallery) = 1, 'barbeiro envia foto';
  assert (select count(*) from public.waitlist) = 1, 'barbeiro vê a lista de espera';
end $$;

reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000cc', 'g@x.com', '{"full_name":"Gabriel Google"}');
do $$ begin
  assert (select name from public.profiles where id = '00000000-0000-0000-0000-0000000000cc') = 'Gabriel Google', 'nome do Google';
end $$;
\echo 'TESTES DAS NOVAS FUNÇÕES PASSARAM'
