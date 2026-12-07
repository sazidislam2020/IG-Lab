-- 0033: course landing pages and course items.
--
-- Every course gets a small landing page (tagline, level, cover, learning outcomes), and super admins can add
-- four items students get with it:
--   1. guide book (PDF)                       courses.guide_url
--   2. congratulation card                    courses.congrats_card  {title, message, signed_by, image_url}
--   3. course teacher's profile card          courses.teacher_card   {name, title, bio, photo_url}
--   4. syllabus with learning outcomes (PDF)  courses.syllabus_url   (the app makes one from the course if empty)
-- plus the course book (courses.book_url), which anyone can read in the Learning Engine, and the free features
-- shown one by one when a student enrolls (courses.welcome_features [{icon, title, text}], empty = made from the
-- course).
--
-- published = shown on the main landing page and at /course/<id> to everyone, signed in or not.
-- Files go in the public "course-files" bucket; only super admins can upload.
-- public_courses() is how signed-out visitors read published courses (courses itself stays sign-in only).
--
-- Safe to run twice.

alter table courses add column if not exists tagline          text  not null default '';
alter table courses add column if not exists level            text  not null default '';
alter table courses add column if not exists audience         text  not null default '';
alter table courses add column if not exists cover_url        text;
alter table courses add column if not exists accent           text  not null default '#FF5A1F';
alter table courses add column if not exists outcomes         jsonb not null default '[]'::jsonb;
alter table courses add column if not exists weeks            int;
alter table courses add column if not exists published        boolean not null default false;
alter table courses add column if not exists landing_order    int   not null default 0;
alter table courses add column if not exists book_url         text;
alter table courses add column if not exists guide_url        text;
alter table courses add column if not exists syllabus_url     text;
alter table courses add column if not exists teacher_card     jsonb not null default '{}'::jsonb;
alter table courses add column if not exists congrats_card    jsonb not null default '{}'::jsonb;
alter table courses add column if not exists welcome_features jsonb not null default '[]'::jsonb;

do $$ begin
  alter table courses add constraint courses_outcomes_array check (jsonb_typeof(outcomes) = 'array');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table courses add constraint courses_welcome_array check (jsonb_typeof(welcome_features) = 'array');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table courses add constraint courses_cards_objects
    check (jsonb_typeof(teacher_card) = 'object' and jsonb_typeof(congrats_card) = 'object');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Files: PDFs and images, public to read, super admins write.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-files', 'course-files', true, 26214400,
        array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Super admins manage course files" on storage.objects;
create policy "Super admins manage course files"
  on storage.objects for all to authenticated
  using (bucket_id = 'course-files' and public.is_super_admin())
  with check (bucket_id = 'course-files' and public.is_super_admin());

-- ---------------------------------------------------------------------
-- Public read of published courses: the landing page, /course/<id> and the Learning Engine's course books.
-- Returns the page fields and an outline (module titles and task counts), never task content.
-- The guide book and congratulation card are for enrolled students, so they are left out.
-- ---------------------------------------------------------------------
create or replace function public.public_courses(p_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(c.doc order by c.landing_order, c.created_at), '[]'::jsonb)
  from (
    select co.landing_order, co.created_at,
      jsonb_build_object(
        'id', co.id, 'title', co.title, 'description', co.description, 'tagline', co.tagline,
        'level', co.level, 'audience', co.audience, 'cover_url', co.cover_url, 'accent', co.accent,
        'outcomes', co.outcomes, 'weeks', co.weeks, 'book_url', co.book_url, 'syllabus_url', co.syllabus_url,
        'teacher_card', co.teacher_card, 'is_free', co.is_free, 'certificate_enabled', co.certificate_enabled,
        'modules', coalesce((
          select jsonb_agg(jsonb_build_object(
              'title', m.title, 'module_type', m.module_type, 'is_free', m.is_free, 'module_order', m.module_order,
              'description', m.description, 'points_value', m.points_value,
              'tasks', (select count(*) from module_tasks mt where mt.module_id = m.id))
            order by m.module_order)
          from course_modules m where m.course_id = co.id), '[]'::jsonb)
      ) as doc
    from courses co
    where co.published and (p_id is null or co.id = p_id)
  ) c;
$$;

revoke all on function public.public_courses(uuid) from public;
grant execute on function public.public_courses(uuid) to anon, authenticated;
