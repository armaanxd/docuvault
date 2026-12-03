create unique index one_document_per_user_idx on public.documents(user_id);

create table public.daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default current_date,
  questions integer not null default 0 check (questions >= 0),
  primary key (user_id, usage_date)
);

alter table public.daily_usage enable row level security;
revoke all on public.daily_usage from anon, authenticated;

create or replace function public.consume_question()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed boolean;
begin
  if (select auth.uid()) is null then
    return false;
  end if;

  insert into public.daily_usage (user_id, usage_date, questions)
  values ((select auth.uid()), current_date, 1)
  on conflict (user_id, usage_date) do update
    set questions = public.daily_usage.questions + 1
    where public.daily_usage.questions < 10
  returning true into allowed;

  return coalesce(allowed, false);
end;
$$;

revoke all on function public.consume_question() from public;
grant execute on function public.consume_question() to authenticated;
