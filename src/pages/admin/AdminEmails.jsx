import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton, Segment, Dialog, Field, Switch, useToast } from "../../components/admin/ui";
import { timeAgo } from "../../components/admin/format";
import Icon from "../../components/Icon";
import {
  TEMPLATES,
  CUSTOM_DEFAULT,
  DEFAULT_FOOTER,
  buttonHtml,
  renderEmail,
  unknownFillIns,
} from "../../../supabase/functions/_shared/emailTemplates.js";
import "./AdminEmails.css";

// Admin → Emails (super admins). Every email the site sends is listed here.
// The default text lives in supabase/functions/_shared/emailTemplates.js;
// saving writes a row to email_templates (migration 0031), which the
// send-emails function uses instead. Custom emails are written here and sent
// by hand to one person or a group.

const SITE = typeof window !== "undefined" ? window.location.origin : "";

const PAGES = [
  ["/dashboard", "Dashboard"],
  ["/pricing", "Prices"],
  ["/my-plan", "My plan"],
  ["/profile", "Profile"],
  ["/parent", "Parent page"],
  ["/courses", "Courses"],
  ["/simulation", "Robot lab"],
  ["/try", "Try it free"],
  ["/schools", "For schools"],
  ["/login", "Sign in"],
];

const AUDIENCES = [
  { value: "one", label: "One person" },
  { value: "students", label: "Students" },
  { value: "parents", label: "Parents" },
  { value: "teachers", label: "Teachers" },
  { value: "schools", label: "Schools" },
  { value: "everyone", label: "Everyone" },
];

const STATUS_TONE = { sent: "success", queued: "info", sending: "info", failed: "danger", skipped: "neutral" };

const slug = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

function draftFrom(base, row) {
  return {
    name: row?.name || base?.name || "",
    subject: row?.subject ?? base?.subject ?? "",
    body: row?.body ?? base?.body ?? "",
    footer: row?.footer ?? base?.footer ?? "",
    enabled: row ? row.enabled : true,
  };
}

export default function AdminEmails() {
  const { profile } = useAuth();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("welcome");
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from("email_templates").select("*").order("name");
    setError(err ? err.message : "");
    setRows(Array.isArray(data) ? data : []);
    return Array.isArray(data) ? data : [];
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const byKey = useMemo(() => new Map((rows || []).map((r) => [r.key, r])), [rows]);
  const customs = useMemo(() => (rows || []).filter((r) => r.is_custom), [rows]);

  const base = TEMPLATES.find((t) => t.key === selected) || null;
  const row = byKey.get(selected) || null;
  const isCustom = !base;
  const info = base || { ...CUSTOM_DEFAULT, key: selected, name: row?.name || "", when: "You send it by hand from this page." };

  // Load the selected email into the editor (once rows have arrived).
  useEffect(() => {
    if (!rows) return;
    if (!base && !byKey.get(selected)) {
      setSelected("welcome");
      return;
    }
    setDraft(draftFrom(base || CUSTOM_DEFAULT, byKey.get(selected)));
    // Only when the selection or the saved rows change, not on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, rows]);

  const saved = useMemo(() => draftFrom(base || CUSTOM_DEFAULT, row), [base, row]);
  const dirty = !!draft && ["name", "subject", "body", "footer", "enabled"].some((k) => draft[k] !== saved[k]);
  const edited = (key) => {
    const r = byKey.get(key);
    return !!r && (r.subject !== null || r.body !== null || r.footer !== null);
  };

  function pick(key) {
    if (key === selected) return;
    if (dirty && !window.confirm("You have changes that aren't saved. Leave this email and lose them?")) return;
    setSelected(key);
  }

  async function save() {
    if (!draft) return;
    if (!draft.subject.trim() || !draft.body.trim()) return showToast("The subject and the message can't be empty.", "error");
    if (isCustom && !draft.name.trim()) return showToast("Give the email a name.", "error");
    if (base?.alwaysOn && !/\{\{\s*(action_url|code)\s*\}\}/.test(draft.body)) {
      return showToast("Add the {{action_url}} button or the {{code}}: without it people can't use this email.", "error");
    }
    setSaving(true);
    const same = (k) => base && draft[k] === (base[k] ?? "");
    const payload = {
      key: selected,
      name: isCustom ? draft.name.trim() : base.name,
      subject: same("subject") ? null : draft.subject,
      body: same("body") ? null : draft.body,
      footer: same("footer") || !draft.footer.trim() ? null : draft.footer.trim(),
      enabled: draft.enabled,
      is_custom: isCustom,
    };
    let err;
    if (!isCustom && payload.subject === null && payload.body === null && payload.footer === null && payload.enabled) {
      // Back to the default text: no row needed.
      ({ error: err } = row ? await supabase.from("email_templates").delete().eq("key", selected) : { error: null });
    } else {
      ({ error: err } = await supabase.from("email_templates").upsert(payload, { onConflict: "key" }));
    }
    setSaving(false);
    if (err) return showToast(err.message, "error");
    await load();
    showToast(draft.enabled ? "Saved. New emails use this version." : "Saved. This email is switched off.");
  }

  async function resetToDefault() {
    setConfirmReset(false);
    const { error: err } = await supabase.from("email_templates").delete().eq("key", selected);
    if (err) return showToast(err.message, "error");
    await load();
    showToast("Back to the original text.");
  }

  async function deleteCustom() {
    setConfirmDelete(false);
    const { error: err } = await supabase.from("email_templates").delete().eq("key", selected);
    if (err) return showToast(err.message, "error");
    setSelected("welcome");
    await load();
    showToast("Email deleted.");
  }

  async function sendTest() {
    if (dirty) return showToast("Save first: the test uses the saved version.", "error");
    const { data, error: err } = await supabase.rpc("send_test_email", { p_key: selected, p_data: info.sample || {} });
    if (err) return showToast(err.message, "error");
    showToast(`Test sent to ${data}. It arrives in a minute; check spam too.`);
  }

  async function createCustom(name) {
    const key = `custom_${slug(name) || "email"}_${Math.random().toString(36).slice(2, 6)}`;
    const { error: err } = await supabase.from("email_templates").insert({
      key,
      name: name.trim(),
      subject: CUSTOM_DEFAULT.subject,
      body: CUSTOM_DEFAULT.body,
      is_custom: true,
      enabled: true,
    });
    if (err) return showToast(err.message, "error");
    setCreating(false);
    await load();
    setSelected(key);
  }

  const groups = useMemo(() => {
    const out = [];
    for (const t of TEMPLATES) {
      let g = out.find((x) => x.name === t.group);
      if (!g) out.push((g = { name: t.group, items: [] }));
      g.items.push({ key: t.key, name: t.name });
    }
    return out;
  }, []);

  return (
    <>
      <PageHeader
        title="Emails"
        description="Change the text of every email the site sends, switch emails off, or write your own and send it to a group."
        actions={<Button variant="primary" onClick={() => setCreating(true)}>New email</Button>}
      />

      {error && (
        <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>
          Couldn't load saved emails: {error}. If it says the table doesn't exist, run{" "}
          <code>supabase/migrations/0031_email_templates.sql</code>. Until then, every email uses its original text.
        </div>
      )}

      <div className="em-layout">
        <nav className="em-list" aria-label="Emails">
          {groups.map((g) => (
            <div key={g.name} className="em-group">
              <div className="em-group-title">{g.name}</div>
              {g.items.map((it) => (
                <ListItem
                  key={it.key}
                  name={it.name}
                  active={selected === it.key}
                  onClick={() => pick(it.key)}
                  badge={byKey.get(it.key)?.enabled === false ? ["neutral", "Off"] : edited(it.key) ? ["violet", "Edited"] : null}
                />
              ))}
            </div>
          ))}
          <div className="em-group">
            <div className="em-group-title">Your own emails</div>
            {!rows ? (
              <Skeleton height={34} />
            ) : customs.length === 0 ? (
              <p className="em-list-empty">None yet. Use New email to write one, like news or an offer.</p>
            ) : (
              customs.map((r) => (
                <ListItem
                  key={r.key}
                  name={r.name || r.key}
                  active={selected === r.key}
                  onClick={() => pick(r.key)}
                  badge={r.enabled ? null : ["neutral", "Off"]}
                />
              ))
            )}
          </div>
        </nav>

        {!rows || !draft ? (
          <div>
            <Skeleton height={60} style={{ marginBottom: 12 }} />
            <Skeleton height={320} />
          </div>
        ) : (
          <Editor
            key={selected}
            info={info}
            isCustom={isCustom}
            draft={draft}
            setDraft={setDraft}
            dirty={dirty}
            saving={saving}
            canReset={!isCustom && !!row}
            onSave={save}
            onDiscard={() => setDraft(saved)}
            onReset={() => setConfirmReset(true)}
            onDelete={() => setConfirmDelete(true)}
            onTest={sendTest}
            onSend={() => (dirty ? showToast("Save first, then send.", "error") : setSending(true))}
            myEmail={profile?.email}
          />
        )}
      </div>

      {creating && <NewEmailDialog onClose={() => setCreating(false)} onCreate={createCustom} />}
      {sending && (
        <SendDialog
          emailKey={selected}
          name={draft?.name}
          onClose={() => setSending(false)}
          onSent={(n) => {
            setSending(false);
            showToast(n === 1 ? "Sent to 1 person." : `Sending to ${n} people. It can take a few minutes.`);
          }}
        />
      )}
      {confirmReset && (
        <Dialog
          title="Go back to the original text?"
          onClose={() => setConfirmReset(false)}
          footer={
            <>
              <Button onClick={() => setConfirmReset(false)}>Cancel</Button>
              <Button variant="danger" onClick={resetToDefault}>Use the original</Button>
            </>
          }
        >
          <p>Your changes to “{info.name}” are removed and the original text is used again. The email is also switched back on.</p>
        </Dialog>
      )}
      {confirmDelete && (
        <Dialog
          title="Delete this email?"
          onClose={() => setConfirmDelete(false)}
          footer={
            <>
              <Button onClick={() => setConfirmDelete(false)}>Cancel</Button>
              <Button variant="danger" onClick={deleteCustom}>Delete</Button>
            </>
          }
        >
          <p>“{draft?.name}” is deleted. Emails already sent aren't affected. This can't be undone.</p>
        </Dialog>
      )}
      {toast}
    </>
  );
}

function ListItem({ name, active, onClick, badge }) {
  return (
    <button type="button" className={`em-item${active ? " em-item-active" : ""}`} onClick={onClick} aria-current={active ? "true" : undefined}>
      <span className="em-item-name">{name}</span>
      {badge && <Badge tone={badge[0]}>{badge[1]}</Badge>}
    </button>
  );
}

function Editor({ info, isCustom, draft, setDraft, dirty, saving, canReset, onSave, onDiscard, onReset, onDelete, onTest, onSend, myEmail }) {
  const [mode, setMode] = useState("visual");
  const [width, setWidth] = useState("desktop");
  const [linkDialog, setLinkDialog] = useState(null); // "link" | "button"
  const editorRef = useRef(null);
  const subjectRef = useRef(null);
  const htmlRef = useRef(null);
  const savedRange = useRef(null);
  const lastField = useRef("body");

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  // Put the body into the visual editor when it opens or the mode switches.
  // While typing, the editor owns its HTML, so React doesn't overwrite it.
  useEffect(() => {
    if (mode === "visual" && editorRef.current && editorRef.current.innerHTML !== draft.body) {
      editorRef.current.innerHTML = draft.body;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Discard and reset change the draft from outside; show it.
  const lastBody = useRef(draft.body);
  useEffect(() => {
    if (mode === "visual" && editorRef.current && draft.body !== lastBody.current && editorRef.current.innerHTML !== draft.body) {
      editorRef.current.innerHTML = draft.body;
    }
    lastBody.current = draft.body;
  }, [draft.body, mode]);

  function syncFromEditor() {
    if (editorRef.current) set("body", editorRef.current.innerHTML);
  }

  function rememberSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && editorRef.current?.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    }
  }

  function restoreSelection() {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (savedRange.current && el.contains(savedRange.current.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    } else {
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  }

  function exec(cmd, value = null) {
    restoreSelection();
    document.execCommand(cmd, false, value);
    rememberSelection();
    syncFromEditor();
  }

  function insertHtml(html) {
    if (mode === "html") {
      const ta = htmlRef.current;
      const start = ta?.selectionStart ?? draft.body.length;
      const end = ta?.selectionEnd ?? draft.body.length;
      set("body", draft.body.slice(0, start) + html + draft.body.slice(end));
      return;
    }
    // Inserted as nodes, not with execCommand("insertHTML"): Chrome rewrites
    // inline styles that way (it drops text-decoration:none from buttons).
    const el = editorRef.current;
    restoreSelection();
    const sel = window.getSelection();
    if (!el || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const frag = tpl.content;
    const last = frag.lastChild;
    const isBlock = /^\s*<(p|hr|h\d|ul|ol|div|table)\b/i.test(html);
    let block = isBlock ? range.startContainer : null;
    while (block && block !== el && !(block.nodeType === 1 && /^(P|H\d|LI|UL|OL|DIV|TABLE)$/.test(block.nodeName) && block.parentNode === el)) {
      block = block.parentNode;
    }
    if (isBlock && block && block !== el) {
      // A block goes after the paragraph the cursor is in, not inside it.
      block.after(frag);
    } else {
      range.deleteContents();
      range.insertNode(frag);
    }
    if (last) {
      const r = document.createRange();
      r.setStartAfter(last);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
    }
    rememberSelection();
    syncFromEditor();
  }

  function insertFillIn(key) {
    const token = `{{${key}}}`;
    if (lastField.current === "subject") {
      const el = subjectRef.current;
      const start = el?.selectionStart ?? draft.subject.length;
      const end = el?.selectionEnd ?? draft.subject.length;
      set("subject", draft.subject.slice(0, start) + token + draft.subject.slice(end));
      return;
    }
    if (mode === "html") return insertHtml(token);
    exec("insertText", token);
  }

  function onPaste(e) {
    // Paste as plain text: text copied from Word or a web page brings
    // styles that look wrong in email.
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
    syncFromEditor();
  }

  const vars = info.vars || CUSTOM_DEFAULT.vars;
  const textVars = vars.filter((v) => !v.block);
  const blockVars = vars.filter((v) => v.block);
  const unknown = useMemo(() => unknownFillIns(`${draft.subject} ${draft.body}`, vars), [draft.subject, draft.body, vars]);

  const preview = useMemo(
    () => renderEmail(info.key, info.sample || {}, SITE, { subject: draft.subject, body: draft.body, footer: draft.footer || null }),
    [info.key, info.sample, draft.subject, draft.body, draft.footer]
  );

  return (
    <div className="em-editor">
      <Panel
        title={isCustom ? draft.name || "New email" : info.name}
        action={
          info.alwaysOn ? null : (
            <Switch
              checked={draft.enabled}
              onChange={(v) => set("enabled", v)}
              label={draft.enabled ? "Sending" : "Switched off"}
            />
          )
        }
      >
        <p className="em-when">
          <Icon name="clock" size={14} /> {info.when}
        </p>
        {info.alwaysOn && (
          <p className="em-hint" style={{ marginTop: -8, marginBottom: 14 }}>
            Always sent: people need it to get into their account. Keep the {"{{action_url}}"} button, or the email has
            nothing to click.
          </p>
        )}
        {info.alwaysOn && !/\{\{\s*(action_url|code)\s*\}\}/.test(draft.body) && (
          <div className="adm-notice adm-notice-warn" style={{ marginBottom: 14 }}>
            This email has no {"{{action_url}}"} link or {"{{code}}"}, so people can't use it. Add one before you save.
          </div>
        )}
        {!draft.enabled && (
          <div className="adm-notice adm-notice-warn" style={{ marginBottom: 14 }}>
            {isCustom
              ? "Switched off: it can't be sent until you switch it on."
              : "Switched off: after you save, this email is no longer sent. Tests still work."}
          </div>
        )}

        {isCustom && (
          <Field label="Name (only you see it)">
            {(id) => <input id={id} className="adm-input" value={draft.name} maxLength={80} onChange={(e) => set("name", e.target.value)} />}
          </Field>
        )}

        <Field label="Subject" help="Click a fill-in on the right to add it where the cursor is.">
          {(id) => (
            <input
              id={id}
              ref={subjectRef}
              className="adm-input"
              value={draft.subject}
              maxLength={300}
              onFocus={() => (lastField.current = "subject")}
              onChange={(e) => set("subject", e.target.value)}
            />
          )}
        </Field>

        <div className="adm-field">
          <div className="em-body-head">
            <span className="adm-label" id="em-body-label">Message</span>
            <Segment
              label="Editor mode"
              value={mode}
              onChange={(m) => {
                if (m === "html" && editorRef.current) set("body", editorRef.current.innerHTML);
                setMode(m);
              }}
              options={[
                { value: "visual", label: "Design" },
                { value: "html", label: "HTML" },
              ]}
            />
          </div>

          <div className="em-toolbar" role="toolbar" aria-label="Formatting">
            <ToolBtn label="Bold" onClick={() => exec("bold")} disabled={mode === "html"}><b>B</b></ToolBtn>
            <ToolBtn label="Italic" onClick={() => exec("italic")} disabled={mode === "html"}><i>I</i></ToolBtn>
            <ToolBtn label="Heading" onClick={() => exec("formatBlock", "<h3>")} disabled={mode === "html"}>H</ToolBtn>
            <ToolBtn label="Normal text" onClick={() => exec("formatBlock", "<p>")} disabled={mode === "html"}>¶</ToolBtn>
            <ToolBtn label="Bulleted list" onClick={() => exec("insertUnorderedList")} disabled={mode === "html"}>•</ToolBtn>
            <ToolBtn label="Numbered list" onClick={() => exec("insertOrderedList")} disabled={mode === "html"}>1.</ToolBtn>
            <span className="em-tool-sep" />
            <ToolBtn label="Add a link" onClick={() => { rememberSelection(); setLinkDialog("link"); }} disabled={mode === "html"}>Link</ToolBtn>
            <ToolBtn label="Add a button" onClick={() => { rememberSelection(); setLinkDialog("button"); }}>Button</ToolBtn>
            <ToolBtn label="Add a line" onClick={() => insertHtml('<hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0">')}>Line</ToolBtn>
            <ToolBtn label="Remove formatting" onClick={() => exec("removeFormat")} disabled={mode === "html"}>Clear</ToolBtn>
          </div>

          {mode === "visual" ? (
            <div
              ref={editorRef}
              className="em-visual"
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-labelledby="em-body-label"
              onInput={syncFromEditor}
              onFocus={() => (lastField.current = "body")}
              onKeyUp={rememberSelection}
              onMouseUp={rememberSelection}
              onBlur={rememberSelection}
              onPaste={onPaste}
            />
          ) : (
            <textarea
              ref={htmlRef}
              className="adm-textarea em-html"
              value={draft.body}
              spellCheck={false}
              aria-labelledby="em-body-label"
              onFocus={() => (lastField.current = "body")}
              onChange={(e) => set("body", e.target.value)}
            />
          )}
        </div>

        <Field label="Small print at the bottom" help={`Leave empty for: “${info.footer || DEFAULT_FOOTER}”`}>
          {(id) => (
            <input
              id={id}
              className="adm-input"
              value={draft.footer}
              maxLength={300}
              placeholder={info.footer || DEFAULT_FOOTER}
              onChange={(e) => set("footer", e.target.value)}
            />
          )}
        </Field>

        {unknown.length > 0 && (
          <div className="adm-notice adm-notice-warn" style={{ marginTop: 14 }}>
            This email doesn't have {unknown.map((u) => `{{${u}}}`).join(", ")}, so {unknown.length === 1 ? "it stays" : "they stay"} empty. Use the fill-ins listed on the right.
          </div>
        )}

        <div className="em-actions">
          <Button variant="primary" onClick={onSave} disabled={!dirty || saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button onClick={onDiscard} disabled={!dirty || saving}>Undo changes</Button>
          <Button onClick={onTest} title={myEmail ? `Sends the saved version to ${myEmail}` : undefined}>Send me a test</Button>
          {isCustom && <Button onClick={onSend}>Send…</Button>}
          <span className="em-actions-spacer" />
          {canReset && <Button variant="ghost" onClick={onReset}>Use the original</Button>}
          {isCustom && <Button variant="danger" onClick={onDelete}>Delete</Button>}
        </div>
      </Panel>

      <div className="em-side">
        <Panel title="Fill-ins" bodyClassName="adm-panel-body em-vars">
          <p className="em-hint">Replaced with each person's details when the email is sent.</p>
          {textVars.map((v) => (
            <button type="button" key={v.key} className="em-var" onMouseDown={(e) => e.preventDefault()} onClick={() => insertFillIn(v.key)}>
              <code>{`{{${v.key}}}`}</code>
              <span>{v.label}</span>
            </button>
          ))}
          {blockVars.length > 0 && <div className="em-var-head">Ready-made blocks (message only)</div>}
          {blockVars.map((v) => (
            <button
              type="button"
              key={v.key}
              className="em-var"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                lastField.current = "body";
                insertFillIn(v.key);
              }}
            >
              <code>{`{{${v.key}}}`}</code>
              <span>{v.label}</span>
            </button>
          ))}
        </Panel>

        <Panel
          title="Preview"
          action={
            <Segment
              label="Preview width"
              value={width}
              onChange={setWidth}
              options={[
                { value: "desktop", label: "Computer" },
                { value: "phone", label: "Phone" },
              ]}
            />
          }
          bodyClassName="adm-panel-body em-preview-body"
        >
          <div className="em-preview-subject">
            <span>Subject</span> {preview?.subject || "(empty)"}
          </div>
          <iframe
            title="Email preview"
            className={`em-preview${width === "phone" ? " em-preview-phone" : ""}`}
            sandbox=""
            srcDoc={preview?.html || ""}
          />
          <p className="em-hint">Filled with example details. Real emails use each person's own.</p>
        </Panel>

        <RecentSends emailKey={info.key} />
      </div>

      {linkDialog && (
        <LinkDialog
          kind={linkDialog}
          onClose={() => setLinkDialog(null)}
          onDone={({ href, label }) => {
            setLinkDialog(null);
            if (linkDialog === "button") insertHtml(buttonHtml(escAttr(href), escAttr(label)));
            else {
              const sel = savedRange.current && !savedRange.current.collapsed;
              if (sel && !label) exec("createLink", href);
              else insertHtml(`<a href="${escAttr(href)}">${escAttr(label || href)}</a>`);
            }
          }}
        />
      )}
    </div>
  );
}

function ToolBtn({ label, onClick, disabled, children }) {
  return (
    <button
      type="button"
      className="em-tool"
      title={label}
      aria-label={label}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function LinkDialog({ kind, onClose, onDone }) {
  const [label, setLabel] = useState(kind === "button" ? "Open Ignite Lab" : "");
  const [page, setPage] = useState("/dashboard");
  const [url, setUrl] = useState("https://");
  const external = page === "other";
  const href = external ? url.trim() : `{{site_url}}${page}`;
  const valid = external ? /^(https?:\/\/|mailto:)\S+$/i.test(url.trim()) : true;
  return (
    <Dialog
      title={kind === "button" ? "Add a button" : "Add a link"}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!valid || (kind === "button" && !label.trim())}
            onClick={() => onDone({ href, label: label.trim() })}
          >
            Add
          </Button>
        </>
      }
    >
      <Field label={kind === "button" ? "Button text" : "Link text"} help={kind === "link" ? "Leave empty to use the text you selected." : undefined}>
        {(id) => <input id={id} className="adm-input" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} />}
      </Field>
      <Field label="Opens">
        {(id) => (
          <select id={id} className="adm-select" value={page} onChange={(e) => setPage(e.target.value)}>
            {PAGES.map(([p, l]) => (
              <option key={p} value={p}>{`${l} (${p})`}</option>
            ))}
            <option value="other">Another website or email address…</option>
          </select>
        )}
      </Field>
      {external && (
        <Field label="Address" help="Starts with https:// (or mailto: for an email address).">
          {(id) => <input id={id} className="adm-input" value={url} onChange={(e) => setUrl(e.target.value)} />}
        </Field>
      )}
    </Dialog>
  );
}

function NewEmailDialog({ onClose, onCreate }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      title="New email"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!name.trim() || busy}
            onClick={async () => {
              setBusy(true);
              await onCreate(name);
              setBusy(false);
            }}
          >
            Create
          </Button>
        </>
      }
    >
      <Field label="Name" help="For you, like “Eid offer” or “New course: Arduino”. You write the subject and message next.">
        {(id) => (
          <input
            id={id}
            className="adm-input"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && name.trim() && onCreate(name)}
          />
        )}
      </Field>
    </Dialog>
  );
}

function SendDialog({ emailKey, name, onClose, onSent }) {
  const [audience, setAudience] = useState("one");
  const [to, setTo] = useState("");
  const [count, setCount] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    setErr("");
    if (audience === "one") return setCount(1);
    setCount(null);
    let live = true;
    supabase.rpc("custom_email_audience_count", { p_audience: audience }).then(({ data, error }) => {
      if (!live) return;
      if (error) setErr(error.message);
      else setCount(Number(data) || 0);
    });
    return () => {
      live = false;
    };
  }, [audience]);

  const validTo = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to.trim());
  const tooMany = count !== null && count > 300;
  const canSend = !busy && count !== null && count > 0 && !tooMany && (audience !== "one" || validTo);

  async function send() {
    setBusy(true);
    setErr("");
    const { data, error } = await supabase.rpc("send_custom_email", {
      p_key: emailKey,
      p_audience: audience,
      p_to: audience === "one" ? to.trim() : null,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    onSent(Number(data) || 0);
  }

  return (
    <Dialog
      title={`Send “${name}”`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!canSend} onClick={send}>
            {busy ? "Sending…" : audience === "one" ? "Send" : count ? `Send to ${count.toLocaleString("en-US")} people` : "Send"}
          </Button>
        </>
      }
    >
      <Field label="Send to">
        {(id) => (
          <select id={id} className="adm-select" value={audience} onChange={(e) => setAudience(e.target.value)}>
            {AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </select>
        )}
      </Field>
      {audience === "one" ? (
        <Field label="Email address">
          {(id) => <input id={id} type="email" className="adm-input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@example.com" />}
        </Field>
      ) : (
        <p className="em-hint" style={{ marginTop: 14 }}>
          {count === null
            ? "Counting…"
            : count === 0
            ? "Nobody is in this group yet."
            : `${count.toLocaleString("en-US")} ${count === 1 ? "person" : "people"} with an active account.`}
        </p>
      )}
      {tooMany && (
        <div className="adm-notice adm-notice-warn" style={{ marginTop: 12 }}>
          The email service sends at most 300 emails a day, so a group this big can't be sent at once. Pick a smaller group.
        </div>
      )}
      {audience !== "one" && !tooMany && count > 0 && (
        <p className="em-hint">Each email is sent once and can't be called back. Send yourself a test first.</p>
      )}
      {err && (
        <div className="adm-notice adm-notice-danger" style={{ marginTop: 12 }}>
          {err}
        </div>
      )}
    </Dialog>
  );
}

function RecentSends({ emailKey }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setRows(null);
    supabase
      .from("email_outbox")
      .select("id, to_email, status, error, created_at, sent_at")
      .eq("template", emailKey)
      .order("created_at", { ascending: false })
      .limit(15)
      .then(({ data }) => live && setRows(data || []));
    return () => {
      live = false;
    };
  }, [emailKey, open]);

  return (
    <Panel
      title="Recently sent"
      action={
        <Button variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Hide" : "Show"}
        </Button>
      }
    >
      {!open ? (
        <p className="em-hint">The last 15 of this email, with any errors.</p>
      ) : !rows ? (
        <Skeleton height={60} />
      ) : rows.length === 0 ? (
        <EmptyState title="None sent yet" />
      ) : (
        <ul className="em-recent">
          {rows.map((r) => (
            <li key={r.id}>
              <span className="em-recent-to">{r.to_email}</span>
              <Badge tone={STATUS_TONE[r.status] || "neutral"}>{r.status}</Badge>
              <span className="em-recent-when">{timeAgo(r.sent_at || r.created_at)}</span>
              {r.error && r.status !== "sent" && <span className="em-recent-err">{r.error}</span>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
