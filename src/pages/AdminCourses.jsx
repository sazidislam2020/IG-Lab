import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import Icon from "../components/Icon";
import {
  PageHeader,
  Panel,
  Button,
  Badge,
  EmptyState,
  Skeleton,
  SearchInput,
  Switch,
  Field,
  Dialog,
  useToast,
} from "../components/admin/ui";
import "./AdminCourses.css";

// python-data = Python with pandas, numpy and matplotlib (Judge0 "Python for ML").
const LANGUAGES = ["python", "python-data", "javascript", "java", "c", "cpp", "html", "css"];
const MODULE_TYPES = [
  { value: "live", label: "Live class", icon: "video" },
  { value: "classwork", label: "Classwork", icon: "code" },
  { value: "homework", label: "Homework", icon: "check" },
  { value: "boss", label: "Boss challenge", icon: "bolt" },
];
const typeOf = (v) => MODULE_TYPES.find((m) => m.value === v) || { value: v, label: v || "Module", icon: "book" };
const count = (rel) => rel?.[0]?.count || 0;
const certOn = (course) => course?.certificate_enabled !== false;
const NOT_SAVED = "Nothing was saved. Your account may not have permission to change this.";

// ─────────────────────────────────────────────────────────────────────────────

export default function AdminCourses() {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const courseId = params.get("course");
  const moduleId = params.get("module");

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");

  const [modules, setModules] = useState([]);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);

  const [busy, setBusy] = useState(null); // id of the row being toggled, or "all"
  const [dialog, setDialog] = useState(null); // { type, item?, ... }
  const [toastNode, toast] = useToast();

  const course = courses.find((c) => c.id === courseId) || null;
  const mod = modules.find((m) => m.id === moduleId) || null;

  const go = (next) => {
    const p = {};
    if (next.course) p.course = next.course;
    if (next.module) p.module = next.module;
    setParams(p);
    window.scrollTo(0, 0);
  };
  const closeDialog = useCallback(() => setDialog(null), []);

  // ── Loading ────────────────────────────────────────────────────────────────

  const fetchCourses = useCallback(async () => {
    const { data, error } = await supabase
      .from("courses")
      .select("*, course_modules(count), course_enrollments(count)")
      .order("created_at");
    if (error) setLoadError(error.message);
    else {
      setLoadError("");
      setCourses(data || []);
    }
    setLoading(false);
  }, []);

  const fetchModules = useCallback(async (id) => {
    setModulesLoading(true);
    const { data, error } = await supabase
      .from("course_modules")
      .select("*, module_tasks(count)")
      .eq("course_id", id)
      .order("module_order");
    if (error) toast("Could not load modules: " + error.message, "error");
    setModules(data || []);
    setModulesLoading(false);
  }, [toast]);

  const fetchTasks = useCallback(async (id) => {
    setTasksLoading(true);
    const { data, error } = await supabase
      .from("module_tasks")
      .select("*, tasks(*)")
      .eq("module_id", id)
      .order("task_order");
    if (error) toast("Could not load tasks: " + error.message, "error");
    setTasks(data || []);
    setTasksLoading(false);
  }, [toast]);

  useEffect(() => { fetchCourses(); }, [fetchCourses]);
  useEffect(() => {
    if (courseId) fetchModules(courseId);
    else setModules([]);
  }, [courseId, fetchModules]);
  useEffect(() => {
    if (moduleId) fetchTasks(moduleId);
    else setTasks([]);
  }, [moduleId, fetchTasks]);

  // ── Course switches ────────────────────────────────────────────────────────

  async function patchCourse(c, patch, okText) {
    setBusy(c.id);
    const { data, error } = await supabase.from("courses").update(patch).eq("id", c.id).select("id");
    setBusy(null);
    if (error || !data?.length) {
      toast(error ? "Could not save: " + error.message : NOT_SAVED, "error");
      return false;
    }
    setCourses((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...patch } : x)));
    if (okText) toast(okText);
    return true;
  }

  const setCourseFree = (c, on) =>
    patchCourse(c, { is_free: on }, on ? `"${c.title}" is now free for everyone` : `"${c.title}" now needs a subscription`);
  const setCourseCert = (c, on) =>
    patchCourse(c, { certificate_enabled: on }, on ? "Certificates turned on" : "Certificates turned off");

  // ── Module switches ────────────────────────────────────────────────────────

  async function setModuleFree(m, on) {
    setBusy(m.id);
    const { data, error } = await supabase.from("course_modules").update({ is_free: on }).eq("id", m.id).select("id");
    setBusy(null);
    if (error || !data?.length) {
      toast(error ? "Could not save: " + error.message : NOT_SAVED, "error");
      return;
    }
    setModules((prev) => prev.map((x) => (x.id === m.id ? { ...x, is_free: on } : x)));
  }

  async function setAllModulesFree(on) {
    setBusy("all");
    const { error } = await supabase.from("course_modules").update({ is_free: on }).eq("course_id", course.id);
    setBusy(null);
    if (error) return "Could not save: " + error.message;
    await fetchModules(course.id);
    toast(on ? "All modules are now free" : "All modules now need a subscription");
    return null;
  }

  // ── Saving (each returns an error message, or null on success) ─────────────

  async function saveCourse(values, editing) {
    const row = { title: values.title.trim(), description: values.description.trim(), is_free: values.is_free };
    const q = editing
      ? supabase.from("courses").update(row).eq("id", editing.id).select("id")
      : supabase.from("courses").insert(row).select("id");
    const { data, error } = await q;
    if (error) return error.message;
    if (!data?.length) return NOT_SAVED;
    await fetchCourses();
    toast(editing ? "Course saved" : "Course created");
    if (!editing) go({ course: data[0].id });
    return null;
  }

  async function saveModule(values, editing) {
    const row = {
      title: values.title.trim(),
      module_type: values.module_type,
      description: values.description.trim(),
      module_order: parseInt(values.module_order, 10) || 0,
      points_value: parseInt(values.points_value, 10) || 0,
      is_free: values.is_free,
      course_id: course.id,
    };
    const q = editing
      ? supabase.from("course_modules").update(row).eq("id", editing.id).select("id")
      : supabase.from("course_modules").insert(row).select("id");
    const { data, error } = await q;
    if (error) return error.message;
    if (!data?.length) return NOT_SAVED;
    await Promise.all([fetchModules(course.id), fetchCourses()]);
    toast(editing ? "Module saved" : "Module created");
    return null;
  }

  // First level of a course (lowest level_number); creates "Level 1" if the
  // course has none yet (courses created from this page start without levels).
  async function getOrCreateCourseLevel(id) {
    const { data: existing, error: readErr } = await supabase
      .from("levels")
      .select("id")
      .eq("course_id", id)
      .order("level_number", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (readErr) return { error: "Could not look up the course level: " + readErr.message };
    if (existing) return { id: existing.id };
    const { data: created, error: createErr } = await supabase
      .from("levels")
      .insert({ course_id: id, level_number: 1, title: "Level 1" })
      .select("id")
      .single();
    if (createErr || !created) return { error: "Could not create a level for this course: " + (createErr?.message || "no row returned") };
    return { id: created.id };
  }

  async function saveTask(values, editing) {
    const taskData = {
      title: values.title.trim(),
      prompt: values.prompt,
      language: values.language,
      starter_code: values.starter_code,
      expected_output: values.expected_output.trim() ? values.expected_output : null,
      points_value: parseInt(values.points_value, 10) || 0,
    };
    if (editing) {
      const id = editing.task_id || editing.id;
      const { data, error } = await supabase.from("tasks").update(taskData).eq("id", id).select("id");
      if (error) return error.message;
      if (!data?.length) return NOT_SAVED;
    } else {
      // tasks.level_id is NOT NULL, and completion/certificates/rosters resolve a
      // task's course through its level, so attach it to a level of this course.
      const level = await getOrCreateCourseLevel(course.id);
      if (level.error) return level.error;
      const { data: newTask, error } = await supabase
        .from("tasks")
        .insert({ ...taskData, level_id: level.id })
        .select("id")
        .single();
      if (error || !newTask) return "Could not create the task: " + (error?.message || "no row returned");
      const { error: linkErr } = await supabase
        .from("module_tasks")
        .insert({ module_id: mod.id, task_id: newTask.id, task_order: tasks.length });
      if (linkErr) return "The task was created but could not be added to this module: " + linkErr.message;
    }
    await Promise.all([fetchTasks(mod.id), fetchModules(course.id)]);
    toast(editing ? "Task saved" : "Task added");
    return null;
  }

  async function deleteRow(table, id) {
    const { data, error } = await supabase.from(table).delete().eq("id", id).select("id");
    if (error) return error.message;
    if (!data?.length) return "Nothing was deleted. Your account may not have permission to delete this.";
    return null;
  }

  // ── Confirm dialogs ────────────────────────────────────────────────────────

  const confirmDeleteCourse = (c) =>
    setDialog({
      type: "confirm",
      title: "Delete course?",
      body: (
        <>
          <p><strong>{c.title}</strong> and its modules will be deleted. Enrolled students lose access to it.</p>
          <p className="adm-help">This can't be undone.</p>
        </>
      ),
      confirmLabel: "Delete course",
      onConfirm: async () => {
        const err = await deleteRow("courses", c.id);
        if (err) return err;
        go({});
        await fetchCourses();
        toast("Course deleted");
        return null;
      },
    });

  const confirmDeleteModule = (m) =>
    setDialog({
      type: "confirm",
      title: "Delete module?",
      body: (
        <>
          <p><strong>{m.title}</strong> will be removed from this course, along with its task list.</p>
          <p className="adm-help">This can't be undone.</p>
        </>
      ),
      confirmLabel: "Delete module",
      onConfirm: async () => {
        const err = await deleteRow("course_modules", m.id);
        if (err) return err;
        if (moduleId === m.id) go({ course: course.id });
        await Promise.all([fetchModules(course.id), fetchCourses()]);
        toast("Module deleted");
        return null;
      },
    });

  const confirmRemoveTask = (mt) =>
    setDialog({
      type: "confirm",
      title: "Remove task from module?",
      body: (
        <p>
          <strong>{mt.tasks?.title || "This task"}</strong> will no longer appear in this module. The task
          itself and students' past submissions are kept.
        </p>
      ),
      confirmLabel: "Remove task",
      onConfirm: async () => {
        const err = await deleteRow("module_tasks", mt.id);
        if (err) return err;
        await Promise.all([fetchTasks(mod.id), fetchModules(course.id)]);
        toast("Task removed from module");
        return null;
      },
    });

  const confirmAllFree = (on) =>
    setDialog({
      type: "confirm",
      title: on ? "Make every module free?" : "Make every module paid?",
      body: on ? (
        <p>All {modules.length} modules in <strong>{course.title}</strong> will open to every student, with no subscription.</p>
      ) : (
        <p>All {modules.length} modules in <strong>{course.title}</strong> will need a subscription. Students without one lose access.</p>
      ),
      confirmLabel: on ? "Make all free" : "Make all paid",
      danger: !on,
      onConfirm: () => setAllModulesFree(on),
    });

  // ── Render ─────────────────────────────────────────────────────────────────

  let view;
  if (loading) view = <LoadingView />;
  else if (loadError)
    view = (
      <>
        <PageHeader title="Courses" />
        <div className="adm-notice adm-notice-danger">Could not load courses: {loadError}</div>
      </>
    );
  else if (courseId && !course)
    view = (
      <EmptyState title="Course not found" action={<Button onClick={() => go({})}>Back to courses</Button>}>
        It may have been deleted.
      </EmptyState>
    );
  else if (course && moduleId && !mod && !modulesLoading)
    view = (
      <EmptyState title="Module not found" action={<Button onClick={() => go({ course: course.id })}>Back to {course.title}</Button>}>
        It may have been deleted.
      </EmptyState>
    );
  else if (course && moduleId)
    view = mod ? (
      <ModuleView
        course={course}
        mod={mod}
        tasks={tasks}
        loading={tasksLoading}
        onEditModule={() => setDialog({ type: "module", item: mod })}
        onNewTask={() => setDialog({ type: "task" })}
        onEditTask={(mt) => setDialog({ type: "task", item: mt })}
        onRemoveTask={confirmRemoveTask}
      />
    ) : (
      <LoadingView />
    );
  else if (course)
    view = (
      <CourseView
        course={course}
        modules={modules}
        loading={modulesLoading}
        busy={busy}
        onFree={(on) => setCourseFree(course, on)}
        onCert={(on) => setCourseCert(course, on)}
        onEdit={() => setDialog({ type: "course", item: course })}
        onDelete={() => confirmDeleteCourse(course)}
        onTeachers={() => setDialog({ type: "teachers" })}
        onCerts={() => setDialog({ type: "certs" })}
        onNewModule={() => setDialog({ type: "module" })}
        onOpenModule={(m) => go({ course: course.id, module: m.id })}
        onEditModule={(m) => setDialog({ type: "module", item: m })}
        onDeleteModule={confirmDeleteModule}
        onModuleFree={setModuleFree}
        onAllFree={confirmAllFree}
      />
    );
  else
    view = (
      <CourseList
        courses={courses}
        query={query}
        setQuery={setQuery}
        busy={busy}
        onOpen={(c) => go({ course: c.id })}
        onNew={() => setDialog({ type: "course" })}
        onFree={setCourseFree}
        onCert={setCourseCert}
      />
    );

  return (
    <div className="crs">
      {view}

      {dialog?.type === "course" && <CourseDialog item={dialog.item} onClose={closeDialog} onSave={saveCourse} />}
      {dialog?.type === "module" && (
        <ModuleDialog item={dialog.item} nextOrder={modules.length} onClose={closeDialog} onSave={saveModule} />
      )}
      {dialog?.type === "task" && <TaskDialog item={dialog.item} onClose={closeDialog} onSave={saveTask} />}
      {dialog?.type === "teachers" && course && (
        <TeachersDialog course={course} adminId={profile?.id} onClose={closeDialog} toast={toast} />
      )}
      {dialog?.type === "certs" && course && (
        <CertificatesDialog
          course={course}
          busy={busy === course.id}
          onToggle={(on) => setCourseCert(course, on)}
          onPriceSaved={(price) => setCourses((prev) => prev.map((x) => (x.id === course.id ? { ...x, certificate_price: price } : x)))}
          onClose={closeDialog}
          toast={toast}
        />
      )}
      {dialog?.type === "confirm" && <ConfirmDialog {...dialog} onClose={closeDialog} />}
      {toastNode}
    </div>
  );
}

// ── Views ────────────────────────────────────────────────────────────────────

function LoadingView() {
  return (
    <>
      <Skeleton width={180} height={26} style={{ marginBottom: 24 }} />
      <div className="adm-table-wrap" style={{ padding: 16 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={36} style={{ marginBottom: i < 3 ? 12 : 0 }} />
        ))}
      </div>
    </>
  );
}

function Crumbs({ items }) {
  return (
    <nav className="crs-crumbs" aria-label="Breadcrumb">
      {items.map((it, i) => (
        <span key={i} className="crs-crumb">
          {it.to ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
          {i < items.length - 1 && <Icon name="chevronRight" size={13} />}
        </span>
      ))}
    </nav>
  );
}

function CourseList({ courses, query, setQuery, busy, onOpen, onNew, onFree, onCert }) {
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((c) => `${c.title} ${c.description || ""}`.toLowerCase().includes(q));
  }, [courses, query]);

  return (
    <>
      <PageHeader
        title="Courses"
        description="Build courses from modules and tasks, and choose what's free and what earns a certificate."
        actions={<Button variant="primary" onClick={onNew}>New course</Button>}
      />

      {courses.length === 0 ? (
        <EmptyState title="No courses yet" action={<Button variant="primary" onClick={onNew}>Create the first course</Button>}>
          A course holds modules, and each module holds coding tasks.
        </EmptyState>
      ) : (
        <>
          {courses.length > 5 && (
            <div className="adm-toolbar">
              <SearchInput value={query} onChange={setQuery} placeholder="Search courses" label="Search courses" />
            </div>
          )}
          <div className="adm-table-wrap">
            <table className="adm-table crs-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Modules</th>
                  <th>Students</th>
                  <th>Free</th>
                  <th>Certificate</th>
                  <th className="adm-cell-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id}>
                    <td className="adm-cell-primary">
                      <button type="button" className="crs-title-btn" onClick={() => onOpen(c)}>
                        {c.title}
                      </button>
                      {c.description && <div className="crs-desc">{c.description}</div>}
                    </td>
                    <td data-label="Modules">{count(c.course_modules)}</td>
                    <td data-label="Students">{count(c.course_enrollments)}</td>
                    <td data-label="Free">
                      <Switch
                        checked={!!c.is_free}
                        disabled={busy === c.id}
                        onChange={(on) => onFree(c, on)}
                        label={`${c.title} is free`}
                        hideLabel
                      />
                    </td>
                    <td data-label="Certificate">
                      <Switch
                        checked={certOn(c)}
                        disabled={busy === c.id}
                        onChange={(on) => onCert(c, on)}
                        label={`${c.title} awards a certificate`}
                        hideLabel
                      />
                    </td>
                    <td className="adm-cell-right">
                      <Button onClick={() => onOpen(c)}>Open</Button>
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={6} className="adm-cell-muted" style={{ textAlign: "center", padding: 24 }}>
                      No course matches "{query}".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

function CourseView({
  course, modules, loading, busy,
  onFree, onCert, onEdit, onDelete, onTeachers, onCerts,
  onNewModule, onOpenModule, onEditModule, onDeleteModule, onModuleFree, onAllFree,
}) {
  const { isSuperAdmin } = useAuth();
  const freeCount = modules.filter((m) => m.is_free).length;
  const price = Number(course.certificate_price || 0);

  return (
    <>
      <Crumbs items={[{ label: "Courses", to: "/admin/courses" }, { label: course.title }]} />
      <PageHeader
        title={course.title}
        description={course.description || undefined}
        actions={
          <>
            <Button onClick={onEdit}>Edit details</Button>
            {isSuperAdmin && <Button to={`/admin/courses/${course.id}/page`}>Course page and items</Button>}
            <Button variant="danger" onClick={onDelete}>Delete</Button>
          </>
        }
      />

      <div className="crs-settings">
        <div className="crs-setting">
          <div className="crs-setting-head">
            <span className="crs-setting-title">Free course</span>
            <Switch checked={!!course.is_free} disabled={busy === course.id} onChange={onFree} label="Free course" hideLabel />
          </div>
          <p className="crs-setting-text">
            {course.is_free
              ? "Every module is open to all students. No subscription needed."
              : "Only modules marked free are open without a subscription."}
          </p>
        </div>

        <div className="crs-setting">
          <div className="crs-setting-head">
            <span className="crs-setting-title">Certificate</span>
            <Switch checked={certOn(course)} disabled={busy === course.id} onChange={onCert} label="Certificate" hideLabel />
          </div>
          <p className="crs-setting-text">
            {!certOn(course)
              ? "Students don't earn a certificate for this course."
              : price > 0
                ? `Earned on completion, then unlocked for ৳${price}.`
                : "Earned automatically when a student finishes every task."}
          </p>
          <button type="button" className="adm-link crs-setting-link" onClick={onCerts}>
            Manage certificates
          </button>
        </div>

        <div className="crs-setting">
          <div className="crs-setting-head">
            <span className="crs-setting-title">Teachers</span>
          </div>
          <p className="crs-setting-text">Assigned teachers see this course's students, submissions and progress.</p>
          <button type="button" className="adm-link crs-setting-link" onClick={onTeachers}>
            Manage teachers
          </button>
        </div>
      </div>

      <Panel
        title={`Modules${modules.length ? ` (${modules.length})` : ""}`}
        action={<Button variant="primary" onClick={onNewModule}>New module</Button>}
        bodyClassName="crs-panel-body"
      >
        {loading && modules.length === 0 ? (
          <div style={{ padding: 16 }}>
            <Skeleton height={36} style={{ marginBottom: 12 }} />
            <Skeleton height={36} />
          </div>
        ) : modules.length === 0 ? (
          <EmptyState title="No modules yet" action={<Button variant="primary" onClick={onNewModule}>Add a module</Button>}>
            Modules are the units of a course: a live class, classwork, homework or a boss challenge.
          </EmptyState>
        ) : (
          <>
            <div className="crs-bulk">
              <span>
                {course.is_free
                  ? "The whole course is free, so module settings don't apply right now."
                  : `${freeCount} free, ${modules.length - freeCount} need a subscription`}
              </span>
              <span className="crs-bulk-actions">
                <Button variant="ghost" disabled={busy === "all" || freeCount === modules.length} onClick={() => onAllFree(true)}>
                  Make all free
                </Button>
                <Button variant="ghost" disabled={busy === "all" || freeCount === 0} onClick={() => onAllFree(false)}>
                  Make all paid
                </Button>
              </span>
            </div>
            <table className="adm-table crs-table">
              <thead>
                <tr>
                  <th className="crs-col-order">#</th>
                  <th>Module</th>
                  <th>Points</th>
                  <th>Tasks</th>
                  <th>Free</th>
                  <th className="adm-cell-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {modules.map((m) => {
                  const ty = typeOf(m.module_type);
                  return (
                    <tr key={m.id}>
                      <td data-label="Order" className="adm-cell-muted crs-col-order">{m.module_order}</td>
                      <td className="adm-cell-primary">
                        <button type="button" className="crs-title-btn" onClick={() => onOpenModule(m)}>
                          <Icon name={ty.icon} size={15} />
                          {m.title}
                        </button>
                        <div className="crs-desc">{ty.label}</div>
                      </td>
                      <td data-label="Points">{m.points_value ?? 0}</td>
                      <td data-label="Tasks">{count(m.module_tasks)}</td>
                      <td data-label="Free">
                        <Switch
                          checked={!!m.is_free}
                          disabled={busy === m.id || busy === "all"}
                          onChange={(on) => onModuleFree(m, on)}
                          label={`${m.title} is free`}
                          hideLabel
                        />
                      </td>
                      <td className="adm-cell-right">
                        <span className="crs-row-actions">
                          <Button onClick={() => onOpenModule(m)}>Tasks</Button>
                          <Button variant="ghost" onClick={() => onEditModule(m)}>Edit</Button>
                          <Button variant="ghost" className="crs-danger-text" onClick={() => onDeleteModule(m)}>Delete</Button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </Panel>
    </>
  );
}

function ModuleView({ course, mod, tasks, loading, onEditModule, onNewTask, onEditTask, onRemoveTask }) {
  const ty = typeOf(mod.module_type);
  return (
    <>
      <Crumbs
        items={[
          { label: "Courses", to: "/admin/courses" },
          { label: course.title, to: `/admin/courses?course=${course.id}` },
          { label: mod.title },
        ]}
      />
      <PageHeader
        title={mod.title}
        description={mod.description || undefined}
        actions={
          <>
            <Button onClick={onEditModule}>Edit module</Button>
            <Button variant="primary" onClick={onNewTask}>New task</Button>
          </>
        }
      />
      <div className="crs-meta">
        <Badge tone="neutral">
          <Icon name={ty.icon} size={12} /> {ty.label}
        </Badge>
        <Badge tone="info">{mod.points_value ?? 0} points</Badge>
        {course.is_free || mod.is_free ? <Badge tone="success">Free</Badge> : <Badge tone="warn">Subscription</Badge>}
      </div>

      <Panel title={`Tasks${tasks.length ? ` (${tasks.length})` : ""}`} bodyClassName="crs-panel-body">
        {loading && tasks.length === 0 ? (
          <div style={{ padding: 16 }}>
            <Skeleton height={44} style={{ marginBottom: 12 }} />
            <Skeleton height={44} />
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState title="No tasks yet" action={<Button variant="primary" onClick={onNewTask}>Add a task</Button>}>
            A task is a coding exercise: instructions, starter code and, optionally, the output that passes it.
          </EmptyState>
        ) : (
          <table className="adm-table crs-table">
            <thead>
              <tr>
                <th className="crs-col-order">#</th>
                <th>Task</th>
                <th>Language</th>
                <th>Points</th>
                <th>Grading</th>
                <th className="adm-cell-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((mt) => {
                const t = mt.tasks || {};
                return (
                  <tr key={mt.id}>
                    <td data-label="Order" className="adm-cell-muted crs-col-order">{mt.task_order}</td>
                    <td className="adm-cell-primary">
                      <button type="button" className="crs-title-btn" onClick={() => onEditTask(mt)}>
                        {t.title || "Untitled task"}
                      </button>
                      {t.prompt && <div className="crs-desc crs-desc-2">{t.prompt}</div>}
                    </td>
                    <td data-label="Language">
                      <code className="crs-code">{t.language || "?"}</code>
                    </td>
                    <td data-label="Points">{t.points_value ?? 0}</td>
                    <td data-label="Grading" className="adm-cell-muted">
                      {t.expected_output ? "Auto" : "Teacher"}
                    </td>
                    <td className="adm-cell-right">
                      <span className="crs-row-actions">
                        <Button variant="ghost" onClick={() => onEditTask(mt)}>Edit</Button>
                        <Button variant="ghost" className="crs-danger-text" onClick={() => onRemoveTask(mt)}>Remove</Button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}

// ── Dialogs ──────────────────────────────────────────────────────────────────

/** Shared footer + saving/error state for the edit dialogs. */
function useSave(onSave, onClose, item) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async (values) => {
    setSaving(true);
    setError("");
    const err = await onSave(values, item || null);
    setSaving(false);
    if (err) setError(err);
    else onClose();
  };
  return { saving, error, submit };
}

function FormFooter({ formId, saving, onClose, label }) {
  return (
    <>
      <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
      <button type="submit" form={formId} className="adm-btn adm-btn-primary" disabled={saving}>
        {saving ? "Saving…" : label}
      </button>
    </>
  );
}

function CourseDialog({ item, onClose, onSave }) {
  const [v, setV] = useState({
    title: item?.title || "",
    description: item?.description || "",
    is_free: !!item?.is_free,
  });
  const { saving, error, submit } = useSave(onSave, onClose, item);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  return (
    <Dialog
      title={item ? "Edit course" : "New course"}
      onClose={onClose}
      footer={<FormFooter formId="crs-course-form" saving={saving} onClose={onClose} label={item ? "Save changes" : "Create course"} />}
    >
      <form id="crs-course-form" onSubmit={(e) => { e.preventDefault(); submit(v); }}>
        <Field label="Title">
          {(id) => <input id={id} className="adm-input" required value={v.title} onChange={set("title")} placeholder="e.g. Python Fundamentals" />}
        </Field>
        <Field label="Description" help="Shown to students on the course page.">
          {(id) => <textarea id={id} className="adm-textarea" rows={3} value={v.description} onChange={set("description")} placeholder="What will students learn?" />}
        </Field>
        <div className="adm-field">
          <Switch checked={v.is_free} onChange={(on) => setV({ ...v, is_free: on })} label="Free course: every module open to all students" />
        </div>
        {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 14 }}>{error}</div>}
      </form>
    </Dialog>
  );
}

function ModuleDialog({ item, nextOrder, onClose, onSave }) {
  const [v, setV] = useState({
    title: item?.title || "",
    module_type: item?.module_type || "classwork",
    description: item?.description || "",
    module_order: item ? item.module_order ?? 0 : nextOrder,
    points_value: item ? item.points_value ?? 0 : 100,
    is_free: !!item?.is_free,
  });
  const { saving, error, submit } = useSave(onSave, onClose, item);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  return (
    <Dialog
      title={item ? "Edit module" : "New module"}
      onClose={onClose}
      width={520}
      footer={<FormFooter formId="crs-module-form" saving={saving} onClose={onClose} label={item ? "Save changes" : "Create module"} />}
    >
      <form id="crs-module-form" onSubmit={(e) => { e.preventDefault(); submit(v); }}>
        <Field label="Title">
          {(id) => <input id={id} className="adm-input" required value={v.title} onChange={set("title")} placeholder="e.g. Hello World" />}
        </Field>
        <Field label="Type">
          {(id) => (
            <select id={id} className="adm-select" value={v.module_type} onChange={set("module_type")}>
              {MODULE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Description">
          {(id) => <textarea id={id} className="adm-textarea" rows={3} value={v.description} onChange={set("description")} placeholder="What does this module cover?" />}
        </Field>
        <div className="crs-form-row">
          <Field label="Position" help="Lower numbers come first.">
            {(id) => <input id={id} className="adm-input" type="number" min="0" value={v.module_order} onChange={set("module_order")} />}
          </Field>
          <Field label="Points">
            {(id) => <input id={id} className="adm-input" type="number" min="0" value={v.points_value} onChange={set("points_value")} />}
          </Field>
        </div>
        <div className="adm-field">
          <Switch checked={v.is_free} onChange={(on) => setV({ ...v, is_free: on })} label="Free: open without a subscription" />
        </div>
        {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 14 }}>{error}</div>}
      </form>
    </Dialog>
  );
}

function TaskDialog({ item, onClose, onSave }) {
  const t = item?.tasks || {};
  const [v, setV] = useState({
    title: t.title || "",
    prompt: t.prompt || "",
    language: t.language || "python",
    starter_code: t.starter_code || "",
    expected_output: t.expected_output || "",
    points_value: t.points_value ?? 10,
  });
  const { saving, error, submit } = useSave(onSave, onClose, item);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  return (
    <Dialog
      title={item ? "Edit task" : "New task"}
      onClose={onClose}
      width={640}
      footer={<FormFooter formId="crs-task-form" saving={saving} onClose={onClose} label={item ? "Save changes" : "Add task"} />}
    >
      <form id="crs-task-form" onSubmit={(e) => { e.preventDefault(); submit(v); }}>
        <Field label="Title">
          {(id) => <input id={id} className="adm-input" required value={v.title} onChange={set("title")} placeholder="e.g. Print Hello World" />}
        </Field>
        <div className="crs-form-row">
          <Field label="Language">
            {(id) => (
              <select id={id} className="adm-select" value={v.language} onChange={set("language")}>
                {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            )}
          </Field>
          <Field label="Points">
            {(id) => <input id={id} className="adm-input" type="number" min="0" value={v.points_value} onChange={set("points_value")} />}
          </Field>
        </div>
        <Field label="Instructions" help="What the student sees above the editor.">
          {(id) => <textarea id={id} className="adm-textarea" rows={5} required value={v.prompt} onChange={set("prompt")} placeholder="What should the student build?" />}
        </Field>
        <Field label="Starter code">
          {(id) => <textarea id={id} className="adm-textarea crs-mono" rows={5} spellCheck={false} value={v.starter_code} onChange={set("starter_code")} placeholder="# Code the student starts with" />}
        </Field>
        <Field label="Expected output" help="Optional. If set, a run that prints exactly this passes automatically. Leave empty for teacher review.">
          {(id) => <textarea id={id} className="adm-textarea crs-mono" rows={2} spellCheck={false} value={v.expected_output} onChange={set("expected_output")} placeholder="Hello, World!" />}
        </Field>
        {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 14 }}>{error}</div>}
      </form>
    </Dialog>
  );
}

function ConfirmDialog({ title, body, confirmLabel, danger = true, onConfirm, onClose }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setWorking(true);
    setError("");
    const err = await onConfirm();
    setWorking(false);
    if (err) setError(err);
    else onClose();
  };
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={working}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} onClick={run} disabled={working}>
            {working ? "Working…" : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="crs-confirm">{body}</div>
      {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 14 }}>{error}</div>}
    </Dialog>
  );
}

function TeachersDialog({ course, adminId, onClose, toast }) {
  const [assigned, setAssigned] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pick, setPick] = useState("");
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(null);

  const load = useCallback(async () => {
    const [{ data: rows, error: e1 }, { data: all, error: e2 }] = await Promise.all([
      supabase
        .from("course_teachers")
        .select("id, teacher_id, profiles!course_teachers_teacher_id_fkey(full_name, email)")
        .eq("course_id", course.id),
      supabase.from("profiles").select("id, full_name, email").eq("role", "teacher").eq("status", "approved"),
    ]);
    if (e1 || e2) toast("Could not load teachers: " + (e1 || e2).message, "error");
    const list = (rows || []).map((r) => ({
      id: r.id,
      teacher_id: r.teacher_id,
      full_name: r.profiles?.full_name || "",
      email: r.profiles?.email || "",
    }));
    const taken = new Set(list.map((a) => a.teacher_id));
    setAssigned(list);
    setCandidates((all || []).filter((x) => !taken.has(x.id)));
    setLoading(false);
  }, [course.id, toast]);

  useEffect(() => { load(); }, [load]);

  async function assign() {
    if (!pick) return;
    setWorking(true);
    const { error } = await supabase
      .from("course_teachers")
      .insert({ course_id: course.id, teacher_id: pick, assigned_by: adminId || null });
    setWorking(false);
    if (error) return toast("Could not assign: " + error.message, "error");
    setPick("");
    toast("Teacher assigned");
    load();
  }

  async function unassign(row) {
    setWorking(true);
    const { data, error } = await supabase.from("course_teachers").delete().eq("id", row.id).select("id");
    setWorking(false);
    setConfirming(null);
    if (error || !data?.length) return toast(error ? "Could not remove: " + error.message : NOT_SAVED, "error");
    toast("Teacher removed from course");
    load();
  }

  return (
    <Dialog title={`Teachers: ${course.title}`} onClose={onClose} width={560}>
      <p className="adm-help" style={{ marginTop: 0 }}>
        Assigned teachers see only this course's students, submissions, points and progress. Admins always have full access.
      </p>

      <div className="crs-assign">
        <label className="sr-only" htmlFor="crs-teacher-pick">Teacher to assign</label>
        <select id="crs-teacher-pick" className="adm-select" value={pick} onChange={(e) => setPick(e.target.value)} disabled={loading || !candidates.length}>
          <option value="">{loading ? "Loading…" : candidates.length ? "Choose a teacher" : "Every approved teacher is assigned"}</option>
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>{c.full_name ? `${c.full_name} (${c.email})` : c.email}</option>
          ))}
        </select>
        <Button variant="primary" onClick={assign} disabled={!pick || working}>Assign</Button>
      </div>

      {loading ? (
        <Skeleton height={44} />
      ) : assigned.length === 0 ? (
        <div className="crs-none">No teachers assigned yet.</div>
      ) : (
        <ul className="crs-list">
          {assigned.map((row) => (
            <li key={row.id} className="crs-list-row">
              <div className="adm-person-text crs-grow">
                <div className="adm-person-name">{row.full_name || "Teacher"}</div>
                <div className="adm-person-sub">{row.email}</div>
              </div>
              {confirming === row.id ? (
                <span className="crs-row-actions">
                  <Button variant="ghost" onClick={() => setConfirming(null)} disabled={working}>Keep</Button>
                  <Button variant="danger" onClick={() => unassign(row)} disabled={working}>Remove</Button>
                </span>
              ) : (
                <Button variant="ghost" className="crs-danger-text" onClick={() => setConfirming(row.id)}>Remove</Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

const DEFAULT_BLOCK_REASON = "You are not eligible for this certificate. Please contact your instructor.";

function CertificatesDialog({ course, busy, onToggle, onPriceSaved, onClose, toast }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [price, setPrice] = useState(String(course.certificate_price ?? 0));
  const [savingPrice, setSavingPrice] = useState(false);
  const [blocking, setBlocking] = useState(null); // { user_id, name, reason }
  const [confirming, setConfirming] = useState(null); // { kind: 'unblock'|'revoke', id }
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    const [en, ce, bl] = await Promise.all([
      supabase.from("course_enrollments").select("user_id, profiles(full_name, email)").eq("course_id", course.id),
      supabase.from("certificates").select("id, user_id, certificate_id, earned_at").eq("course_id", course.id),
      supabase.from("certificate_blocks").select("id, user_id, reason").eq("course_id", course.id),
    ]);
    const err = en.error || ce.error || bl.error;
    if (err) toast("Could not load students: " + err.message, "error");
    setStudents(
      (en.data || []).map((row) => ({
        user_id: row.user_id,
        name: row.profiles?.full_name || row.profiles?.email || row.user_id,
        email: row.profiles?.full_name ? row.profiles?.email : "",
        cert: (ce.data || []).find((c) => c.user_id === row.user_id) || null,
        block: (bl.data || []).find((b) => b.user_id === row.user_id) || null,
      }))
    );
    setLoading(false);
  }, [course.id, toast]);

  useEffect(() => { load(); }, [load]);

  const savedPrice = Number(course.certificate_price || 0);
  const priceNum = Math.max(0, Number(price) || 0);

  async function savePrice() {
    setSavingPrice(true);
    const { data, error } = await supabase.from("courses").update({ certificate_price: priceNum }).eq("id", course.id).select("id");
    setSavingPrice(false);
    if (error || !data?.length) {
      return toast(error ? "Could not save the price (is migration 0023 applied?): " + error.message : NOT_SAVED, "error");
    }
    setPrice(String(priceNum));
    onPriceSaved(priceNum);
    toast(priceNum > 0 ? `Certificate price set to ৳${priceNum}` : "Certificate is now free");
  }

  async function block() {
    setWorking(true);
    const { error } = await supabase.from("certificate_blocks").upsert({
      user_id: blocking.user_id,
      course_id: course.id,
      reason: blocking.reason.trim() || "You are not eligible for this certificate.",
    });
    setWorking(false);
    if (error) return toast("Could not block: " + error.message, "error");
    setBlocking(null);
    toast(`${blocking.name} is blocked from this certificate`);
    load();
  }

  async function act(st) {
    setWorking(true);
    const { data, error } =
      confirming.kind === "unblock"
        ? await supabase.from("certificate_blocks").delete().eq("user_id", st.user_id).eq("course_id", course.id).select("id")
        : await supabase.from("certificates").delete().eq("id", st.cert.id).select("id");
    setWorking(false);
    setConfirming(null);
    if (error || !data?.length) return toast(error ? "Could not save: " + error.message : NOT_SAVED, "error");
    toast(confirming.kind === "unblock" ? `${st.name} can earn the certificate again` : "Certificate revoked");
    load();
  }

  return (
    <Dialog title={`Certificates: ${course.title}`} onClose={onClose} width={680}>
      <div className="adm-dialog-section">
        <div className="crs-setting-head">
          <span className="crs-setting-title">Award a certificate for this course</span>
          <Switch checked={certOn(course)} disabled={busy} onChange={onToggle} label="Award a certificate" hideLabel />
        </div>
        <p className="adm-help">
          When on, every student who finishes all tasks earns the certificate. Blocking a student stops theirs and shows them your message instead.
        </p>
      </div>

      <div className="adm-dialog-section">
        <form className="crs-price" onSubmit={(e) => { e.preventDefault(); savePrice(); }}>
          <Field label="Price (৳)" help={priceNum > 0 ? "Students finish the course free, then pay once to unlock the certificate." : "0 means the certificate is free on completion."}>
            {(id) => <input id={id} className="adm-input" type="number" min="0" step="1" value={price} onChange={(e) => setPrice(e.target.value)} />}
          </Field>
          <Button variant="primary" type="submit" disabled={savingPrice || priceNum === savedPrice}>
            {savingPrice ? "Saving…" : "Save price"}
          </Button>
        </form>
      </div>

      <div className="adm-dialog-section">
        <div className="adm-label">Students ({students.length})</div>
        {loading ? (
          <Skeleton height={44} />
        ) : students.length === 0 ? (
          <div className="crs-none">No students are enrolled in this course yet.</div>
        ) : (
          <ul className="crs-list">
            {students.map((st) => (
              <li key={st.user_id} className="crs-list-row crs-list-row-wrap">
                <div className="adm-person-text crs-grow">
                  <div className="adm-person-name">{st.name}</div>
                  <div className="adm-person-sub">
                    {st.cert
                      ? `Earned ${new Date(st.cert.earned_at).toLocaleDateString()}, ID ${st.cert.certificate_id}`
                      : st.block
                        ? `Message: "${st.block.reason}"`
                        : st.email || "Not finished yet"}
                  </div>
                </div>
                {st.cert ? <Badge tone="success">Earned</Badge> : st.block ? <Badge tone="danger">Blocked</Badge> : <Badge>In progress</Badge>}

                {confirming?.id === st.user_id ? (
                  <span className="crs-row-actions">
                    <Button variant="ghost" onClick={() => setConfirming(null)} disabled={working}>Cancel</Button>
                    <Button variant={confirming.kind === "revoke" ? "danger" : "primary"} onClick={() => act(st)} disabled={working}>
                      {confirming.kind === "revoke" ? "Revoke certificate" : "Unblock"}
                    </Button>
                  </span>
                ) : blocking?.user_id === st.user_id ? null : (
                  <span className="crs-row-actions">
                    {st.block ? (
                      <Button variant="ghost" onClick={() => setConfirming({ kind: "unblock", id: st.user_id })}>Unblock</Button>
                    ) : (
                      <Button variant="ghost" className="crs-danger-text" onClick={() => setBlocking({ user_id: st.user_id, name: st.name, reason: DEFAULT_BLOCK_REASON })}>
                        Block
                      </Button>
                    )}
                    {st.cert && (
                      <Button variant="ghost" className="crs-danger-text" onClick={() => setConfirming({ kind: "revoke", id: st.user_id })}>
                        Revoke
                      </Button>
                    )}
                  </span>
                )}

                {blocking?.user_id === st.user_id && (
                  <form className="crs-block-form" onSubmit={(e) => { e.preventDefault(); block(); }}>
                    <Field label={`Message ${st.name} will see`}>
                      {(id) => (
                        <textarea
                          id={id}
                          className="adm-textarea"
                          rows={2}
                          value={blocking.reason}
                          onChange={(e) => setBlocking({ ...blocking, reason: e.target.value })}
                        />
                      )}
                    </Field>
                    <span className="crs-row-actions">
                      <Button variant="ghost" onClick={() => setBlocking(null)} disabled={working}>Cancel</Button>
                      <Button variant="danger" type="submit" disabled={working}>Block certificate</Button>
                    </span>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
