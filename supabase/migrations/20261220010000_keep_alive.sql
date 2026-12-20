-- Usada pelo GitHub Actions e pela Vercel para manter o projeto ativo no plano gratuito.
create table if not exists public.keep_alive_log (
  id bigint generated always as identity primary key,
  origem text not null default 'ping',
  criado_em timestamptz not null default now()
);

-- RLS ligada e sem políticas: ninguém lê nem grava direto pela API.
alter table public.keep_alive_log enable row level security;
revoke all on public.keep_alive_log from anon, authenticated;

-- security definer é proposital: só assim anon grava, e só por aqui.
-- No máximo uma linha por minuto, guardadas por 30 dias.
create or replace function public.keep_alive(origem text default 'ping')
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.keep_alive_log
    where criado_em > now() - interval '1 minute'
  ) then
    insert into public.keep_alive_log (origem) values (left(coalesce(keep_alive.origem, 'ping'), 40));
    delete from public.keep_alive_log where criado_em < now() - interval '30 days';
  end if;
  return now();
end
$$;

revoke all on function public.keep_alive(text) from public, anon, authenticated;
grant execute on function public.keep_alive(text) to anon;
