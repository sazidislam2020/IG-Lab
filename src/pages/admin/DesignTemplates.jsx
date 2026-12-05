import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import DesignEditor from "../../components/design/DesignEditor";
import DesignRenderer from "../../components/design/DesignRenderer";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton, Dialog, useToast } from "../../components/admin/ui";
import { fetchDesignsForAdmin, saveTemplate, deleteTemplate } from "../../lib/design/templates";
import { defaultCertificateDesign, defaultPosterDesign, sampleData } from "../../lib/design/model";
import { exportPNG, exportPDF } from "../../lib/design/export";
import "./DesignTemplates.css";

const TYPE_LABEL = { certificate: "Certificate", poster: "Congratulations poster" };
const defaultFor = (type) => (type === "poster" ? defaultPosterDesign() : defaultCertificateDesign());

/**
 * DesignTemplates: admin hub for certificate & poster designs. One default
 * design of each type applies to every course; a course can override either.
 */
export default function DesignTemplates() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [globalCert, setGlobalCert] = useState(null);
  const [globalPoster, setGlobalPoster] = useState(null);
  const [overrides, setOverrides] = useState([]);
  const [courses, setCourses] = useState([]);
  const [editing, setEditing] = useState(null); // { id, type, scope, course_id, name, design }
  const [removing, setRemoving] = useState(null); // override row being reverted
  const [toastNode, toast] = useToast();

  const load = useCallback(async () => {
    const [res, crs] = await Promise.all([
      fetchDesignsForAdmin(),
      supabase.from("courses").select("id, title").order("created_at"),
    ]);
    setLoadError(res.error ? String(res.error) : crs.error ? crs.error.message : "");
    setGlobalCert(res.globalCert);
    setGlobalPoster(res.globalPoster);
    setOverrides(res.courseOverrides || []);
    setCourses(crs.data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const courseTitle = (id) => courses.find((c) => c.id === id)?.title || "Course";
  const overrideFor = (type, courseId) => overrides.find((o) => o.type === type && o.course_id === courseId) || null;

  function openEditor({ id = null, type, scope = "global", course_id = null, name, design }) {
    setEditing({ id, type, scope, course_id, name, design: design || defaultFor(type) });
  }

  const openGlobal = (type) => {
    const row = type === "poster" ? globalPoster : globalCert;
    openEditor({ id: row?.id, type, name: row?.name || `Default ${type}`, design: row?.design });
  };

  // A new course design starts from the current default rather than a blank page.
  const openCourse = (type, course) => {
    const row = overrideFor(type, course.id);
    const base = type === "poster" ? globalPoster : globalCert;
    openEditor({
      id: row?.id,
      type,
      scope: "course",
      course_id: course.id,
      name: row?.name || `${course.title} ${type}`,
      design: row?.design || base?.design,
    });
  };

  async function handleSave(design) {
    const { data, error } = await saveTemplate({
      id: editing.id,
      type: editing.type,
      scope: editing.scope,
      course_id: editing.course_id,
      name: editing.name,
      canvas: design.canvas,
      elements: design.elements,
      is_active: true,
    });
    if (error) return { error };
    if (!data) return { error: { message: "Nothing was saved. Your account may not have permission to change designs." } };
    // Later saves in the same session update this row instead of inserting another.
    setEditing((e) => ({ ...e, id: data.id }));
    return {};
  }

  function closeEditor() {
    setEditing(null);
    load();
  }

  async function revert() {
    const row = removing;
    const { error } = await deleteTemplate(row.id);
    if (error) return error.message || "Could not remove the design.";
    setOverrides((prev) => prev.filter((o) => o.id !== row.id));
    toast(`${courseTitle(row.course_id)} now uses the default ${row.type}`);
    return null;
  }

  // ── Full-screen editor ──────────────────────────────────────
  if (editing) {
    const data = sampleData();
    // The certificate inside a poster: this course's own certificate first, then the default.
    const certForPoster =
      editing.type === "poster"
        ? (editing.course_id && overrideFor("certificate", editing.course_id)?.design) || globalCert?.design || defaultCertificateDesign()
        : null;
    const where = editing.scope === "course" ? courseTitle(editing.course_id) : "All courses";
    return (
      <DesignEditor
        initialDesign={editing.design}
        kind={editing.type}
        title={`${TYPE_LABEL[editing.type]}: ${where}`}
        onBack={closeEditor}
        onSave={handleSave}
        certDesign={certForPoster}
        onExportPNG={(d) => exportPNG(d, data, { filename: editing.name, certDesign: certForPoster })}
        onExportPDF={(d) => exportPDF(d, data, { filename: editing.name, certDesign: certForPoster })}
      />
    );
  }

  // ── List ────────────────────────────────────────────────────
  return (
    <>
      <PageHeader
        title="Certificates & posters"
        description="One default certificate and poster apply to every course. Give a course its own design when it needs one."
      />

      {loadError && (
        <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>
          Saved designs couldn't be loaded ({loadError}). You can still preview and export, but saving may fail.
        </div>
      )}

      <div className="dt-defaults">
        {["certificate", "poster"].map((type) => {
          const row = type === "poster" ? globalPoster : globalCert;
          return (
            <section key={type} className="dt-card">
              <button type="button" className="dt-thumb" onClick={() => openGlobal(type)} aria-label={`Edit the default ${type}`}>
                {loading ? (
                  <Skeleton height={type === "poster" ? 200 : 150} />
                ) : (
                  <DesignRenderer design={row?.design || defaultFor(type)} data={sampleData()} width={type === "poster" ? 160 : 282} showPlaceholders />
                )}
              </button>
              <div className="dt-card-body">
                <div className="dt-card-title">
                  Default {type === "poster" ? "poster" : "certificate"}
                  {!loading && (row ? <Badge tone="success">Customised</Badge> : <Badge>Built-in</Badge>)}
                </div>
                <p className="dt-card-text">
                  {type === "poster"
                    ? "The shareable congratulations image a student gets with their certificate."
                    : "What a student receives when they finish every task in a course."}
                </p>
                {row?.updated_at && <p className="dt-card-meta">Last saved {new Date(row.updated_at).toLocaleDateString()}</p>}
                <Button variant="primary" onClick={() => openGlobal(type)} disabled={loading}>
                  {row ? "Edit design" : "Customise"}
                </Button>
              </div>
            </section>
          );
        })}
      </div>

      <Panel title="Course designs" bodyClassName="dt-flush">
        {loading ? (
          <div style={{ padding: 16 }}>
            <Skeleton height={36} style={{ marginBottom: 12 }} />
            <Skeleton height={36} />
          </div>
        ) : courses.length === 0 ? (
          <EmptyState title="No courses yet">Course designs appear once you create a course.</EmptyState>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Certificate</th>
                <th>Poster</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="adm-cell-primary"><span className="adm-person-name">{c.title}</span></td>
                  {["certificate", "poster"].map((type) => {
                    const row = overrideFor(type, c.id);
                    return (
                      <td key={type} data-label={type === "poster" ? "Poster" : "Certificate"}>
                        <span className="dt-cell">
                          {row ? <Badge tone="violet">Own design</Badge> : <span className="adm-cell-muted">Uses default</span>}
                          <span className="dt-cell-actions">
                            <Button variant="ghost" onClick={() => openCourse(type, c)}>{row ? "Edit" : "Customise"}</Button>
                            {row && (
                              <Button variant="ghost" className="dt-danger" onClick={() => setRemoving(row)}>Use default</Button>
                            )}
                          </span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <p className="adm-help dt-foot">
        In any design, text can be the same for everyone or use fields such as the student's name, course and
        certificate ID. Logos and signatures are added as images.
      </p>

      {removing && (
        <RevertDialog
          title={`Use the default ${removing.type} for ${courseTitle(removing.course_id)}?`}
          onConfirm={revert}
          onClose={() => setRemoving(null)}
        />
      )}
      {toastNode}
    </>
  );
}

function RevertDialog({ title, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true);
    const err = await onConfirm();
    setBusy(false);
    if (err) setError(err);
    else onClose();
  };
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="danger" onClick={go} disabled={busy}>{busy ? "Removing…" : "Delete course design"}</Button>
        </>
      }
    >
      <p>This course's own design is deleted and students see the default design instead. This can't be undone.</p>
      {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 14 }}>{error}</div>}
    </Dialog>
  );
}
