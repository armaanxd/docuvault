-- Run against a scratch DB after 001 + 002. Rolls back; any failed assert aborts psql (use ON_ERROR_STOP=1).
begin;

delete from public.global_usage;
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.local', true),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.local', true),
  ('00000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated', 'c@test.local', true),
  ('00000000-0000-0000-0000-00000000000d', 'authenticated', 'authenticated', 'd@test.local', true);

insert into public.documents (id, user_id, file_name, file_path, text, is_sample) values
  ('t-sample', null, 'sample.pdf', 'sample.pdf', 'sample body', true),
  ('t-docb', '00000000-0000-0000-0000-00000000000b', 'b.pdf', 'b/b.pdf', 'secret b', false),
  ('t-c1', '00000000-0000-0000-0000-00000000000c', 'c1.pdf', 'c/1.pdf', '', false),
  ('t-c2', '00000000-0000-0000-0000-00000000000c', 'c2.pdf', 'c/2.pdf', '', false),
  ('t-c3', '00000000-0000-0000-0000-00000000000c', 'c3.pdf', 'c/3.pdf', '', false);
insert into public.chunks (id, document_id, chunk_index, content, embedding) values
  ('t-ch-s', 't-sample', 0, 'sample chunk', '[]'),
  ('t-ch-b', 't-docb', 0, 'b chunk', '[]');
insert into public.sample_questions (id, document_id, position, question, answer) values
  ('t-q-s', 't-sample', 0, 'q?', 'a'),
  ('t-q-b', 't-docb', 0, 'q?', 'a');

-- no-session visitor (anon role): sample rows only
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$ begin
  assert (select count(*) from public.documents where id like 't-%') = 1, 'anon sees exactly one fixture document';
  assert (select text from public.documents where id = 't-sample') = 'sample body', 'anon reads sample text';
  assert (select count(*) from public.documents where id = 't-docb') = 0, 'anon cannot see B document';
  assert (select count(*) from public.chunks where id like 't-%') = 1, 'anon sees only sample chunks';
  assert (select count(*) from public.chunks where document_id = 't-docb') = 0, 'anon cannot see B chunks';
  assert (select count(*) from public.sample_questions where id like 't-%') = 1, 'anon sees only sample questions';
end $$;
do $$ begin
  begin
    perform public.consume_question();
    assert false, 'anon must not execute consume_question';
  exception when insufficient_privilege then null; end;
  begin
    perform count(*) from public.global_usage;
    assert false, 'anon must not read global_usage';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- anonymous-auth user A (authenticated role)
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":true}';
do $$ begin
  assert (select count(*) from public.documents where id = 't-sample') = 1, 'A sees sample document';
  assert (select count(*) from public.documents where id = 't-docb') = 0, 'A cannot see B document';
  assert (select count(*) from public.chunks where document_id = 't-docb') = 0, 'A cannot see B chunks';
  assert (select count(*) from public.chunks where document_id = 't-sample') = 1, 'A sees sample chunks';
  begin
    perform count(*) from public.global_usage;
    assert false, 'A must not read global_usage';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.sample_questions (id, document_id, position, question, answer) values ('x', 't-sample', 1, 'q', 'a');
    assert false, 'A must not write sample_questions';
  exception when insufficient_privilege then null; end;
end $$;

-- publish attempts: users cannot create or flip is_sample rows
do $$ begin
  begin
    insert into public.documents (id, user_id, file_name, file_path, is_sample)
    values ('t-evil', '00000000-0000-0000-0000-00000000000a', 'e.pdf', 'e', true);
    assert false, 'insert with is_sample must be rejected';
  exception when insufficient_privilege then null; end;
  insert into public.documents (id, user_id, file_name, file_path)
  values ('t-a1', '00000000-0000-0000-0000-00000000000a', 'a.pdf', 'a');
  begin
    update public.documents set is_sample = true where id = 't-a1';
    assert false, 'update to is_sample must be rejected';
  exception when insufficient_privilege then null; end;
  assert (select is_sample from public.documents where id = 't-a1') = false, 'row stayed private';
end $$;

-- refund is not callable by users
do $$ begin
  assert public.consume_question() = 'ok', 'first consume ok';
  begin
    perform public.refund_question('00000000-0000-0000-0000-00000000000a');
    assert false, 'authenticated must not execute refund_question';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- refund as service_role: one refund returns both counters to 0; extra refund stays at 0
set local role service_role;
do $$ begin
  perform public.refund_question('00000000-0000-0000-0000-00000000000a');
  perform public.refund_question('00000000-0000-0000-0000-00000000000a');
end $$;
reset role;
do $$ begin
  assert (select questions from public.daily_usage where user_id = '00000000-0000-0000-0000-00000000000a') = 0, 'user counter back to 0';
  assert (select questions from public.global_usage where usage_date = current_date) = 0, 'global counter back to 0';
end $$;

-- per-user cap: 10 ok, 11th user_limit
set local role authenticated;
do $$ declare i int; begin
  for i in 1..10 loop
    assert public.consume_question() = 'ok', 'consume ' || i || ' ok';
  end loop;
  assert public.consume_question() = 'user_limit', '11th consume is user_limit';
end $$;
reset role;
do $$ begin
  assert (select questions from public.global_usage where usage_date = current_date) = 10, 'global counted 10, not 11';
end $$;

-- global cap
update public.global_usage set questions = 400 where usage_date = current_date;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
do $$ begin
  assert public.consume_question() = 'global_limit', 'fresh user hits global_limit';
end $$;
reset role;
do $$ begin
  assert (select questions from public.daily_usage where user_id = '00000000-0000-0000-0000-00000000000d') = 0, 'global_limit does not charge the user';
end $$;

-- upload caps
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
do $$ begin
  assert public.consume_upload() = 'user_limit', 'user with 3 documents gets user_limit';
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
do $$ begin
  assert public.consume_upload() = 'ok', 'user with 0 documents uploads ok';
end $$;
reset role;
update public.global_usage set uploads = 30 where usage_date = current_date;
set local role authenticated;
do $$ begin
  assert public.consume_upload() = 'global_limit', 'global upload cap';
end $$;
reset role;

rollback;
