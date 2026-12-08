-- CSP Academy official question banks — Bedrift + Sales Partner.
-- Owner YES: YES_PUBLISH_OFFICIAL_QUESTION_BANKS
-- Does not modify kompis_web_v1 questions or published state.
-- Answer keys are jsonb strings matching the Web Core shape.
begin;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 1, '{"local_id":"kb_q01","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 2, '{"local_id":"kb_q02","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 3, '{"local_id":"kb_q03","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 4, '{"local_id":"kb_q04","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('d'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 5, '{"local_id":"kb_q05","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 6, '{"local_id":"kb_q06","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 7, '{"local_id":"kb_q07","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 8, '{"local_id":"kb_q08","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 9, '{"local_id":"kb_q09","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('d'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 10, '{"local_id":"kb_q10","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 11, '{"local_id":"kb_q11","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 12, '{"local_id":"kb_q12","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 13, '{"local_id":"kb_q13","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 14, '{"local_id":"kb_q14","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('d'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 15, '{"local_id":"kb_q15","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 16, '{"local_id":"kb_q16","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 17, '{"local_id":"kb_q17","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 18, '{"local_id":"kb_q18","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('d'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 19, '{"local_id":"kb_q19","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 20, '{"local_id":"kb_q20","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'kompis_bedrift_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 1, '{"local_id":"sp_q01","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 2, '{"local_id":"sp_q02","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 3, '{"local_id":"sp_q03","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 4, '{"local_id":"sp_q04","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('d'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 5, '{"local_id":"sp_q05","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 6, '{"local_id":"sp_q06","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 7, '{"local_id":"sp_q07","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 8, '{"local_id":"sp_q08","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 9, '{"local_id":"sp_q09","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 10, '{"local_id":"sp_q10","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('d'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 11, '{"local_id":"sp_q11","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 12, '{"local_id":"sp_q12","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 13, '{"local_id":"sp_q13","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 14, '{"local_id":"sp_q14","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('d'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 15, '{"local_id":"sp_q15","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('b'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 16, '{"local_id":"sp_q16","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 17, '{"local_id":"sp_q17","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 18, '{"local_id":"sp_q18","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('c'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 19, '{"local_id":"sp_q19","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('d'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
insert into public.csp_academy_questions (course_id, position, question_blocks, answer_key)
select c.id, 20, '{"local_id":"sp_q20","source":"csp_academy_app_bank_v1","locales":["en","no","sv","da","pl","uk","es"]}'::jsonb, to_jsonb('a'::text)
from public.csp_academy_courses c
where c.course_key = 'sales_partner_v1'
on conflict (course_id, position) do update
  set question_blocks = excluded.question_blocks,
      answer_key = excluded.answer_key;
update public.csp_academy_courses
set published = true
where course_key in ('kompis_bedrift_v1', 'sales_partner_v1')
  and pass_score = 80
  and (select count(*) from public.csp_academy_questions q where q.course_id = csp_academy_courses.id) = 20;
commit;
