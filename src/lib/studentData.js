// Course + progress data shared by the student pages (home, courses, course
// page, profile), so every page counts progress the same way: a course is
// its modules in order, a module is its tasks in order, and a task is done
// once the student has a passed submission for it.
import { supabase } from "./supabase";

const COURSE_SELECT = `
  id, title, description, is_free, certificate_enabled, created_at,
  course_modules!course_modules_course_id_fkey (
    *,
    module_tasks!module_tasks_module_id_fkey (
      task_id, task_order,
      tasks!module_tasks_task_id_fkey ( id, title, language, points_value )
    )
  )
`;

export const MODULE_TYPES = {
  live: { label: "Live session", tone: "danger" },
  classwork: { label: "Classwork", tone: "info" },
  homework: { label: "Homework", tone: "warn" },
  boss: { label: "Boss exam", tone: "violet" },
};

/** Shape one course row: modules sorted, tasks sorted, progress counted. */
export function shapeCourse(row, passed) {
  const modules = (row.course_modules || [])
    .slice()
    .sort((a, b) => (a.module_order ?? 0) - (b.module_order ?? 0))
    .map((m) => {
      const tasks = (m.module_tasks || [])
        .slice()
        .sort((a, b) => (a.task_order ?? 0) - (b.task_order ?? 0))
        .map((mt) => mt.tasks)
        .filter(Boolean);
      const done = tasks.filter((t) => passed.has(t.id)).length;
      return { ...m, tasks, done, total: tasks.length };
    });
  const total = modules.reduce((s, m) => s + m.total, 0);
  const done = modules.reduce((s, m) => s + m.done, 0);
  return {
    ...row,
    modules,
    total,
    done,
    pct: total ? Math.round((done / total) * 100) : 0,
    points: modules.reduce((s, m) => s + (m.points_value || 0), 0),
  };
}

/** Task ids the user has passed. */
export async function loadPassed(userId) {
  const { data, error } = await supabase
    .from("submissions")
    .select("task_id")
    .eq("user_id", userId)
    .eq("passed", true);
  return { passed: new Set((data || []).map((s) => s.task_id)), error };
}

/**
 * All courses with the user's progress and enrollment.
 * Returns { courses, enrolled:Set, passed:Set, error }.
 */
export async function loadCourses(userId) {
  const [c, e, p] = await Promise.all([
    supabase.from("courses").select(COURSE_SELECT).order("created_at"),
    supabase.from("course_enrollments").select("course_id").eq("user_id", userId),
    loadPassed(userId),
  ]);
  const passed = p.passed;
  return {
    courses: (c.data || []).map((row) => shapeCourse(row, passed)),
    enrolled: new Set((e.data || []).map((r) => r.course_id)),
    passed,
    error: c.error || e.error || p.error || null,
  };
}

/** One course with progress, or { course: null } if it doesn't exist. */
export async function loadCourse(courseId, userId) {
  const [c, p] = await Promise.all([
    supabase.from("courses").select(COURSE_SELECT).eq("id", courseId).maybeSingle(),
    loadPassed(userId),
  ]);
  return {
    course: c.data ? shapeCourse(c.data, p.passed) : null,
    passed: p.passed,
    error: c.error || p.error || null,
  };
}

/**
 * Whether a student can open a module, and why not.
 * status: "done" | "open" | "paid" (needs a plan) | "locked" (finish earlier work)
 * Staff can open everything.
 */
export function moduleState(course, index, { isStudent, isFree }) {
  const mod = course.modules[index];
  if (mod.total > 0 && mod.done === mod.total) return { status: "done" };
  if (!isStudent || course.is_free) return { status: "open" };
  if (mod.is_free === true) return { status: "open" };
  if (mod.is_free === false && isFree) return { status: "paid", reason: "Included with a paid plan" };
  if (mod.module_type === "boss") {
    const before = course.modules.slice(0, index);
    const ready = before.every((m) => m.total === 0 || m.done === m.total);
    return ready ? { status: "open" } : { status: "locked", reason: "Finish every earlier module to unlock" };
  }
  // Other modules open once the one before them has been started.
  const prev = course.modules[index - 1];
  if (!prev || prev.total === 0 || prev.done > 0) return { status: "open" };
  return { status: "locked", reason: `Start "${prev.title}" to unlock` };
}

/** First unfinished task the student can open in a course, or null. */
export function nextTask(course, ctx) {
  for (let i = 0; i < course.modules.length; i++) {
    const mod = course.modules[i];
    if (mod.module_type === "live") continue;
    const st = moduleState(course, i, ctx).status;
    if (st !== "open") continue;
    const task = mod.tasks.find((t) => !ctx.passed.has(t.id));
    if (task) return { task, module: mod };
  }
  return null;
}
