-- Demo additions: multi-format docs, shared sample rows, global caps. Re-runnable.
drop index if exists public.one_document_per_user_idx;

alter table public.documents add column if not exists kind text not null default 'pdf';
alter table public.documents add column if not exists text text not null default '';
alter table public.documents add column if not exists is_sample boolean not null default false;
alter table public.documents alter column user_id drop not null;
alter table public.documents drop constraint if exists documents_kind_check;
alter table public.documents add constraint documents_kind_check check (kind in ('pdf','docx','md','txt'));
alter table public.documents drop constraint if exists documents_owner_or_sample_check;
alter table public.documents add constraint documents_owner_or_sample_check check (is_sample or user_id is not null);

alter table public.chunks add column if not exists page integer;
alter table public.chunks add column if not exists section text;
alter table public.chunks add column if not exists start_offset integer not null default 0;
alter table public.chunks add column if not exists end_offset integer not null default 0;

create table if not exists public.sample_questions (
  id text primary key,
  document_id text not null references public.documents(id) on delete cascade,
  position int not null,
  question text not null,
  answer text not null,
  sources jsonb
);
create index if not exists sample_questions_document_id_idx on public.sample_questions(document_id);

create table if not exists public.global_usage (
  usage_date date primary key default current_date,
  questions int not null default 0 check (questions >= 0),
  uploads int not null default 0 check (uploads >= 0)
);

alter table public.sample_questions enable row level security;
alter table public.global_usage enable row level security;
revoke all on public.sample_questions, public.global_usage from anon, authenticated;
grant select on public.sample_questions to anon, authenticated;
grant select on public.documents, public.chunks to anon;

-- Replaces the 001 policy: users can never create or flip a row to is_sample (sample rows are seeded with the service key).
drop policy if exists "users manage own documents" on public.documents;
create policy "users manage own documents"
on public.documents for all to authenticated
using ((select auth.uid()) = user_id and not is_sample)
with check ((select auth.uid()) = user_id and not is_sample);

drop policy if exists "anyone reads sample documents" on public.documents;
create policy "anyone reads sample documents"
on public.documents for select to anon, authenticated
using (is_sample);

drop policy if exists "anyone reads sample chunks" on public.chunks;
create policy "anyone reads sample chunks"
on public.chunks for select to anon, authenticated
using (exists (
  select 1 from public.documents
  where documents.id = chunks.document_id and documents.is_sample
));

drop policy if exists "anyone reads sample questions" on public.sample_questions;
create policy "anyone reads sample questions"
on public.sample_questions for select to anon, authenticated
using (exists (
  select 1 from public.documents
  where documents.id = sample_questions.document_id and documents.is_sample
));

insert into storage.buckets (id, name, public)
values ('samples', 'samples', true)
on conflict (id) do update set public = true;

-- Return type changes boolean -> text, so create or replace is not enough.
drop function if exists public.consume_question();
create function public.consume_question()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_cap constant int := 10;    -- tune from current Gemini free-tier limits
  global_cap constant int := 400; -- gemini-3.5-flash-lite free tier: 500 generateContent/day
  uid uuid := (select auth.uid());
  allowed boolean;
begin
  if uid is null then
    return 'user_limit';
  end if;

  insert into public.daily_usage (user_id, usage_date, questions)
  values (uid, current_date, 1)
  on conflict (user_id, usage_date) do update
    set questions = public.daily_usage.questions + 1
    where public.daily_usage.questions < user_cap
  returning true into allowed;
  if allowed is null then
    return 'user_limit';
  end if;

  insert into public.global_usage (usage_date, questions)
  values (current_date, 1)
  on conflict (usage_date) do update
    set questions = public.global_usage.questions + 1
    where public.global_usage.questions < global_cap
  returning true into allowed;
  if allowed is null then
    update public.daily_usage set questions = questions - 1
    where user_id = uid and usage_date = current_date;
    return 'global_limit';
  end if;

  return 'ok';
end;
$$;

create or replace function public.consume_upload()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_cap constant int := 3;     -- documents per user in total; tune from current Gemini free-tier limits
  global_cap constant int := 30;  -- uploads per day; tune from current Gemini free-tier limits
  uid uuid := (select auth.uid());
  allowed boolean;
begin
  if uid is null then
    return 'user_limit';
  end if;

  -- shortcut: count-then-insert is not atomic, so parallel uploads can overshoot the cap by a few.
  if (select count(*) from public.documents where user_id = uid) >= user_cap then
    return 'user_limit';
  end if;

  insert into public.global_usage (usage_date, uploads)
  values (current_date, 1)
  on conflict (usage_date) do update
    set uploads = public.global_usage.uploads + 1
    where public.global_usage.uploads < global_cap
  returning true into allowed;
  if allowed is null then
    return 'global_limit';
  end if;

  return 'ok';
end;
$$;

drop function if exists public.refund_question();
create or replace function public.refund_question(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  refunded boolean;
begin
  update public.daily_usage set questions = questions - 1
  where user_id = p_user_id and usage_date = current_date and questions > 0
  returning true into refunded;

  if refunded then
    update public.global_usage set questions = questions - 1
    where usage_date = current_date and questions > 0;
  end if;
end;
$$;

revoke all on function public.consume_question() from public, anon;
revoke all on function public.consume_upload() from public, anon;
revoke all on function public.refund_question(uuid) from public, anon, authenticated;
grant execute on function public.consume_question() to authenticated;
grant execute on function public.consume_upload() to authenticated;
grant execute on function public.refund_question(uuid) to service_role;

-- Newer Supabase projects don't auto-grant table access to service_role; the seed, cleanup and chat routes need it.
grant select, insert, update, delete on all tables in schema public to service_role;
