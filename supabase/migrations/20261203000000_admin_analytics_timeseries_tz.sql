-- Admin analytics: same as 20260817000000 but buckets days/weeks/months at the viewer's midnight (p_tz, e.g. 'Asia/Kolkata').
-- Additive overload: the 3-arg UTC version stays, and the panel falls back to it until this is applied.
-- Security posture unchanged: SECURITY INVOKER, empty search_path, service_role-only EXECUTE.

create or replace function public.admin_analytics_timeseries(
  p_from date,
  p_to date,
  p_bucket text,
  p_tz text
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_start timestamp;
  v_end timestamp;
  v_step interval;
  v_lo timestamptz;
  v_hi timestamptz;
  v_result jsonb;
begin
  if p_bucket not in ('day', 'week', 'month') then
    raise exception 'admin_analytics_timeseries: p_bucket must be day, week or month, got %', p_bucket
      using errcode = 'invalid_parameter_value';
  end if;

  if p_from > p_to then
    raise exception 'admin_analytics_timeseries: p_from (%) is after p_to (%)', p_from, p_to
      using errcode = 'invalid_parameter_value';
  end if;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'admin_analytics_timeseries: unknown time zone %', p_tz
      using errcode = 'invalid_parameter_value';
  end if;

  -- Bucket edges are local wall-clock times; v_lo/v_hi are the matching real instants.
  v_start := date_trunc(p_bucket, p_from::timestamp);
  v_end := date_trunc(p_bucket, p_to::timestamp);
  v_step := ('1 ' || p_bucket)::interval;
  v_lo := v_start at time zone p_tz;
  v_hi := (v_end + v_step) at time zone p_tz;

  with series as (
    select generate_series(v_start, v_end, v_step)::date as bucket
  ),
  acquisition as (
    select date_trunc(p_bucket, created_at at time zone p_tz)::date as bucket, count(*) as n
    from identity.accounts
    where created_at >= v_lo
      and created_at < v_hi
    group by 1
  ),
  swipes as (
    select
      date_trunc(p_bucket, created_at at time zone p_tz)::date as bucket,
      count(*) filter (where interaction_type = 'like') as likes,
      count(*) filter (where interaction_type = 'pass') as passes
    from matching.pet_likes
    where created_at >= v_lo
      and created_at < v_hi
    group by 1
  )
  select jsonb_build_object(
    'from', to_char(v_start, 'YYYY-MM-DD'),
    'to', to_char(v_end, 'YYYY-MM-DD'),
    'bucket', p_bucket,
    'dataStartsAt', (
      select to_char(min(d) at time zone p_tz, 'YYYY-MM-DD')
      from (
        select min(created_at) as d from identity.accounts
        union all
        select min(created_at) from matching.pet_likes
      ) starts
    ),
    'userAcquisition', (
      select coalesce(
        jsonb_agg(jsonb_build_object('date', to_char(s.bucket, 'YYYY-MM-DD'), 'value', coalesce(a.n, 0)) order by s.bucket),
        '[]'::jsonb
      )
      from series s left join acquisition a using (bucket)
    ),
    'swipeLikes', (
      select coalesce(
        jsonb_agg(jsonb_build_object('date', to_char(s.bucket, 'YYYY-MM-DD'), 'value', coalesce(w.likes, 0)) order by s.bucket),
        '[]'::jsonb
      )
      from series s left join swipes w using (bucket)
    ),
    'swipePasses', (
      select coalesce(
        jsonb_agg(jsonb_build_object('date', to_char(s.bucket, 'YYYY-MM-DD'), 'value', coalesce(w.passes, 0)) order by s.bucket),
        '[]'::jsonb
      )
      from series s left join swipes w using (bucket)
    )
  )
  into v_result;

  return v_result;
end;
$$;

revoke execute on function public.admin_analytics_timeseries(date, date, text, text) from public;
revoke execute on function public.admin_analytics_timeseries(date, date, text, text) from anon;
revoke execute on function public.admin_analytics_timeseries(date, date, text, text) from authenticated;
grant execute on function public.admin_analytics_timeseries(date, date, text, text) to service_role;

-- PostgREST caches function signatures; this makes the new overload callable straight away.
notify pgrst, 'reload schema';
