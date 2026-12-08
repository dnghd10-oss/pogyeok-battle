-- =====================================================================
-- 포격 대작전 : Supabase 데이터베이스 설정
-- Supabase 대시보드 > SQL Editor > New query 에 전체를 붙여 넣고 Run 하세요.
-- 여러 번 실행해도 안전하도록 만들었습니다.
-- =====================================================================

-- 1) 학생 프로필 (랭킹 점수, 캐릭터 꾸미기 저장)
create table if not exists public.pg_profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  student_no    text unique not null,
  name          text not null,
  solo_points   int  not null default 100,   -- 개인전 랭킹 점수 (시작 100)
  solo_wins     int  not null default 0,
  solo_losses   int  not null default 0,
  team_points   int  not null default 0,     -- 팀전 누적 포인트
  team_games    int  not null default 0,
  team_wins     int  not null default 0,
  total_damage  int  not null default 0,
  total_kills   int  not null default 0,
  look          jsonb not null default '{"type":0,"eye":1,"hat":0}'::jsonb,
  created_at    timestamptz not null default now()
);

-- 2) 경기 기록
create table if not exists public.pg_matches (
  id          bigserial primary key,
  game_key    text unique not null,           -- 같은 경기가 두 번 저장되지 않도록
  mode        text not null check (mode in ('solo','team')),
  size        int  not null,
  map         text not null,
  host        uuid references public.pg_profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.pg_match_players (
  match_id  bigint references public.pg_matches(id) on delete cascade,
  user_id   uuid   references public.pg_profiles(id) on delete cascade,
  team      int  not null,
  win       boolean not null,
  damage    int  not null default 0,
  kills     int  not null default 0,
  friendly  int  not null default 0,
  delta     int  not null default 0,
  primary key (match_id, user_id)
);

-- 3) 회원가입하면 프로필 자동 생성
create or replace function public.pg_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data ? 'student_no' then
    insert into public.pg_profiles (id, student_no, name)
    values (new.id,
            new.raw_user_meta_data->>'student_no',
            coalesce(new.raw_user_meta_data->>'name', '학생'))
    on conflict (id) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists pg_on_auth_user_created on auth.users;
create trigger pg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.pg_handle_new_user();

-- 4) 보안 규칙 (RLS)
alter table public.pg_profiles      enable row level security;
alter table public.pg_matches       enable row level security;
alter table public.pg_match_players enable row level security;

drop policy if exists "pg profiles readable" on public.pg_profiles;
create policy "pg profiles readable" on public.pg_profiles
  for select to authenticated using (true);

drop policy if exists "pg profiles update own" on public.pg_profiles;
create policy "pg profiles update own" on public.pg_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- 학생은 자기 캐릭터 꾸미기(look)만 바꿀 수 있고, 점수는 직접 못 바꿈
revoke update on public.pg_profiles from authenticated, anon;
grant  update (look) on public.pg_profiles to authenticated;

drop policy if exists "pg matches readable" on public.pg_matches;
create policy "pg matches readable" on public.pg_matches
  for select to authenticated using (true);

drop policy if exists "pg match players readable" on public.pg_match_players;
create policy "pg match players readable" on public.pg_match_players
  for select to authenticated using (true);

revoke insert, update, delete on public.pg_matches, public.pg_match_players from authenticated, anon;

-- 5) 경기 결과 저장 + 점수 계산 (점수 계산은 서버에서 함)
--   개인전: 승리 +10, 패배 -5 (0점 아래로는 안 내려감)
--   팀전  : 준 피해 10당 +1, 격파 +3, 팀 승리 +5, 참여 +2, 아군 피해 10당 -2
create or replace function public.pg_submit_match(
  p_game_key text, p_mode text, p_size int, p_map text, p_results jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_match bigint;
  r jsonb;
  v_uid uuid; v_team int; v_win boolean;
  v_dmg int; v_kills int; v_ff int; v_delta int;
  v_out jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  if p_mode not in ('solo','team') then raise exception 'bad mode'; end if;
  if not exists (select 1 from jsonb_array_elements(p_results) e where (e->>'uid')::uuid = auth.uid()) then
    raise exception 'caller not in match';
  end if;

  insert into pg_matches (game_key, mode, size, map, host)
  values (p_game_key, p_mode, p_size, p_map, auth.uid())
  on conflict (game_key) do nothing
  returning id into v_match;

  if v_match is null then
    return null;  -- 이미 저장된 경기
  end if;

  for r in select * from jsonb_array_elements(p_results) loop
    v_uid   := (r->>'uid')::uuid;
    v_team  := coalesce((r->>'team')::int, 0);
    v_win   := coalesce((r->>'win')::boolean, false);
    v_dmg   := least(greatest(coalesce((r->>'damage')::int, 0), 0), 400);
    v_kills := least(greatest(coalesce((r->>'kills')::int, 0), 0), 4);
    v_ff    := least(greatest(coalesce((r->>'friendly')::int, 0), 0), 400);

    if not exists (select 1 from pg_profiles where id = v_uid) then continue; end if;

    if p_mode = 'solo' then
      v_delta := case when v_win then 10 else -5 end;
      update pg_profiles set
        solo_points  = greatest(solo_points + v_delta, 0),
        solo_wins    = solo_wins + (case when v_win then 1 else 0 end),
        solo_losses  = solo_losses + (case when v_win then 0 else 1 end),
        total_damage = total_damage + v_dmg,
        total_kills  = total_kills + v_kills
      where id = v_uid;
    else
      v_delta := greatest(v_dmg / 10 + v_kills * 3 + (case when v_win then 5 else 0 end) + 2 - (v_ff / 10) * 2, -10);
      update pg_profiles set
        team_points  = greatest(team_points + v_delta, 0),
        team_games   = team_games + 1,
        team_wins    = team_wins + (case when v_win then 1 else 0 end),
        total_damage = total_damage + v_dmg,
        total_kills  = total_kills + v_kills
      where id = v_uid;
    end if;

    insert into pg_match_players (match_id, user_id, team, win, damage, kills, friendly, delta)
    values (v_match, v_uid, v_team, v_win, v_dmg, v_kills, v_ff, v_delta)
    on conflict do nothing;

    v_out := v_out || jsonb_build_object('uid', v_uid, 'delta', v_delta);
  end loop;

  return v_out;
end $$;

grant execute on function public.pg_submit_match(text, text, int, text, jsonb) to authenticated;

-- 6) 방 목록 (대기실에 보이는 방)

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

-- 7) (선택) 선생님용: 랭킹 초기화가 필요할 때 아래 주석을 풀고 실행하세요.
-- update public.pg_profiles set solo_points = 100, solo_wins = 0, solo_losses = 0,
--   team_points = 0, team_games = 0, team_wins = 0, total_damage = 0, total_kills = 0;
