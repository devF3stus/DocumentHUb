-- Persistent, atomic AI usage tracking for DocumentHub.
-- Run this in the Supabase SQL Editor before deploying with AI_USAGE_STORE=supabase.

create table if not exists public.ai_usage (
  key text not null,
  usage_day date not null,
  count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (key, usage_day)
);

-- Enable Row Level Security with NO public policies so only the backend service role can access it.
alter table public.ai_usage enable row level security;

create or replace function public.reserve_ai_usage(
  p_keys text[],
  p_limits integer[],
  p_day date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  idx integer;
  k text;
  lim integer;
  new_count integer;
  counts jsonb := '{}'::jsonb;
begin
  if array_length(p_keys, 1) is distinct from array_length(p_limits, 1) then
    raise exception 'p_keys and p_limits length mismatch';
  end if;

  if array_length(p_keys, 1) is null then
    return jsonb_build_object('allowed', true, 'counts', counts);
  end if;

  -- Occasional cleanup of rows older than 14 days so no long-term history is kept.
  if random() < 0.05 then
    delete from public.ai_usage where usage_day < (p_day - interval '14 days');
  end if;

  begin
    for idx in 1 .. array_length(p_keys, 1) loop
      k := p_keys[idx];
      lim := p_limits[idx];

      insert into public.ai_usage (key, usage_day, count, updated_at)
      values (k, p_day, 1, now())
      on conflict (key, usage_day) do update
        set count = public.ai_usage.count + 1,
            updated_at = now()
        where public.ai_usage.count < lim
      returning count into new_count;

      if not found then
        raise exception '%', k using errcode = 'P0001';
      end if;

      counts := counts || jsonb_build_object(k, new_count);
    end loop;

    return jsonb_build_object('allowed', true, 'counts', counts);
  exception
    when sqlstate 'P0001' then
      return jsonb_build_object('allowed', false, 'limit_hit_key', sqlerrm);
  end;
end;
$$;

create or replace function public.release_ai_usage(
  p_keys text[],
  p_day date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if array_length(p_keys, 1) is null then
    return;
  end if;

  update public.ai_usage
  set count = greatest(count - 1, 0),
      updated_at = now()
  where usage_day = p_day
    and key = any(p_keys);
end;
$$;

-- Lock down table and RPC execution so only service_role (backend) can access or invoke them.
revoke all on table public.ai_usage from public, anon, authenticated;

revoke execute on function public.reserve_ai_usage(text[], integer[], date) from public, anon, authenticated;
grant execute on function public.reserve_ai_usage(text[], integer[], date) to service_role;

revoke execute on function public.release_ai_usage(text[], date) from public, anon, authenticated;
grant execute on function public.release_ai_usage(text[], date) to service_role;
