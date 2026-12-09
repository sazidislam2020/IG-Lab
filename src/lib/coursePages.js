// Course landing pages: data for /course/<id>, the landing page's course cards, the student course page's
// header, the enroll celebration and the Learning Engine's course books (migration 0033).
import { supabase } from "./supabase";

/** Published courses (signed in or not). One course when id is given; [] if it isn't published. */
export async function loadPublicCourses(id = null) {
  const { data, error } = await supabase.rpc("public_courses", id ? { p_id: id } : {});
  return { courses: Array.isArray(data) ? data : [], error };
}

/** The page fields of any course a signed-in person can read (published or not). */
export async function loadCoursePage(id) {
  const { data, error } = await supabase
    .from("courses")
    .select("id, title, description, tagline, level, audience, cover_url, accent, outcomes, weeks, published, book_url, guide_url, syllabus_url, teacher_card, congrats_card, welcome_features, is_free, certificate_enabled, beta")
    .eq("id", id)
    .maybeSingle();
  return { page: data, error };
}

/**
 * Modules grouped by week, when the titles say "Week N…"; otherwise one group per module.
 * modules: [{ title, module_type, is_free, tasks (number or array), points_value }]
 */
export function weekOutline(modules = []) {
  const sorted = [...modules].sort((a, b) => (a.module_order ?? 0) - (b.module_order ?? 0));
  const count = (m) => (Array.isArray(m.tasks) ? m.tasks.length : Number(m.tasks) || 0);
  const byWeek = sorted.every((m) => /^Week \d+/.test(m.title));
  if (!byWeek) {
    return sorted.map((m, i) => ({
      key: i, n: null, title: m.title, live: m.module_type === "live", tasks: count(m),
      boss: m.module_type === "boss", free: !!m.is_free,
    }));
  }
  const weeks = new Map();
  for (const m of sorted) {
    const n = Number(/^Week (\d+)/.exec(m.title)[1]);
    const title = m.title.replace(/^Week \d+( live class| boss)?:\s*/, "");
    const w = weeks.get(n) || { key: n, n, title, live: false, tasks: 0, boss: false, free: true };
    if (m.module_type === "live") w.live = true;
    else { w.tasks += count(m); w.title = title; }
    if (m.module_type === "boss") w.boss = true;
    w.free = w.free && !!m.is_free;
    weeks.set(n, w);
  }
  return [...weeks.values()];
}

/** Numbers for the course header. */
export function courseStats(course) {
  const mods = course.modules || [];
  const outline = weekOutline(mods);
  const tasks = mods.reduce((s, m) => s + (Array.isArray(m.tasks) ? m.tasks.length : Number(m.tasks) || 0), 0);
  const live = mods.some((m) => m.module_type === "live");
  const freeWeeks = outline.filter((w) => w.free && w.n).length;
  return { weeks: course.weeks || (outline[0]?.n ? outline.length : null), tasks, live, freeWeeks, outline };
}

const DEFAULT_ICONS = ["unlock", "video", "book", "list", "user", "bolt", "award"];
export const GIFT_ICONS = ["unlock", "video", "book", "list", "user", "bolt", "award", "play", "code", "chart", "users", "check"];

/**
 * The free features revealed one by one after enrolling: the admin's list if set, otherwise made from the course.
 * Returns [{ icon, title, text }]. n formats numbers (Bangla digits in Bangla).
 */
export function courseGifts(course, page, t, n = String) {
  const custom = (page?.welcome_features || []).filter((g) => g && g.title);
  if (custom.length) return custom.map((g) => ({ icon: GIFT_ICONS.includes(g.icon) ? g.icon : "check", title: g.title, text: g.text || "" }));
  const { live, freeWeeks } = courseStats(course);
  const gifts = [];
  if (course.is_free || page?.is_free) gifts.push({ icon: "unlock", title: t("course.gift_free_course"), text: t("course.gift_free_course_d") });
  else if (freeWeeks === 1) gifts.push({ icon: "unlock", title: t("course.gift_free_week_one"), text: t("course.gift_free_week_one_d") });
  else if (freeWeeks > 0) gifts.push({ icon: "unlock", title: t("course.gift_free_weeks", { n: n(freeWeeks) }), text: t("course.gift_free_weeks_d", { n: n(freeWeeks) }) });
  if (live) gifts.push({ icon: "video", title: t("course.gift_live"), text: t("course.gift_live_d") });
  if (page?.book_url) gifts.push({ icon: "book", title: t("course.gift_book"), text: t("course.gift_book_d") });
  if (page?.guide_url) gifts.push({ icon: "book", title: t("course.gift_guide"), text: t("course.gift_guide_d") });
  gifts.push({ icon: "list", title: t("course.gift_syllabus"), text: t("course.gift_syllabus_d") });
  if (page?.teacher_card?.name) gifts.push({ icon: "user", title: t("course.gift_teacher"), text: t("course.gift_teacher_d", { name: page.teacher_card.name }) });
  gifts.push({ icon: "bolt", title: t("course.gift_points"), text: t("course.gift_points_d") });
  if (page?.certificate_enabled !== false && course.certificate_enabled !== false) gifts.push({ icon: "award", title: t("course.gift_cert"), text: t("course.gift_cert_d") });
  return gifts.map((g, i) => ({ ...g, icon: g.icon || DEFAULT_ICONS[i % DEFAULT_ICONS.length] }));
}

/** Fill {name} and {course} in card text. */
export function fillCard(text, vars) {
  return String(text || "").replace(/\{(name|course)\}/g, (m, k) => vars[k] ?? m);
}

/** Open the uploaded syllabus, or make one from the course (title, outcomes, weeks) as a PDF download. */
export async function openSyllabus(course, page) {
  if (page?.syllabus_url) {
    window.open(page.syllabus_url, "_blank", "noopener");
    return;
  }
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  let y = M;
  const accent = /^#[0-9a-f]{6}$/i.test(page?.accent || "") ? page.accent : "#FF5A1F";
  const rgb = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16));
  const line = (text, size = 11, style = "normal", color = [40, 40, 46], gap = 4) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
    for (const l of doc.splitTextToSize(String(text), W - 2 * M)) {
      if (y > H - M) { doc.addPage(); y = M; }
      doc.text(l, M, y);
      y += size * 1.35;
    }
    y += gap;
  };

  doc.setFillColor(...rgb);
  doc.rect(0, 0, W, 8, "F");
  y += 10;
  line("IGNITE LAB  ·  COURSE SYLLABUS", 9, "bold", rgb, 6);
  line(course.title, 22, "bold", [17, 17, 20], 2);
  if (page?.tagline) line(page.tagline, 12, "normal", [90, 90, 100], 6);
  const facts = [page?.level && `${page.level} level`, page?.weeks && `${page.weeks} weeks`, page?.audience].filter(Boolean);
  if (facts.length) line(facts.join("   ·   "), 10, "normal", [90, 90, 100], 10);
  if (course.description) line(course.description, 11, "normal", [40, 40, 46], 12);

  const outcomes = page?.outcomes || [];
  if (outcomes.length) {
    line("Learning outcomes", 14, "bold", [17, 17, 20], 2);
    line("By the end of the course you will be able to:", 10, "normal", [90, 90, 100], 2);
    outcomes.forEach((o, i) => line(`${i + 1}.  ${o}`, 11, "normal", [40, 40, 46], 0));
    y += 12;
  }

  line("Week by week", 14, "bold", [17, 17, 20], 4);
  for (const w of weekOutline(course.modules || [])) {
    const head = w.n ? `Week ${w.n}: ${w.title}` : w.title;
    const bits = [w.live && "live online class", w.tasks && `${w.tasks} graded tasks`, w.boss && "boss challenge", w.free && "free"].filter(Boolean);
    line(head, 11.5, "bold", [17, 17, 20], 0);
    if (bits.length) line(bits.join("  ·  "), 9.5, "normal", [110, 110, 120], 6);
  }
  if (page?.teacher_card?.name) {
    y += 6;
    line("Teacher", 14, "bold", [17, 17, 20], 2);
    line([page.teacher_card.name, page.teacher_card.title].filter(Boolean).join(", "), 11, "normal", [40, 40, 46], 0);
  }
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 150);
  doc.text("ig-lab-phi.vercel.app", M, H - 24);
  doc.save(`${course.title.replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "")}-syllabus.pdf`);
}
