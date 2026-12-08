"""Check the course-book tasks and write the migration that adds the courses.

    python scripts/course-books/build.py            # run every check, then write SQL
    python scripts/course-books/build.py --offline  # reuse outputs saved in verified.json

What it checks, for every task:
  1. The answer-key solution runs and prints the expected output, the same
     way the grader compares (trimmed expected text found in trimmed output).
  2. The starter code alone does not pass.
"python" tasks run with the local Python. "python-data" (pandas) tasks run on
Judge0's "Python for ML 3.12" runner, the same one the app uses for them.
Tasks whose expected output is pandas table text take it from the real run.

Writes supabase/migrations/0034_course_books.sql (needs 0033_course_pages.sql first) and copies
the book PDFs to public/course-books/, where the Learning Engine reads them.
Also writes 0035_drone_course.sql for the Drone Coding course (drone.py), and 0037_industrial_courses.sql for
the two Industrial courses (robot_industrial.py, drone_industrial.py; their books come from robot-guide/ and
drone-industrial-guide/). The Drone Coding guide book is made by
drone-guide/build_guide.py straight into public/course-books/, so build that first.
"""
import json
import shutil
import os
import subprocess
import sys
import time
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from books import COURSES  # noqa: E402
from drone import DRONE  # noqa: E402
from robot_industrial import ROBOT_IND  # noqa: E402
from drone_industrial import DRONE_IND  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
MIGRATIONS = os.path.join(ROOT, "supabase", "migrations")
CACHE = os.path.join(HERE, "verified.json")
NS = uuid.UUID("6f1b8f5e-3c1a-4c55-9d2e-1a7c0b5e2b10")
DATA_RUNNER = "https://extra-ce.judge0.com"
DATA_LANG_ID = 31  # Python for ML (3.12.5): pandas 2.2.3, matplotlib 3.10

OFFLINE = "--offline" in sys.argv
cache = json.load(open(CACHE, encoding="utf-8")) if os.path.exists(CACHE) else {}


def uid(*parts):
    return str(uuid.uuid5(NS, "/".join(str(p) for p in parts)))


def run_local(code):
    r = subprocess.run([sys.executable, "-I", "-c", code], capture_output=True, text=True, timeout=30)
    return r.stdout if r.returncode == 0 else "Error: " + r.stderr.strip()


def run_judge0(code):
    body = json.dumps({"language_id": DATA_LANG_ID, "source_code": code})
    for attempt in range(4):
        try:
            p = subprocess.run(["curl", "-s", "-f", "-m", "60", "-X", "POST", "-H", "Content-Type: application/json",
                                "--data-binary", "@-", f"{DATA_RUNNER}/submissions?base64_encoded=false&wait=true"],
                               input=body, capture_output=True, text=True, check=True)
            r = json.loads(p.stdout)
            if r.get("status", {}).get("id") == 3:
                return r.get("stdout") or ""
            return "Error: " + (r.get("stderr") or r.get("compile_output") or r["status"]["description"])
        except Exception as e:  # rate limits: wait and retry
            if attempt == 3:
                raise
            time.sleep(3 + attempt * 3)


def run(code, language):
    key = language + "\0" + code
    if key in cache:
        return cache[key]
    if OFFLINE:
        sys.exit("Not in verified.json; run without --offline:\n" + code)
    out = run_judge0(code) if language == "python-data" else run_local(code)
    cache[key] = out
    return out


def passes(expected, output):
    """Same rule as grade_submission(): trimmed expected text inside trimmed output."""
    return not output.startswith("Error") and expected.strip() in output.strip()


problems = []
for course in COURSES + [DRONE, ROBOT_IND, DRONE_IND]:
    for w, week in enumerate(course["weeks"], start=1):
        for task in week["tasks"]:
            label = f'{course["key"]} week {w}: {task["title"]}'
            out = run(task["solution"], task["language"])
            if task["expected"] is None:
                task["expected"] = out.rstrip("\n")
                print(f"--- {label} (expected taken from the run)\n{task['expected']}")
            if not passes(task["expected"], out):
                problems.append(f"{label}: solution printed\n{out}\nexpected\n{task['expected']}")
            starter_out = run(task["starter"], task["language"])
            if passes(task["expected"], starter_out):
                problems.append(f"{label}: the starter code already passes")

json.dump(cache, open(CACHE, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
if problems:
    print("\nPROBLEMS:\n" + "\n\n".join(problems))
    sys.exit(1)


# ---------------------------------------------------------------------------
# SQL
# ---------------------------------------------------------------------------
def q(s):
    return "null" if s is None else "'" + str(s).replace("'", "''") + "'"


def b(v):
    return "true" if v else "false"


FREE_WEEKS = 2  # weeks 1 and 2 are free, as the books suggest
HEADER_0034 = [
    "-- 0034: the three course books as courses (generated by scripts/course-books/build.py; edit books.py",
    "-- and re-run it instead of editing this file).",
    "--",
    "--   Python Starter (Beginner), Python for Data Analysis (Intermediate),",
    "--   Olympiad Coding Puzzles (Expert).",
    "--",
    "-- Each course is 8 weeks. Every week has a live module (the weekly online class: a teacher schedules",
    "-- the session on it from Create class, or all 8 weeks at once with \"Repeat weekly\") and a classwork",
    "-- module with that chapter's graded tasks. Week 8 is the boss module. Weeks 1 and 2 are free.",
    "-- Every solution was run and checked against its expected output by build.py.",
    "--",
    "-- Tasks with language 'python-data' (pandas) need the execute-code and submit-task functions",
    "-- redeployed with the python-data runner (supabase/functions/_shared/judge0.ts).",
    "--",
    "-- Each course also gets its landing page (0033): tagline, level, outcomes, a welcome card, and its book PDF",
    "-- (served from public/course-books/), and is published on the landing page.",
    "--",
    "-- Safe to run twice: fixed ids and \"on conflict do nothing\", so it never overwrites edits made in",
    "-- Admin -> Courses. One exception: a course row made by an earlier version of this file, whose page is still",
    "-- empty (no tagline, no book), gets its page filled in and is published.",
    "",
]
HEADER_0035 = [
    "-- 0035: the Drone Coding course (generated by scripts/course-books/build.py from drone.py; edit drone.py",
    "-- and re-run it instead of editing this file). Needs 0033_course_pages.sql first.",
    "--",
    "-- 8 weeks for class 6 to 8. Every week has a live module (the weekly online class, where the class flies",
    "-- that week's drone lab mission together; schedule all 8 at once with \"Repeat weekly\") and a classwork",
    "-- module with three graded Python tasks. Week 8 is the boss module. Weeks 1 and 2 are free.",
    "-- Every solution was run and checked against its expected output by build.py. The tasks are plain Python",
    "-- (no pandas), so they run on the normal runner.",
    "--",
    "-- The course gets its landing page (tagline, level, outcomes) and its guide book PDF",
    "-- (/course-books/IgniteLab_4_Drone_Coding_Guide.pdf, the enrolled students' gift), and is published on",
    "-- the landing page as the 4th course.",
    "--",
    "-- Safe to run twice: fixed ids and \"on conflict do nothing\", so it never overwrites edits made in",
    "-- Admin -> Courses.",
    "",
]


def first_tasks(week):
    """The week's tasks as its first migration made them: tasks added later (added=36) come in their own file."""
    return [t for t in week["tasks"] if not t.get("added")]


def week_texts(course, week, tasks, extra=False):
    """The live module's description, the classwork module's description and its points, for these tasks.
    extra=True adds the week's extra lab challenge (extra_note) to the live class text."""
    minutes = week.get("live_minutes", course["live_minutes"])
    topics = ", ".join(t[0].lower() + t[1:] if not t[:2].isupper() else t for t in week["topics"])
    note = " ".join(n for n in (week.get("live_note"), week.get("extra_note") if extra else None) if n)
    live_desc = (f"Weekly online class, {minutes} minutes. {week['tagline']} "
                 f"We cover {topics}. " + (note + " " if note else "")
                 + "Bring your questions, then start this week's tasks.")
    points = sum(t["points"] for t in tasks)
    work_desc = (f"{week['tagline']} In this chapter: " + "; ".join(week["topics"]) + ". "
                 f"{len(tasks)} graded tasks, {points} points.")
    return live_desc, work_desc, points


def write(out_name, courses, header):
    lines = header + ["begin;", ""]
    totals = []
    for course in courses:
        ck = course["key"]
        cid = uid(ck, "course")
        lines.append(f"-- {course['title']} " + "-" * max(3, 96 - len(course["title"])))
        pg = course["page"]
        # Empty: the app shows its own welcome card in the student's language (English or Bangla) until a super
        # admin writes one in Admin -> Courses -> Course page and items.
        congrats = {}
        os.makedirs(os.path.join(ROOT, "public", "course-books"), exist_ok=True)
        if pg.get("book"):
            # the course book: public, read free in the Learning Engine
            book_url = "/course-books/" + pg["book"]
            lines.append("insert into courses (id, title, description, is_free, certificate_enabled, tagline, level, "
                         "audience, accent, outcomes, weeks, published, landing_order, book_url, congrats_card) values")
            lines.append(f"  ({q(cid)}, {q(course['title'])}, {q(course['description'])}, false, true, "
                         f"{q(pg['tagline'])}, {q(pg['level'])}, {q(pg['audience'])}, {q(pg['accent'])}, "
                         f"{q(json.dumps(pg['outcomes']))}::jsonb, {len(course['weeks'])}, true, {pg['order']}, "
                         f"{q(book_url)}, {q(json.dumps(congrats))}::jsonb)")
            src = os.path.join(os.path.dirname(ROOT), "Courses", pg["book"])
            shutil.copyfile(src, os.path.join(ROOT, "public", "course-books", pg["book"]))
            # A course row made by an earlier version of this file has no page yet: fill it in, but only while the
            # page is still untouched (no tagline, no book), so edits made in Admin -> Courses are never overwritten.
            lines.append("on conflict (id) do update set tagline = excluded.tagline, level = excluded.level, "
                         "audience = excluded.audience, accent = excluded.accent, outcomes = excluded.outcomes, "
                         "weeks = excluded.weeks, published = excluded.published, landing_order = excluded.landing_order, "
                         "book_url = excluded.book_url")
            lines.append("  where courses.tagline = '' and courses.book_url is null;")
        else:
            # the guide book: the enrolled students' gift (made by drone-guide/build_guide.py)
            guide_url = "/course-books/" + pg["guide"]
            if not os.path.exists(os.path.join(ROOT, "public", "course-books", pg["guide"])):
                sys.exit(f"Missing public/course-books/{pg['guide']}: run drone-guide/build_guide.py first")
            lines.append("insert into courses (id, title, description, is_free, certificate_enabled, tagline, level, "
                         "audience, accent, outcomes, weeks, published, landing_order, guide_url, congrats_card) values")
            lines.append(f"  ({q(cid)}, {q(course['title'])}, {q(course['description'])}, false, true, "
                         f"{q(pg['tagline'])}, {q(pg['level'])}, {q(pg['audience'])}, {q(pg['accent'])}, "
                         f"{q(json.dumps(pg['outcomes']))}::jsonb, {len(course['weeks'])}, {b(course.get('published', True))}, "
                         f"{pg['order']}, {q(guide_url)}, {q(json.dumps(congrats))}::jsonb)")
            lines.append("on conflict (id) do nothing;")
        lines.append("")
        order = 0
        prev_level = None
        ntasks = 0
        for w, week in enumerate(course["weeks"], start=1):
            free = w <= course.get("free_weeks", FREE_WEEKS)
            boss = week.get("boss", False)
            tasks = first_tasks(week)
            live_desc, work_desc, points = week_texts(course, week, tasks)
            work_type = "boss" if boss else "classwork"
            work_title = f"Week {w} boss: {week['title']}" if boss else f"Week {w}: {week['title']}"

            live_id, work_id, level_id = uid(ck, w, "live"), uid(ck, w, "work"), uid(ck, w, "level")
            lines.append(f"-- Week {w}: {week['title']}")
            lines.append("insert into course_modules (id, course_id, module_type, title, description, module_order, "
                         "points_value, is_free) values")
            lines.append(f"  ({q(live_id)}, {q(cid)}, 'live', {q(f'Week {w} live class: ' + week['title'])}, "
                         f"{q(live_desc)}, {order}, 0, {b(free)}),")
            lines.append(f"  ({q(work_id)}, {q(cid)}, {q(work_type)}, {q(work_title)}, {q(work_desc)}, {order + 1}, "
                         f"{points}, {b(free)})")
            lines.append("on conflict (id) do nothing;")
            order += 2
            lines.append("insert into levels (id, course_id, level_number, title, unlock_after_level_id, is_boss, "
                         "points_value) values")
            lines.append(f"  ({q(level_id)}, {q(cid)}, {w}, {q(week['title'])}, {q(prev_level)}, {b(boss)}, {points})")
            lines.append("on conflict (id) do nothing;")
            prev_level = level_id
            lines.append("insert into tasks (id, level_id, title, prompt, language, starter_code, expected_output, "
                         "points_value) values")
            rows = []
            for i, t in enumerate(tasks):
                rows.append(f"  ({q(uid(ck, w, 'task', i))}, {q(level_id)}, {q(t['title'])}, {q(t['prompt'])}, "
                            f"{q(t['language'])}, {q(t['starter'])}, {q(t['expected'])}, {t['points']})")
            lines.append(",\n".join(rows))
            lines.append("on conflict (id) do nothing;")
            lines.append("insert into module_tasks (module_id, task_id, task_order) values")
            lines.append(",\n".join(f"  ({q(work_id)}, {q(uid(ck, w, 'task', i))}, {i})"
                                    for i in range(len(tasks))))
            lines.append("on conflict (module_id, task_id) do nothing;")
            lines.append("")
            ntasks += len(tasks)
        totals.append(f"{course['title']}: {len(course['weeks']) * 2} modules, {ntasks} tasks")

    lines.append("commit;")
    out = os.path.join(MIGRATIONS, out_name)
    open(out, "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
    print("\n".join(totals))
    print("Wrote", os.path.relpath(out, ROOT))


HEADER_0036 = [
    "-- 0036: pick and drop in the Drone Coding course (generated by scripts/course-books/build.py from drone.py;",
    "-- edit drone.py and re-run it instead of editing this file). Needs 0035_drone_course.sql first.",
    "--",
    "-- The drone lab gained pick(), drop() and holding(), and two extra missions: Mission 9, Pick and place, and",
    "-- Mission 10, Sort the boxes. This adds a graded task for each to the course:",
    "--   Week 6 (Coordinates and delivery): Pick-up plan, 30 points.",
    "--   Week 8 boss (Functions and the final course): Sorting plan, 40 points.",
    "-- and brings the week's points, the module texts and the course description up to date.",
    "--",
    "-- Safe to run twice. New rows use fixed ids and \"on conflict do nothing\". Every update only changes a",
    "-- row that still holds exactly what 0035 wrote, so edits made in Admin -> Courses are never overwritten.",
    "",
]


HEADER_0037 = [
    "-- 0037: the two Industrial courses (generated by scripts/course-books/build.py from robot_industrial.py and",
    "-- drone_industrial.py; edit those and re-run it instead of editing this file). Needs 0033_course_pages.sql.",
    "--",
    "--   Industrial Robot Programming (landing order 5) and Industrial Drone Programming (landing order 6),",
    "--   for class 9 to 12 and university students, 8 weeks each, one live class and graded tasks a week.",
    "--   Only week 1 is free. Every solution was run and checked against its expected output by build.py.",
    "--",
    "-- Both are added UNPUBLISHED: their lab missions need the arm's and the drone's Industrial modes",
    "-- (docs/PRO_TRACK_PLAN.md, section 8). They are sold separately from the plans; until the course purchase",
    "-- exists (section 6.3), publish only after that is built. Publish in Admin -> Courses.",
    "-- Guide books: /course-books/IgniteLab_5_Industrial_Robot_Programming_Guide.pdf and",
    "-- /course-books/IgniteLab_6_Industrial_Drone_Programming_Guide.pdf (made by robot-guide/ and",
    "-- drone-industrial-guide/build_guide.py first).",
    "--",
    "-- Safe to run twice: fixed ids and \"on conflict do nothing\".",
    "",
]


def write_added(out_name, course, mark, header):
    """Tasks marked added=<mark> in a course that already went live: insert them, then move the texts and
    points that count them on, each guarded by its old value."""
    ck = course["key"]
    cid = uid(ck, "course")
    lines = header + ["begin;", ""]
    if course.get("description_%d" % mark):
        lines.append("-- Course description and outcomes")
        lines.append(f"update courses set description = {q(course['description_%d' % mark])}")
        lines.append(f"  where id = {q(cid)} and description = {q(course['description'])};")
        old = course["page"]["outcomes"]
        new = list(old)
        new.insert(new.index(course["outcomes_%d_after" % mark]) + 1, course["outcome_%d" % mark])
        lines.append(f"update courses set outcomes = {q(json.dumps(new))}::jsonb")
        lines.append(f"  where id = {q(cid)} and outcomes = {q(json.dumps(old))}::jsonb;")
        lines.append("")
    n = 0
    for w, week in enumerate(course["weeks"], start=1):
        new = [(i, t) for i, t in enumerate(week["tasks"]) if t.get("added") == mark]
        if not new:
            continue
        before = first_tasks(week)
        old_live, old_work, old_points = week_texts(course, week, before)
        new_live, new_work, new_points = week_texts(course, week, week["tasks"], extra=bool(week.get("extra_note")))
        live_id, work_id, level_id = uid(ck, w, "live"), uid(ck, w, "work"), uid(ck, w, "level")
        lines.append(f"-- Week {w}: {week['title']}")
        lines.append("insert into tasks (id, level_id, title, prompt, language, starter_code, expected_output, "
                     "points_value) values")
        lines.append(",\n".join(f"  ({q(uid(ck, w, 'task', i))}, {q(level_id)}, {q(t['title'])}, {q(t['prompt'])}, "
                                f"{q(t['language'])}, {q(t['starter'])}, {q(t['expected'])}, {t['points']})"
                                for i, t in new))
        lines.append("on conflict (id) do nothing;")
        lines.append("insert into module_tasks (module_id, task_id, task_order) values")
        lines.append(",\n".join(f"  ({q(work_id)}, {q(uid(ck, w, 'task', i))}, {i})" for i, t in new))
        lines.append("on conflict (module_id, task_id) do nothing;")
        lines.append(f"update levels set points_value = {new_points}")
        lines.append(f"  where id = {q(level_id)} and points_value = {old_points};")
        lines.append(f"update course_modules set points_value = {new_points}")
        lines.append(f"  where id = {q(work_id)} and points_value = {old_points};")
        lines.append(f"update course_modules set description = {q(new_work)}")
        lines.append(f"  where id = {q(work_id)} and description = {q(old_work)};")
        if new_live != old_live:
            lines.append(f"update course_modules set description = {q(new_live)}")
            lines.append(f"  where id = {q(live_id)} and description = {q(old_live)};")
        lines.append("")
        n += len(new)
    lines.append("commit;")
    out = os.path.join(MIGRATIONS, out_name)
    open(out, "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
    print(f"{course['title']}: {n} tasks added")
    print("Wrote", os.path.relpath(out, ROOT))


print("\nAll solutions pass and no starter passes.")
write("0034_course_books.sql", COURSES, HEADER_0034)
write("0035_drone_course.sql", [DRONE], HEADER_0035)
write_added("0036_drone_pick_drop.sql", DRONE, 36, HEADER_0036)
write("0037_industrial_courses.sql", [ROBOT_IND, DRONE_IND], HEADER_0037)
