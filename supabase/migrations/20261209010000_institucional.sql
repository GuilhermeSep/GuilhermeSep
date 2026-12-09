-- Parte institucional: texto "sobre" da barbearia, editável pelo barbeiro.
alter table public.shop_settings
  add column if not exists about text check (about is null or char_length(about) <= 600);

grant update (about) on public.shop_settings to authenticated;
