import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { TEMPLATES } from "../lib/projectTemplates";
import { PageHeader, Button, EmptyState, Skeleton, SearchInput, Dialog, Field, useToast } from "../components/admin/ui";
import { timeAgo, fullDate } from "../components/admin/format";
import Icon from "../components/Icon";
import { UpgradeCard } from "../components/FeatureGate";
import { useEntitlements } from "../contexts/EntitlementsContext";
import "./TeacherPages.css";
import "./StudentPages.css";

export default function ProjectsPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  const ent = useEntitlements();
  const maxProjects = ent.limit("projects");
  const atLimit = maxProjects !== null && projects !== null && projects.length >= maxProjects;

  useEffect(() => {
    if (!profile?.id) return;
    let cancelled = false;
    supabase
      .from("projects")
      .select("id, name, stack, description, created_at, updated_at")
      .eq("user_id", profile.id)
      .order("updated_at", { ascending: false })
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) setError(err.message);
        setProjects(data || []);
      });
    return () => {
      cancelled = true;
    };
  }, [profile?.id]);

  const shown = useMemo(() => {
    if (!projects) return [];
    const q = query.trim().toLowerCase();
    return q ? projects.filter((p) => `${p.name} ${p.description || ""}`.toLowerCase().includes(q)) : projects;
  }, [projects, query]);

  async function remove() {
    setBusy(true);
    const { data, error: err } = await supabase.from("projects").delete().eq("id", deleting.id).select("id");
    setBusy(false);
    if (err || !data?.length) {
      showToast(`Couldn't delete the project${err ? `: ${err.message}` : ""}`, "error");
      return;
    }
    setProjects((list) => list.filter((p) => p.id !== deleting.id));
    showToast(`Deleted "${deleting.name}"`);
    setDeleting(null);
  }

  return (
    <>
      <PageHeader
        title="Projects"
        description="Build anything you like, in the language you choose. Only you and your teachers can see your projects."
        actions={<Button variant="primary" onClick={() => setCreating(true)}><Icon name="plus" size={15} /> New project</Button>}
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Couldn't load your projects: {error}</div>}
      {maxProjects !== null && projects !== null && (
        <p className="adm-help" style={{ margin: "-6px 0 14px" }}>
          {projects.length} of {maxProjects} project{maxProjects === 1 ? "" : "s"} on your plan.
          {atLimit && <> <Link className="adm-link" to="/pricing?feature=code_lab">Get Code Lab</Link> for unlimited projects.</>}
        </p>
      )}

      {projects && projects.length > 6 && (
        <div className="adm-toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search projects" label="Search projects" />
        </div>
      )}

      {!projects ? (
        <div className="st-courses">
          {[0, 1, 2].map((i) => (
            <div key={i} className="st-course">
              <Skeleton width={70} height={18} />
              <Skeleton width="60%" height={18} style={{ marginTop: 12 }} />
              <Skeleton height={12} style={{ marginTop: 10 }} />
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          action={<Button variant="primary" onClick={() => setCreating(true)}>Create your first project</Button>}
        >
          Pick a language and you'll get starter files to build on.
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState title="No projects match">Try a different search.</EmptyState>
      ) : (
        <div className="st-courses">
          {shown.map((p) => (
            <article key={p.id} className="st-course">
              <div className="st-course-head">
                <Link to={`/projects/${p.id}`} className="st-course-title">{p.name}</Link>
                <button
                  type="button"
                  className="adm-btn adm-btn-ghost adm-btn-icon"
                  onClick={() => setDeleting(p)}
                  aria-label={`Delete ${p.name}`}
                  title="Delete project"
                >
                  <Icon name="x" size={15} />
                </button>
              </div>
              {p.description && <p className="st-course-desc">{p.description}</p>}
              <div className="st-course-meta st-project-meta">
                <span className="tv-lang">{TEMPLATES[p.stack]?.name || p.stack}</span>
                <span title={fullDate(p.updated_at || p.created_at)}>Edited {timeAgo(p.updated_at || p.created_at)}</span>
              </div>
              <div className="st-course-foot">
                <Button to={`/projects/${p.id}`}>Open</Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {creating && (
        <NewProject
          userId={profile.id}
          atLimit={atLimit}
          maxProjects={maxProjects}
          onClose={() => setCreating(false)}
          onCreated={(id) => navigate(`/projects/${id}`)}
        />
      )}

      {deleting && (
        <Dialog
          title="Delete this project?"
          onClose={() => setDeleting(null)}
          footer={
            <>
              <Button onClick={() => setDeleting(null)}>Keep it</Button>
              <Button variant="danger" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete project"}</Button>
            </>
          }
        >
          <p>"{deleting.name}" and all of its files will be deleted. This can't be undone.</p>
        </Dialog>
      )}
      {toast}
    </>
  );
}

const projectLimitText = (n) =>
  `Your plan includes ${n} project${n === 1 ? "" : "s"}. Add Code Lab for unlimited projects, or delete a project you don't need.`;

function NewProject({ userId, atLimit, maxProjects, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [stack, setStack] = useState("html");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(e) {
    e?.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError("");
    const template = TEMPLATES[stack];
    const { data: project, error: err } = await supabase
      .from("projects")
      .insert({ user_id: userId, name: name.trim(), stack, description: template.description })
      .select("id")
      .single();
    if (err) {
      setBusy(false);
      setError(err.message);
      return;
    }
    const { error: filesErr } = await supabase
      .from("project_files")
      .insert(template.files.map((f) => ({ project_id: project.id, path: f.path, content: f.content })));
    if (filesErr) {
      // Don't leave an empty project behind.
      await supabase.from("projects").delete().eq("id", project.id);
      setBusy(false);
      setError(`The starter files couldn't be created: ${filesErr.message}`);
      return;
    }
    onCreated(project.id);
  }

  // Already at the plan's limit: say so up front instead of after the form.
  if (atLimit) {
    return (
      <Dialog title="New project" onClose={onClose} width={560} footer={<Button onClick={onClose}>Close</Button>}>
        <UpgradeCard feature="code_lab" compact title="You've reached your plan's projects" message={projectLimitText(maxProjects)} />
      </Dialog>
    );
  }

  return (
    <Dialog
      title="New project"
      onClose={onClose}
      width={560}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={create} disabled={!name.trim() || busy}>{busy ? "Creating…" : "Create project"}</Button>
        </>
      }
    >
      <form onSubmit={create}>
        <Field label="Name">
          {(id) => (
            <input id={id} className="adm-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Weather station" maxLength={80} />
          )}
        </Field>
        <fieldset className="st-stacks">
          <legend className="adm-label">Language</legend>
          {Object.entries(TEMPLATES).map(([key, t]) => (
            <label key={key} className={`st-stack${stack === key ? " st-stack-on" : ""}`}>
              <input type="radio" name="stack" value={key} checked={stack === key} onChange={() => setStack(key)} />
              <span className="st-stack-name">{t.name}</span>
              <span className="st-stack-desc">{t.description}</span>
            </label>
          ))}
        </fieldset>
        {error && /Upgrade to Code Lab/.test(error) ? (
          <div style={{ marginTop: 12 }}>
            <UpgradeCard
              feature="code_lab"
              compact
              title="You've reached your plan's projects"
              message={projectLimitText(Number(error.match(/\d+/)?.[0]) || maxProjects || 1)}
            />
          </div>
        ) : error ? (
          <div className="adm-notice adm-notice-danger" style={{ marginTop: 12 }}>{error}</div>
        ) : null}
      </form>
    </Dialog>
  );
}
