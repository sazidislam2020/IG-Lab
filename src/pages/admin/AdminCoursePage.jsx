// Super admin: a course's landing page (/course/<id>) and the items that come with it: course book, guide book,
// syllabus PDF, teacher card, congratulation card and the free features shown after enrolling. Files go to the
// public "course-files" bucket (migration 0033). Admin pages are English only.
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { courseGifts, GIFT_ICONS } from "../../lib/coursePages";
import { useLang } from "../../i18n/LanguageContext";
import Icon from "../../components/Icon";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton, Switch, Field, useToast } from "../../components/admin/ui";
import { CourseCard, CongratsCard, TeacherCard } from "../../components/course/CourseBits";
import EnrollCelebration from "../../components/course/EnrollCelebration";

const BUCKET = "course-files";
const MAX_MB = 25;
const PAGE_FIELDS = "id, title, description, is_free, certificate_enabled, tagline, level, audience, cover_url, accent, outcomes, weeks, published, landing_order, book_url, guide_url, syllabus_url, teacher_card, congrats_card, welcome_features, beta";

const blank = (c) => ({
  tagline: c.tagline || "",
  level: c.level || "",
  audience: c.audience || "",
  cover_url: c.cover_url || "",
  accent: /^#[0-9a-f]{6}$/i.test(c.accent || "") ? c.accent : "#FF5A1F",
  outcomes: Array.isArray(c.outcomes) ? c.outcomes : [],
  weeks: c.weeks ?? "",
  published: !!c.published,
  beta: !!c.beta,
  landing_order: c.landing_order ?? 0,
  book_url: c.book_url || "",
  guide_url: c.guide_url || "",
  syllabus_url: c.syllabus_url || "",
  teacher_card: { name: "", title: "", bio: "", photo_url: "", ...(c.teacher_card || {}) },
  congrats_card: { title: "", message: "", signed_by: "", image_url: "", ...(c.congrats_card || {}) },
  welcome_features: Array.isArray(c.welcome_features) ? c.welcome_features : [],
});

/** Strip empty strings out of a card so the page falls back to its defaults. */
const tidy = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => String(v ?? "").trim()).map(([k, v]) => [k, String(v).trim()]));

export default function AdminCoursePage() {
  const { courseId } = useParams();
  const { t } = useLang();
  const [toastNode, toast] = useToast();
  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [v, setV] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(null);
  const [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [{ data: c, error }, { data: mods }] = await Promise.all([
        supabase.from("courses").select(PAGE_FIELDS).eq("id", courseId).maybeSingle(),
        supabase.from("course_modules").select("id, title, module_type, is_free, module_order, description, points_value, module_tasks(id)").eq("course_id", courseId).order("module_order"),
      ]);
      if (!alive) return;
      if (error) toast("Could not load the course: " + error.message, "error");
      setCourse(c || null);
      setModules((mods || []).map((m) => ({ ...m, tasks: m.module_tasks?.length || 0 })));
      if (c) { const b = blank(c); setV(b); setSaved(JSON.stringify(b)); }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [courseId, toast]);

  const dirty = v && JSON.stringify(v) !== saved;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (k, val) => setV((p) => ({ ...p, [k]: val }));
  const setIn = (k, sub, val) => setV((p) => ({ ...p, [k]: { ...p[k], [sub]: val } }));

  // What the public page and preview will show, from the form as it stands.
  const draft = useMemo(() => {
    if (!course || !v) return null;
    return {
      ...course, ...v, modules,
      weeks: v.weeks === "" ? null : Number(v.weeks),
      outcomes: v.outcomes.map((o) => o.trim()).filter(Boolean),
      teacher_card: tidy(v.teacher_card),
      congrats_card: tidy(v.congrats_card),
      welcome_features: v.welcome_features.filter((g) => g.title?.trim()),
    };
  }, [course, v, modules]);

  async function upload(file, onUrl, kind) {
    if (!file) return;
    const okTypes = kind === "pdf" ? ["application/pdf"] : ["image/png", "image/jpeg", "image/webp"];
    if (!okTypes.includes(file.type)) { toast(kind === "pdf" ? "Choose a PDF file." : "Choose a PNG, JPEG or WebP image.", "error"); return; }
    if (file.size > MAX_MB * 1024 * 1024) { toast(`The file is over ${MAX_MB} MB.`, "error"); return; }
    setUploading(kind + file.name);
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");
    const path = `${courseId}/${Date.now()}-${safe}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    setUploading(null);
    if (error) { toast("Upload failed: " + error.message, "error"); return; }
    onUrl(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
    toast("Uploaded. Save to keep it.");
  }

  async function save() {
    if (!draft) return;
    if (draft.published && !draft.tagline && !draft.description) {
      toast("Add a tagline or a description before publishing.", "error");
      return;
    }
    setSaving(true);
    const patch = {
      tagline: v.tagline.trim(), level: v.level.trim(), audience: v.audience.trim(),
      cover_url: v.cover_url.trim() || null, accent: v.accent,
      outcomes: draft.outcomes, weeks: draft.weeks, published: v.published, beta: v.beta,
      landing_order: Number(v.landing_order) || 0,
      book_url: v.book_url.trim() || null, guide_url: v.guide_url.trim() || null, syllabus_url: v.syllabus_url.trim() || null,
      teacher_card: draft.teacher_card, congrats_card: draft.congrats_card,
      welcome_features: draft.welcome_features.map((g) => tidy({ icon: g.icon, title: g.title, text: g.text })),
    };
    const { data, error } = await supabase.from("courses").update(patch).eq("id", courseId).select("id");
    setSaving(false);
    if (error || !data?.length) {
      toast(error ? "Could not save: " + error.message : "Not saved. Only a super admin can change course pages.", "error");
      return;
    }
    setSaved(JSON.stringify(v));
    toast(v.published ? "Saved. The page is live." : "Saved as a draft.");
  }

  if (loading) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <Skeleton height={28} width="40%" /><Skeleton height={200} /><Skeleton height={200} />
      </div>
    );
  }
  if (!course || !v) {
    return <EmptyState title="Course not found" action={<Button to="/admin/courses">Back to courses</Button>}>It may have been deleted.</EmptyState>;
  }

  const fileRow = (key, label, help, kind = "pdf") => (
    <Field label={label} help={help}>
      {(id) => (
        <div className="acp-file">
          <input id={id} className="adm-input" value={v[key]} onChange={(e) => set(key, e.target.value)} placeholder={kind === "pdf" ? "https://… or upload a PDF" : "https://… or upload an image"} />
          <label className="adm-btn adm-btn-secondary acp-upload">
            <Icon name="upload" size={15} /> {uploading?.startsWith(kind) ? "Uploading…" : "Upload"}
            <input type="file" accept={kind === "pdf" ? "application/pdf" : "image/png,image/jpeg,image/webp"} className="sr-only"
              disabled={!!uploading} onChange={(e) => { upload(e.target.files?.[0], (url) => set(key, url), kind); e.target.value = ""; }} />
          </label>
          {v[key] && <a className="adm-btn adm-btn-ghost" href={v[key]} target="_blank" rel="noopener noreferrer">Open</a>}
          {v[key] && <Button variant="ghost" onClick={() => set(key, "")}>Clear</Button>}
        </div>
      )}
    </Field>
  );

  const gifts = v.welcome_features;
  // Functional updates: each change starts from the latest list, not the one this render saw.
  const editGifts = (fn) => setV((p) => ({ ...p, welcome_features: fn(p.welcome_features) }));
  const setGift = (i, k, val) => editGifts((a) => a.map((g, j) => (j === i ? { ...g, [k]: val } : g)));
  const moveGift = (i, d) => editGifts((a) => { const b = [...a]; [b[i], b[i + d]] = [b[i + d], b[i]]; return b; });

  return (
    <div className="acp">
      <style>{ACP_CSS}</style>
      <nav className="acp-crumbs" aria-label="Breadcrumb">
        <Link to="/admin/courses">Courses</Link> <span aria-hidden="true">/</span>
        <Link to={`/admin/courses?course=${course.id}`}>{course.title}</Link> <span aria-hidden="true">/</span>
        <span aria-current="page">Course page</span>
      </nav>
      <PageHeader
        title="Course page"
        description={`What everyone sees at /course/… for "${course.title}", and what students get when they enroll.`}
        actions={
          <>
            <Badge tone={v.published ? "success" : "neutral"}>{v.published ? "Published" : "Draft"}</Badge>
            <Button onClick={() => setPreview(true)}>Preview enrolling</Button>
            <Button to={`/course/${course.id}`} target="_blank">Open page</Button>
            <Button variant="primary" onClick={save} disabled={saving || !dirty}>{saving ? "Saving…" : dirty ? "Save" : "Saved"}</Button>
          </>
        }
      />

      <div className="acp-cols">
        <div className="acp-main">
          <Panel title="Page">
            <div className="adm-field">
              <Switch checked={v.published} onChange={(on) => set("published", on)} label="Published: show the page and a card on the home page" />
            </div>
            <div className="adm-field">
              <Switch checked={v.beta} onChange={(on) => set("beta", on)} label="Beta: some lab missions are still being built. Shows a Beta badge and a Report a problem button" />
            </div>
            <Field label="Tagline" help="One line under the title.">
              {(id) => <input id={id} className="adm-input" maxLength={160} value={v.tagline} onChange={(e) => set("tagline", e.target.value)} />}
            </Field>
            <div className="acp-row">
              <Field label="Level">
                {(id) => <input id={id} className="adm-input" maxLength={40} value={v.level} onChange={(e) => set("level", e.target.value)} placeholder="Beginner" />}
              </Field>
              <Field label="Weeks">
                {(id) => <input id={id} className="adm-input" type="number" min={1} max={52} value={v.weeks} onChange={(e) => set("weeks", e.target.value)} />}
              </Field>
              <Field label="Order on home page" help="Lower comes first.">
                {(id) => <input id={id} className="adm-input" type="number" value={v.landing_order} onChange={(e) => set("landing_order", e.target.value)} />}
              </Field>
              <Field label="Colour">
                {(id) => <input id={id} className="acp-color" type="color" value={v.accent} onChange={(e) => set("accent", e.target.value)} />}
              </Field>
            </div>
            <Field label="Who it's for">
              {(id) => <input id={id} className="adm-input" maxLength={200} value={v.audience} onChange={(e) => set("audience", e.target.value)} placeholder="Ages 10 to 14, no coding needed" />}
            </Field>
            {fileRow("cover_url", "Cover picture", "Optional. 16:9 works best. Without one, a cover is drawn in the course colour.", "img")}
            <p className="adm-help">The description comes from the course details. <Link className="adm-link" to={`/admin/courses?course=${course.id}`}>Edit it there</Link>.</p>
          </Panel>

          <Panel title="Learning outcomes" action={<Button variant="ghost" onClick={() => setV((p) => ({ ...p, outcomes: [...p.outcomes, ""] }))}><Icon name="plus" size={14} /> Add</Button>}>
            {v.outcomes.length === 0 && <p className="adm-help">No outcomes yet. They show on the page and in the syllabus PDF.</p>}
            <ol className="acp-list">
              {v.outcomes.map((o, i) => (
                <li key={i}>
                  <input className="adm-input" aria-label={`Outcome ${i + 1}`} value={o} maxLength={200}
                    onChange={(e) => { const val = e.target.value; setV((p) => ({ ...p, outcomes: p.outcomes.map((x, j) => (j === i ? val : x)) })); }} />
                  <Button variant="ghost" aria-label={`Remove outcome ${i + 1}`} onClick={() => setV((p) => ({ ...p, outcomes: p.outcomes.filter((_, j) => j !== i) }))}><Icon name="x" size={14} /></Button>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Items for students">
            {fileRow("book_url", "Course book (PDF)", "Free for everyone to read in the Learning Engine.")}
            {fileRow("guide_url", "1. Guide book (PDF)", "Only enrolled students see it.")}
            {fileRow("syllabus_url", "4. Syllabus with learning outcomes (PDF)", "Optional. Without one, a syllabus PDF is made from the outcomes and weeks.")}
          </Panel>

          <Panel title="3. Teacher's profile card">
            <div className="acp-row">
              <Field label="Name">{(id) => <input id={id} className="adm-input" maxLength={80} value={v.teacher_card.name} onChange={(e) => setIn("teacher_card", "name", e.target.value)} />}</Field>
              <Field label="Role">{(id) => <input id={id} className="adm-input" maxLength={80} value={v.teacher_card.title} onChange={(e) => setIn("teacher_card", "title", e.target.value)} placeholder="Python teacher" />}</Field>
            </div>
            <Field label="About">{(id) => <textarea id={id} className="adm-textarea" rows={3} maxLength={600} value={v.teacher_card.bio} onChange={(e) => setIn("teacher_card", "bio", e.target.value)} />}</Field>
            <Field label="Photo" help="Square, PNG, JPEG or WebP.">
              {(id) => (
                <div className="acp-file">
                  <input id={id} className="adm-input" value={v.teacher_card.photo_url} onChange={(e) => setIn("teacher_card", "photo_url", e.target.value)} placeholder="https://… or upload" />
                  <label className="adm-btn adm-btn-secondary acp-upload">
                    <Icon name="upload" size={15} /> Upload
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={!!uploading}
                      onChange={(e) => { upload(e.target.files?.[0], (url) => setIn("teacher_card", "photo_url", url), "img"); e.target.value = ""; }} />
                  </label>
                </div>
              )}
            </Field>
          </Panel>

          <Panel title="2. Congratulation card">
            <p className="adm-help">Shown when a student enrolls. Write {"{name}"} for the student's name and {"{course}"} for the course. Leave a box empty to use the default (in English and Bangla).</p>
            <Field label="Title">{(id) => <input id={id} className="adm-input" maxLength={120} value={v.congrats_card.title} onChange={(e) => setIn("congrats_card", "title", e.target.value)} placeholder={t("course.congrats_title_default", { course: "{course}" })} />}</Field>
            <Field label="Message">{(id) => <textarea id={id} className="adm-textarea" rows={3} maxLength={600} value={v.congrats_card.message} onChange={(e) => setIn("congrats_card", "message", e.target.value)} placeholder={t("course.congrats_msg_default", { name: "{name}" })} />}</Field>
            <div className="acp-row">
              <Field label="Signed by">{(id) => <input id={id} className="adm-input" maxLength={80} value={v.congrats_card.signed_by} onChange={(e) => setIn("congrats_card", "signed_by", e.target.value)} placeholder={t("course.signed_by_default")} />}</Field>
            </div>
            <Field label="Picture" help="Optional, shown at the top of the card.">
              {(id) => (
                <div className="acp-file">
                  <input id={id} className="adm-input" value={v.congrats_card.image_url} onChange={(e) => setIn("congrats_card", "image_url", e.target.value)} placeholder="https://… or upload" />
                  <label className="adm-btn adm-btn-secondary acp-upload">
                    <Icon name="upload" size={15} /> Upload
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={!!uploading}
                      onChange={(e) => { upload(e.target.files?.[0], (url) => setIn("congrats_card", "image_url", url), "img"); e.target.value = ""; }} />
                  </label>
                </div>
              )}
            </Field>
          </Panel>

          <Panel title="Free features opened after enrolling"
            action={<Button variant="ghost" disabled={gifts.length >= 12} onClick={() => editGifts((a) => [...a, { icon: "check", title: "", text: "" }])}><Icon name="plus" size={14} /> Add</Button>}>
            <p className="adm-help">
              Each one pops out of a gift box, one at a time. {gifts.length === 0 && "None set, so these are made from the course:"}
            </p>
            {gifts.length === 0 && (
              <>
                <ul className="acp-defaults">
                  {courseGifts({ ...course, modules }, draft, t).map((g) => <li key={g.title}><Icon name={g.icon} size={14} /> {g.title}</li>)}
                </ul>
                <Button variant="ghost" onClick={() => set("welcome_features", courseGifts({ ...course, modules }, draft, t).map(({ icon, title, text }) => ({ icon, title, text })))}>Copy these to edit them</Button>
              </>
            )}
            <ol className="acp-gifts">
              {gifts.map((g, i) => (
                <li key={i} className="acp-gift">
                  <select className="adm-select" aria-label={`Icon for feature ${i + 1}`} value={g.icon || "check"} onChange={(e) => setGift(i, "icon", e.target.value)}>
                    {GIFT_ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
                  </select>
                  <div className="acp-gift-text">
                    <input className="adm-input" aria-label={`Feature ${i + 1} title`} placeholder="Title" maxLength={80} value={g.title} onChange={(e) => setGift(i, "title", e.target.value)} />
                    <input className="adm-input" aria-label={`Feature ${i + 1} text`} placeholder="One line about it" maxLength={200} value={g.text || ""} onChange={(e) => setGift(i, "text", e.target.value)} />
                  </div>
                  <div className="acp-gift-btns">
                    <Button variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => moveGift(i, -1)}>↑</Button>
                    <Button variant="ghost" aria-label="Move down" disabled={i === gifts.length - 1} onClick={() => moveGift(i, 1)}>↓</Button>
                    <Button variant="ghost" aria-label={`Remove feature ${i + 1}`} onClick={() => editGifts((a) => a.filter((_, j) => j !== i))}><Icon name="x" size={14} /></Button>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <aside className="acp-side" aria-label="Preview">
          <div className="acp-sticky">
            <div className="acp-side-label">Home page card</div>
            <CourseCard course={draft} />
            <div className="acp-side-label">Congratulation card</div>
            <CongratsCard course={draft} page={draft} name="Rafi" />
            {draft.teacher_card?.name && <><div className="acp-side-label">Teacher card</div><TeacherCard card={draft.teacher_card} /></>}
          </div>
        </aside>
      </div>

      {preview && (
        <EnrollCelebration course={draft} page={draft} name="Rafi" onClose={() => setPreview(false)} onStart={() => setPreview(false)} />
      )}
      {toastNode}
    </div>
  );
}

const ACP_CSS = `
.acp-crumbs { font-size: 13px; color: var(--txt-sec); margin-bottom: 8px; display: flex; gap: 6px; flex-wrap: wrap; }
.acp-crumbs a { color: var(--txt-sec); }
.acp-cols { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 20px; align-items: start; }
.acp-main { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.acp-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-top: 14px; align-items: start; }
.acp-row > .adm-field { margin-top: 0; }
.acp-file { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.acp-file .adm-input { flex: 1 1 220px; min-width: 0; }
.acp-upload { cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.acp-color { width: 100%; height: 40px; border: 1px solid var(--border); border-radius: 8px; background: none; padding: 2px; cursor: pointer; }
.acp-list { margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 8px; }
.acp-list li { display: flex; gap: 6px; align-items: center; }
.acp-list .adm-input { flex: 1; }
.acp-defaults { list-style: none; padding: 0; margin: 8px 0 12px; display: flex; flex-wrap: wrap; gap: 6px; }
.acp-defaults li { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; padding: 4px 10px; border: 1px solid var(--border); border-radius: 999px; color: var(--txt-sec); }
.acp-gifts { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.acp-gift { display: flex; gap: 8px; align-items: flex-start; padding: 10px; border: 1px solid var(--border); border-radius: 10px; }
.acp-gift .adm-select { width: 110px; flex-shrink: 0; }
.acp-gift-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.acp-gift-btns { display: flex; gap: 2px; flex-shrink: 0; }
.acp-side { min-width: 0; }
.acp-sticky { position: sticky; top: 76px; display: flex; flex-direction: column; gap: 10px; }
.acp-side-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--txt-dim); margin-top: 6px; }
.acp-side .cr-congrats { box-shadow: none; padding: 22px 18px 18px; }
.acp-side .cr-block { padding: 14px; }
@media (max-width: 1100px) {
  .acp-cols { grid-template-columns: 1fr; }
  .acp-sticky { position: static; }
}
@media (max-width: 560px) {
  .acp-gift { flex-wrap: wrap; }
  .acp-gift .adm-select { width: 100%; }
}
`;
