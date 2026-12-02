-- Grand Mustang Auto: verified invites and the Top Inviters leaderboard, on Supabase.
--
-- Paste all of this into your Supabase project's SQL Editor and press Run. It's safe to run
-- again later (after an update to this file): it only adds what's missing and replaces the
-- functions.
--
-- How it's kept honest: players can't read or write the tables directly (row level security
-- is on and there are no policies). Everything goes through the functions below, which run
-- on the server and check the rules themselves:
--   - who invited you is set once, when a brand-new player first connects, and never changes
--   - you can't invite yourself
--   - the welcome bonus is paid once
--   - the share bonus is paid once per day (server's date)
--   - the play-together bonus is paid once per pair, and only after BOTH players' games have
--     reported meeting each other within 30 minutes
-- Players are anonymous: the game signs each browser in with Supabase's anonymous sign-in.
-- The only thing stored about a player is the name they chose for the leaderboard.

-- ---------- tables ----------

create table if not exists public.gma_players (
  id uuid primary key references auth.users (id) on delete cascade,
  ref_code text not null unique check (ref_code ~ '^[A-Z0-9]{8}$'),
  name text not null default 'Mustang' check (char_length(name) between 1 and 16),
  referred_by uuid references public.gma_players (id) on delete set null,
  welcome_claimed boolean not null default false,
  share_day date,
  shares integer not null default 0,
  invites integer not null default 0,        -- new players who started from this player's link
  friends_played integer not null default 0, -- of those, how many played multiplayer with them
  created_at timestamptz not null default now()
);

create table if not exists public.gma_meetings (
  reporter uuid not null references public.gma_players (id) on delete cascade,
  other uuid not null references public.gma_players (id) on delete cascade,
  seen_at timestamptz not null default now(),
  paid boolean not null default false,
  primary key (reporter, other)
);

create index if not exists gma_players_score on public.gma_players ((invites + 2 * friends_played) desc);

alter table public.gma_players enable row level security;
alter table public.gma_meetings enable row level security;
revoke all on public.gma_players from anon, authenticated;
revoke all on public.gma_meetings from anon, authenticated;

-- ---------- helpers ----------

-- A leaderboard name: no control characters or angle brackets, 1-16 characters
create or replace function public.gma_clean_name(p_name text)
returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(left(btrim(regexp_replace(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>]', '', 'g'), '\s+', ' ', 'g')), 16), ''), 'Mustang');
$$;

create or replace function public.gma_new_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..8 loop
      code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.gma_players where ref_code = code);
  end loop;
  return code;
end;
$$;

-- ---------- what the game calls ----------

-- Called when the game starts. The first time, it creates the player, keeping the invite code
-- the game already shows (so links shared before keep working) unless someone else has it.
-- p_invited_by only counts for a brand-new player (p_new).
create or replace function public.gma_register(p_ref text, p_name text, p_invited_by text, p_new boolean)
returns json language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  pl public.gma_players;
  code text := upper(coalesce(p_ref, ''));
  inviter uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  select * into pl from public.gma_players where id = me;
  if found then
    if p_name is not null then update public.gma_players set name = public.gma_clean_name(p_name) where id = me; end if;
    return json_build_object('ref', pl.ref_code, 'invited', pl.referred_by is not null);
  end if;
  if code !~ '^[A-Z0-9]{8}$' or exists (select 1 from public.gma_players where ref_code = code) then
    code := public.gma_new_code();
  end if;
  if p_new and p_invited_by is not null then
    select id into inviter from public.gma_players where ref_code = upper(p_invited_by);
  end if;
  insert into public.gma_players (id, ref_code, name, referred_by)
    values (me, code, public.gma_clean_name(p_name), inviter);
  if inviter is not null then
    update public.gma_players set invites = invites + 1 where id = inviter;
  end if;
  return json_build_object('ref', code, 'invited', inviter is not null);
end;
$$;

-- The welcome bonus for a player who came from someone's link: 100, once
create or replace function public.gma_claim_welcome()
returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  update public.gma_players set welcome_claimed = true
    where id = me and referred_by is not null and not welcome_claimed;
  return case when found then 100 else 0 end;
end;
$$;

-- The share bonus: 50, once per day (server's date)
create or replace function public.gma_share()
returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); last_day date;
begin
  select share_day into last_day from public.gma_players where id = me for update;
  if not found then return 0; end if;
  update public.gma_players set shares = shares + 1, share_day = current_date where id = me;
  return case when last_day is distinct from current_date then 50 else 0 end;
end;
$$;

-- Two players met in a multiplayer room. Pays 250 to each of them once, if one invited the
-- other, after both of their games have reported it (within 30 minutes of each other).
-- Returns { bonus, pending, role }: role is 'inviter' (you invited them) or 'invited'.
create or replace function public.gma_met(p_other text)
returns json language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  my_inviter uuid;
  them public.gma_players;
  role text;
  mine_paid boolean;
  theirs public.gma_meetings;
begin
  if me is null then raise exception 'not signed in'; end if;
  select * into them from public.gma_players where ref_code = upper(coalesce(p_other, ''));
  if not found or them.id = me then return json_build_object('bonus', 0, 'pending', false); end if;
  select referred_by into my_inviter from public.gma_players where id = me;
  if them.referred_by = me then role := 'inviter';
  elsif my_inviter = them.id then role := 'invited';
  else return json_build_object('bonus', 0, 'pending', false);
  end if;
  -- One pair at a time, so two games reporting at the same moment can't both count it
  perform pg_advisory_xact_lock(hashtext(least(me::text, them.id::text) || greatest(me::text, them.id::text)));
  insert into public.gma_meetings (reporter, other) values (me, them.id)
    on conflict (reporter, other) do update set seen_at = now();
  select paid into mine_paid from public.gma_meetings where reporter = me and other = them.id;
  if mine_paid then return json_build_object('bonus', 0, 'pending', false, 'role', role); end if;
  select * into theirs from public.gma_meetings where reporter = them.id and other = me;
  if not found or (not theirs.paid and theirs.seen_at < now() - interval '30 minutes') then
    return json_build_object('bonus', 0, 'pending', true, 'role', role);
  end if;
  if not theirs.paid then
    -- First of the two to be paid: count it on the inviter's leaderboard line
    update public.gma_players set friends_played = friends_played + 1
      where id = case when role = 'inviter' then me else them.id end;
  end if;
  update public.gma_meetings set paid = true where reporter = me and other = them.id;
  return json_build_object('bonus', 250, 'pending', false, 'role', role);
end;
$$;

create or replace function public.gma_set_name(p_name text)
returns void language sql security definer set search_path = '' as $$
  update public.gma_players set name = public.gma_clean_name(p_name) where id = auth.uid();
$$;

-- Top 20 inviters (score: 1 per friend who started from your link, 2 more per friend who
-- played with you), plus your own line
create or replace function public.gma_leaderboard()
returns json language sql stable security definer set search_path = '' as $$
  with ranked as (
    select id, name, invites, friends_played, invites + 2 * friends_played as score, created_at
    from public.gma_players
  )
  select json_build_object(
    'top', coalesce((
      select json_agg(json_build_object('name', name, 'invites', invites, 'played', friends_played, 'score', score, 'you', id = auth.uid()) order by score desc, created_at)
      from (select * from ranked where score > 0 order by score desc, created_at limit 20) t
    ), '[]'::json),
    'me', (
      select json_build_object('name', r.name, 'invites', r.invites, 'played', r.friends_played, 'score', r.score,
        'rank', case when r.score > 0 then 1 + (select count(*) from ranked o where o.score > r.score) end)
      from ranked r where r.id = auth.uid()
    )
  );
$$;

-- ---------- who may call what ----------
-- Only signed-in players (the game's anonymous sign-in counts) may call the game's functions.

revoke all on function public.gma_clean_name(text) from public, anon, authenticated;
revoke all on function public.gma_new_code() from public, anon, authenticated;
revoke all on function public.gma_register(text, text, text, boolean) from public, anon;
revoke all on function public.gma_claim_welcome() from public, anon;
revoke all on function public.gma_share() from public, anon;
revoke all on function public.gma_met(text) from public, anon;
revoke all on function public.gma_set_name(text) from public, anon;
revoke all on function public.gma_leaderboard() from public, anon;
grant execute on function public.gma_register(text, text, text, boolean) to authenticated;
grant execute on function public.gma_claim_welcome() to authenticated;
grant execute on function public.gma_share() to authenticated;
grant execute on function public.gma_met(text) to authenticated;
grant execute on function public.gma_set_name(text) to authenticated;
grant execute on function public.gma_leaderboard() to authenticated;
