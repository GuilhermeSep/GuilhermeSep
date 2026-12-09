-- Expediente real: terça a sábado, 10:00 às 18:00.
alter table public.weekly_hours alter column open_time set default '10:00';
update public.weekly_hours set open_time = '10:00' where weekday between 2 and 6;
