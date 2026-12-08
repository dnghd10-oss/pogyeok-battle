-- =====================================================================
-- 포격 대작전 : 방 목록 기능 추가 (2026-11-13 업데이트)
-- 이미 schema.sql을 실행한 경우, 이 파일만 SQL Editor에서 한 번 더 Run 하세요.
-- (schema.sql에도 같은 내용이 들어 있어서, 처음 설치라면 schema.sql만 실행하면 돼요)
-- =====================================================================

create table if not exists public.pg_rooms (
  id          text primary key,
  host        uuid not null references public.pg_profiles(id) on delete cascade,
  host_name   text not null,
  title       text not null,
  size        int  not null check (size between 1 and 4),
  map         text not null,
  count       int  not null default 1,
  started     boolean not null default false,
  updated_at  timestamptz not null default now()
);

alter table public.pg_rooms enable row level security;
drop policy if exists "pg rooms readable" on public.pg_rooms;
create policy "pg rooms readable" on public.pg_rooms for select to authenticated using (true);
revoke insert, update, delete on public.pg_rooms from authenticated, anon;
grant select on public.pg_rooms to authenticated;

-- 최근 30초 안에 방장이 신호를 보낸 방만 보여 주는 목록
create or replace view public.pg_rooms_live with (security_invoker = true) as
  select id, host, host_name, title, size, map, count, started, updated_at
  from public.pg_rooms
  where updated_at > now() - interval '30 seconds'
  order by updated_at desc;
grant select on public.pg_rooms_live to authenticated;

-- 방장이 방 정보를 올리거나 갱신 (10초마다 호출)
create or replace function public.pg_room_upsert(
  p_id text, p_title text, p_size int, p_map text, p_count int, p_started boolean
) returns void
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  select name into v_name from pg_profiles where id = auth.uid();
  if v_name is null then raise exception 'no profile'; end if;
  insert into pg_rooms (id, host, host_name, title, size, map, count, started, updated_at)
  values (p_id, auth.uid(), v_name, left(p_title, 30), least(greatest(p_size, 1), 4), p_map,
          least(greatest(p_count, 0), 8), p_started, now())
  on conflict (id) do update set
    title = excluded.title, size = excluded.size, map = excluded.map,
    count = excluded.count, started = excluded.started, updated_at = now()
  where pg_rooms.host = auth.uid();
  delete from pg_rooms where updated_at < now() - interval '10 minutes';
end $$;

create or replace function public.pg_room_close(p_id text) returns void
language sql security definer set search_path = public as $$
  delete from pg_rooms where id = p_id and host = auth.uid();
$$;

grant execute on function public.pg_room_upsert(text, text, int, text, int, boolean) to authenticated;
grant execute on function public.pg_room_close(text) to authenticated;
