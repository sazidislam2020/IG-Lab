-- 0040: week 1 of both Industrial courses is free again.
--
-- 0037 made week 1 (its live class and its classwork) free, and the landing page, the syllabus and the guide books
-- say "week 1 is free". On the live database the four week 1 modules were found paid (9 December 2026), so a
-- student without a plan hit a paywall in week 1. This sets them free again. Weeks 2 to 8 are not touched.
--
-- Safe to run twice.

update course_modules
  set is_free = true
  where course_id in ('c1ae2dcf-5b5b-5a2e-9e72-0f6bbc7b57e0',   -- Industrial Robot Programming
                      'c82d680a-c439-5f6a-a2aa-a01de455b3e0')   -- Industrial Drone Programming
    and title ~ '^Week 1( live class)?:'
    and not is_free;
