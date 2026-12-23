-- =====================================================================
-- 총격 대작전 : Supabase 데이터베이스 설정
-- 포격 대작전과 같은 프로젝트(pikachu-league)에 추가로 실행해요.
-- (포격 대작전의 schema.sql 을 먼저 실행해 둔 상태여야 해요 — 학생 계정을 같이 써요)
-- Supabase 대시보드 > SQL Editor > New query 에 전체를 붙여 넣고 Run 하세요.
-- 여러 번 실행해도 안전해요. 포격 대작전 기록은 건드리지 않아요.
-- =====================================================================

-- 1) 학생별 총격전 기록
create table if not exists public.fps_stats (
  id          uuid primary key references public.pg_profiles(id) on delete cascade,
  points      int not null default 0,
  games       int not null default 0,
  wins        int not null default 0,
  kills       int not null default 0,
  deaths      int not null default 0,
  headshots   int not null default 0,
  damage      int not null default 0,
  updated_at  timestamptz not null default now()
);

create table if not exists public.fps_matches (
  id          bigserial primary key,
  game_key    text unique not null,
  map         text not null,
  size        int  not null,
  host        uuid references public.pg_profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.fps_match_players (
  match_id  bigint references public.fps_matches(id) on delete cascade,
  user_id   uuid   references public.pg_profiles(id) on delete cascade,
  team      int not null,
  win       boolean not null,
  kills     int not null default 0,
  deaths    int not null default 0,
  headshots int not null default 0,
  delta     int not null default 0,
  primary key (match_id, user_id)
);

alter table public.fps_stats         enable row level security;
alter table public.fps_matches       enable row level security;
alter table public.fps_match_players enable row level security;

drop policy if exists "fps stats readable" on public.fps_stats;
create policy "fps stats readable" on public.fps_stats for select to authenticated using (true);
drop policy if exists "fps matches readable" on public.fps_matches;
create policy "fps matches readable" on public.fps_matches for select to authenticated using (true);
drop policy if exists "fps match players readable" on public.fps_match_players;
create policy "fps match players readable" on public.fps_match_players for select to authenticated using (true);

-- 학생이 점수를 직접 고칠 수 없게
revoke insert, update, delete on public.fps_stats, public.fps_matches, public.fps_match_players from authenticated, anon;
grant select on public.fps_stats, public.fps_matches, public.fps_match_players to authenticated;

-- 2) 랭킹 보기
create or replace view public.fps_ranking with (security_invoker = true) as
  select s.id, p.name, s.points, s.games, s.wins, s.kills, s.deaths, s.headshots, s.damage
  from public.fps_stats s join public.pg_profiles p on p.id = s.id
  order by s.points desc, s.kills desc;
grant select on public.fps_ranking to authenticated;

-- 3) 경기 결과 저장 (점수 계산은 서버에서)
--   사람 처치 +2, 헤드샷 처치 +1 더, 팀 승리 +10, 참가 +2
create or replace function public.fps_submit_match(
  p_game_key text, p_map text, p_size int, p_results jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_match bigint; r jsonb;
  v_uid uuid; v_team int; v_win boolean; v_k int; v_d int; v_hs int; v_dmg int; v_delta int;
  v_out jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) > 10 then raise exception 'bad results'; end if;
  if not exists (select 1 from jsonb_array_elements(p_results) e where (e->>'uid')::uuid = auth.uid()) then
    raise exception 'caller not in match';
  end if;

  insert into fps_matches (game_key, map, size, host)
  values (left(p_game_key, 60), left(p_map, 20), least(greatest(p_size, 1), 5), auth.uid())
  on conflict (game_key) do nothing
  returning id into v_match;
  if v_match is null then return null; end if;   -- 이미 저장된 경기

  for r in select * from jsonb_array_elements(p_results) loop
    v_uid  := (r->>'uid')::uuid;
    if not exists (select 1 from pg_profiles where id = v_uid) then continue; end if;
    v_team := coalesce((r->>'team')::int, 0);
    v_win  := coalesce((r->>'win')::boolean, false);
    v_k    := least(greatest(coalesce((r->>'kills')::int, 0), 0), 100);
    v_d    := least(greatest(coalesce((r->>'deaths')::int, 0), 0), 150);
    v_hs   := least(greatest(coalesce((r->>'hs')::int, 0), 0), v_k);
    v_dmg  := least(greatest(coalesce((r->>'dmg')::int, 0), 0), 30000);
    v_delta := v_k * 2 + v_hs + (case when v_win then 10 else 0 end) + 2;

    insert into fps_stats (id, points, games, wins, kills, deaths, headshots, damage, updated_at)
    values (v_uid, v_delta, 1, case when v_win then 1 else 0 end, v_k, v_d, v_hs, v_dmg, now())
    on conflict (id) do update set
      points = fps_stats.points + excluded.points, games = fps_stats.games + 1, wins = fps_stats.wins + excluded.wins,
      kills = fps_stats.kills + excluded.kills, deaths = fps_stats.deaths + excluded.deaths,
      headshots = fps_stats.headshots + excluded.headshots, damage = fps_stats.damage + excluded.damage, updated_at = now();

    insert into fps_match_players (match_id, user_id, team, win, kills, deaths, headshots, delta)
    values (v_match, v_uid, v_team, v_win, v_k, v_d, v_hs, v_delta) on conflict do nothing;

    v_out := v_out || jsonb_build_object('uid', v_uid, 'delta', v_delta);
  end loop;
  return v_out;
end $$;
grant execute on function public.fps_submit_match(text, text, int, jsonb) to authenticated;

-- 4) 방 목록 (대기실에 보이는 방)
create table if not exists public.fps_rooms (
  id          text primary key,
  host        uuid not null references public.pg_profiles(id) on delete cascade,
  host_name   text not null,
  title       text not null,
  size        int  not null check (size between 1 and 5),
  map         text not null,
  target      int  not null default 40,
  count       int  not null default 1,
  started     boolean not null default false,
  updated_at  timestamptz not null default now()
);
alter table public.fps_rooms enable row level security;
drop policy if exists "fps rooms readable" on public.fps_rooms;
create policy "fps rooms readable" on public.fps_rooms for select to authenticated using (true);
revoke insert, update, delete on public.fps_rooms from authenticated, anon;
grant select on public.fps_rooms to authenticated;

create or replace view public.fps_rooms_live with (security_invoker = true) as
  select id, host, host_name, title, size, map, target, count, started, updated_at
  from public.fps_rooms
  where updated_at > now() - interval '30 seconds'
  order by updated_at desc;
grant select on public.fps_rooms_live to authenticated;

create or replace function public.fps_room_upsert(
  p_id text, p_title text, p_size int, p_map text, p_target int, p_count int, p_started boolean
) returns void
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  select name into v_name from pg_profiles where id = auth.uid();
  if v_name is null then raise exception 'no profile'; end if;
  insert into fps_rooms (id, host, host_name, title, size, map, target, count, started, updated_at)
  values (left(p_id, 12), auth.uid(), v_name, left(p_title, 30), least(greatest(p_size, 1), 5), left(p_map, 20),
          least(greatest(p_target, 5), 200), least(greatest(p_count, 0), 10), p_started, now())
  on conflict (id) do update set
    title = excluded.title, size = excluded.size, map = excluded.map, target = excluded.target,
    count = excluded.count, started = excluded.started, updated_at = now()
  where fps_rooms.host = auth.uid();
  delete from fps_rooms where updated_at < now() - interval '10 minutes';
end $$;

create or replace function public.fps_room_close(p_id text) returns void
language sql security definer set search_path = public as $$
  delete from fps_rooms where id = p_id and host = auth.uid();
$$;

grant execute on function public.fps_room_upsert(text, text, int, text, int, int, boolean) to authenticated;
grant execute on function public.fps_room_close(text) to authenticated;

-- 5) (선택) 선생님용: 총격전 랭킹 초기화가 필요할 때 아래 주석을 풀고 실행하세요.
-- delete from public.fps_match_players; delete from public.fps_matches; delete from public.fps_stats;
