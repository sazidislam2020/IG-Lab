-- 0039: Beta courses, and Industrial Robot Programming opens as a Beta.
--
-- courses.beta = the course is open, but some of its lab missions are still being built. The app shows a Beta
-- badge on the course card and page, and a note asking students to tell us what breaks (English and Bangla).
-- Super admins switch it in Admin -> Courses -> Course page and items.
--
-- Industrial Robot Programming: weeks 1 to 3 run fully in the arm lab. The lab missions of weeks 4 to 8 need the
-- pen tool, tool data, the conveyor sensor and the safety zone (docs/PRO_TRACK_PLAN.md, phase C), so their live
-- class descriptions say so. Every graded task works in every week, and the certificate comes from the graded
-- tasks, so a beta student can finish the course. Published by the owner's OK (9 December 2026).
--
-- Safe to run twice.

begin;

alter table courses add column if not exists beta boolean not null default false;

-- public_courses() as in 0033, plus beta.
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
        'beta', co.beta,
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

-- Industrial Robot Programming opens as a Beta.
update courses set beta = true, published = true
  where id = 'c1ae2dcf-5b5b-5a2e-9e72-0f6bbc7b57e0';

update course_modules
  set description = description || ' Beta: this week''s lab mission is still being added to the arm lab. Read it '
    || 'in the guide book now and try it when it arrives. The graded tasks work today.'
  where course_id = 'c1ae2dcf-5b5b-5a2e-9e72-0f6bbc7b57e0'
    and module_type = 'live'
    and title ~ '^Week [4-8] live class'
    and description not like '%Beta: this week''s lab mission%';

commit;
