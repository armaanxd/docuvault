-- Base schema. Re-runnable.
create table if not exists public.documents (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  file_name text not null,
  file_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.chunks (
  id text primary key,
  document_id text not null references public.documents(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.chats (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  active_document_id text references public.documents(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id text primary key,
  chat_id text not null references public.chats(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  sources jsonb,
  created_at timestamptz not null default now()
);

create index if not exists documents_user_id_idx on public.documents(user_id);
create index if not exists chunks_document_id_idx on public.chunks(document_id);
create index if not exists chats_user_id_idx on public.chats(user_id);
create index if not exists messages_chat_id_idx on public.messages(chat_id);

alter table public.documents enable row level security;
alter table public.chunks enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;

revoke all on public.documents, public.chunks, public.chats, public.messages from anon;
grant select, insert, update, delete on public.documents, public.chunks, public.chats, public.messages to authenticated;

drop policy if exists "users manage own documents" on public.documents;
create policy "users manage own documents"
on public.documents for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "users manage chunks from own documents" on public.chunks;
create policy "users manage chunks from own documents"
on public.chunks for all to authenticated
using (exists (
  select 1 from public.documents
  where documents.id = chunks.document_id
    and documents.user_id = (select auth.uid())
))
with check (exists (
  select 1 from public.documents
  where documents.id = chunks.document_id
    and documents.user_id = (select auth.uid())
));

drop policy if exists "users manage own chats" on public.chats;
create policy "users manage own chats"
on public.chats for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "users manage messages from own chats" on public.messages;
create policy "users manage messages from own chats"
on public.messages for all to authenticated
using (exists (
  select 1 from public.chats
  where chats.id = messages.chat_id
    and chats.user_id = (select auth.uid())
))
with check (exists (
  select 1 from public.chats
  where chats.id = messages.chat_id
    and chats.user_id = (select auth.uid())
));

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do update set public = false;

drop policy if exists "users manage own document files" on storage.objects;
create policy "users manage own document files"
on storage.objects for all to authenticated
using (
  bucket_id = 'documents'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'documents'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create table if not exists public.daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default current_date,
  questions integer not null default 0 check (questions >= 0),
  primary key (user_id, usage_date)
);

alter table public.daily_usage enable row level security;
revoke all on public.daily_usage from anon, authenticated;

-- Old boolean version; 002 replaces it with the text-returning one (hence the drop, so 001 stays re-runnable after 002).
drop function if exists public.consume_question();
create function public.consume_question()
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

revoke all on function public.consume_question() from public, anon;
grant execute on function public.consume_question() to authenticated;
