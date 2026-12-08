-- 0038: course art and branded documents for the six courses.
--
-- Points every course at its new pictures and PDFs (made by scripts/course-books/brand/):
--   cover_url              /course-art/<key>/cover.webp    (1600 x 900, the course page and the home page card)
--   congrats_card.image_url /course-art/<key>/congrats.webp (1200 x 480, no words: the card text stays bilingual)
--   syllabus_url           /course-books/IgniteLab_<n>_<Name>_Syllabus.pdf
--   guide_url              /course-books/IgniteLab_<n>_<Name>_Guide.pdf (new for courses 1 to 3)
--
-- Only fills a field that is still empty, so nothing set in Admin -> Courses is overwritten.
-- Safe to run twice.

begin;

-- Python Starter (Beginner)
update courses set cover_url = '/course-art/beginner/cover.webp' where id = '4dbf4953-0c41-597e-8ee2-8f89dfc8a98f' and coalesce(cover_url, '') = '';
update courses set syllabus_url = '/course-books/IgniteLab_1_Python_Starter_Syllabus.pdf' where id = '4dbf4953-0c41-597e-8ee2-8f89dfc8a98f' and coalesce(syllabus_url, '') = '';
update courses set guide_url = '/course-books/IgniteLab_1_Python_Starter_Guide.pdf' where id = '4dbf4953-0c41-597e-8ee2-8f89dfc8a98f' and coalesce(guide_url, '') = '';
update courses set congrats_card = coalesce(congrats_card, '{}'::jsonb) || jsonb_build_object('image_url', '/course-art/beginner/congrats.webp')
  where id = '4dbf4953-0c41-597e-8ee2-8f89dfc8a98f' and coalesce(congrats_card->>'image_url', '') = '';

-- Python for Data Analysis (Intermediate)
update courses set cover_url = '/course-art/intermediate/cover.webp' where id = '019f616f-5a66-5176-9969-38846c7629c7' and coalesce(cover_url, '') = '';
update courses set syllabus_url = '/course-books/IgniteLab_2_Python_for_Data_Analysis_Syllabus.pdf' where id = '019f616f-5a66-5176-9969-38846c7629c7' and coalesce(syllabus_url, '') = '';
update courses set guide_url = '/course-books/IgniteLab_2_Python_for_Data_Analysis_Guide.pdf' where id = '019f616f-5a66-5176-9969-38846c7629c7' and coalesce(guide_url, '') = '';
update courses set congrats_card = coalesce(congrats_card, '{}'::jsonb) || jsonb_build_object('image_url', '/course-art/intermediate/congrats.webp')
  where id = '019f616f-5a66-5176-9969-38846c7629c7' and coalesce(congrats_card->>'image_url', '') = '';

-- Olympiad Coding Puzzles (Expert)
update courses set cover_url = '/course-art/expert/cover.webp' where id = 'aceebcd4-58eb-526c-a83b-918ba6bdce43' and coalesce(cover_url, '') = '';
update courses set syllabus_url = '/course-books/IgniteLab_3_Olympiad_Coding_Puzzles_Syllabus.pdf' where id = 'aceebcd4-58eb-526c-a83b-918ba6bdce43' and coalesce(syllabus_url, '') = '';
update courses set guide_url = '/course-books/IgniteLab_3_Olympiad_Coding_Puzzles_Guide.pdf' where id = 'aceebcd4-58eb-526c-a83b-918ba6bdce43' and coalesce(guide_url, '') = '';
update courses set congrats_card = coalesce(congrats_card, '{}'::jsonb) || jsonb_build_object('image_url', '/course-art/expert/congrats.webp')
  where id = 'aceebcd4-58eb-526c-a83b-918ba6bdce43' and coalesce(congrats_card->>'image_url', '') = '';

-- Drone Coding (Beginner)
update courses set cover_url = '/course-art/drone/cover.webp' where id = 'f2b735d1-2391-5273-ab83-df26619d0aef' and coalesce(cover_url, '') = '';
update courses set syllabus_url = '/course-books/IgniteLab_4_Drone_Coding_Syllabus.pdf' where id = 'f2b735d1-2391-5273-ab83-df26619d0aef' and coalesce(syllabus_url, '') = '';
update courses set congrats_card = coalesce(congrats_card, '{}'::jsonb) || jsonb_build_object('image_url', '/course-art/drone/congrats.webp')
  where id = 'f2b735d1-2391-5273-ab83-df26619d0aef' and coalesce(congrats_card->>'image_url', '') = '';

-- Industrial Robot Programming
update courses set cover_url = '/course-art/robot_industrial/cover.webp' where id = 'c1ae2dcf-5b5b-5a2e-9e72-0f6bbc7b57e0' and coalesce(cover_url, '') = '';
update courses set syllabus_url = '/course-books/IgniteLab_5_Industrial_Robot_Programming_Syllabus.pdf' where id = 'c1ae2dcf-5b5b-5a2e-9e72-0f6bbc7b57e0' and coalesce(syllabus_url, '') = '';
update courses set congrats_card = coalesce(congrats_card, '{}'::jsonb) || jsonb_build_object('image_url', '/course-art/robot_industrial/congrats.webp')
  where id = 'c1ae2dcf-5b5b-5a2e-9e72-0f6bbc7b57e0' and coalesce(congrats_card->>'image_url', '') = '';

-- Industrial Drone Programming
update courses set cover_url = '/course-art/drone_industrial/cover.webp' where id = 'c82d680a-c439-5f6a-a2aa-a01de455b3e0' and coalesce(cover_url, '') = '';
update courses set syllabus_url = '/course-books/IgniteLab_6_Industrial_Drone_Programming_Syllabus.pdf' where id = 'c82d680a-c439-5f6a-a2aa-a01de455b3e0' and coalesce(syllabus_url, '') = '';
update courses set congrats_card = coalesce(congrats_card, '{}'::jsonb) || jsonb_build_object('image_url', '/course-art/drone_industrial/congrats.webp')
  where id = 'c82d680a-c439-5f6a-a2aa-a01de455b3e0' and coalesce(congrats_card->>'image_url', '') = '';

commit;
