import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import {
  PageHeader,
  Panel,
  Button,
  EmptyState,
  Skeleton,
  Field,
  useToast,
} from "../components/admin/ui";
import "./SiteSettings.css";

// Sections of the public site. The home page text (hero, features, how it
// works, pricing heading, call to action, footer text, colours, partner
// logos) used to be edited here; the new landing page keeps it in
// src/i18n/strings/landing.js (English and Bangla), so those sections are gone.
const SECTIONS = [
  { key: "general", label: "General", desc: "Site name and tagline (used on certificates and designs), and analytics ids." },
  { key: "footer", label: "Contact", desc: "WhatsApp, phone and email shown on the home, pricing and school pages." },
  { key: "pricing", label: "Pricing", desc: "Plans and prices are under Subscriptions.", managed: "pricing" },
  { key: "payments", label: "Payments", desc: "Where members send money (taka and US dollars), and the QR code they scan. Who gets which feature is set under Subscriptions." },
];

// Old landing-page settings the new home page no longer reads. They stay in
// the database (nothing is deleted) but are not shown, so nobody edits text
// that appears nowhere.
const RETIRED = new Set(["footer_description", "footer_copyright", "footer_made_in", "pricing_title", "pricing_subtitle"]);

const SELECT_LABELS = {
  free: "Free for all students",
  paid: "Paid plan required",
  restricted: "Teachers and admins only",
};

export default function SiteSettings() {
  const [settings, setSettings] = useState([]);
  const [saved, setSaved] = useState({}); // key -> value as stored
  const [values, setValues] = useState({}); // key -> value being edited
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState("general");
  const [toast, showToast] = useToast();

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("site_settings").select("*").order("sort_order");
    if (error) {
      setLoadError(error.message);
    } else {
      setLoadError("");
      const vals = {};
      (data || []).forEach((s) => {
        vals[s.setting_key] = s.setting_value || "";
      });
      setSettings(data || []);
      setSaved(vals);
      setValues(vals);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const dirtyKeys = useMemo(
    () => Object.keys(values).filter((k) => values[k] !== saved[k]),
    [values, saved]
  );
  const dirtySections = useMemo(() => {
    const set = new Set();
    for (const s of settings) if (dirtyKeys.includes(s.setting_key)) set.add(s.category);
    return set;
  }, [settings, dirtyKeys]);

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    if (dirtyKeys.length === 0) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirtyKeys.length]);

  async function handleSave() {
    setSaving(true);
    const keys = [...dirtyKeys];
    const results = await Promise.all(
      keys.map((key) =>
        supabase.from("site_settings").update({ setting_value: values[key] }).eq("setting_key", key).select("setting_key")
      )
    );
    const ok = [];
    const failed = [];
    results.forEach((res, i) => {
      // An update that RLS silently blocks returns no error and no rows.
      if (res.error || !res.data?.length) failed.push({ key: keys[i], error: res.error });
      else ok.push(keys[i]);
    });
    setSaved((prev) => {
      const next = { ...prev };
      ok.forEach((k) => {
        next[k] = values[k];
      });
      return next;
    });
    setSaving(false);
    if (failed.length) {
      showToast(
        `${failed.length} of ${keys.length} changes didn't save${failed[0].error ? `: ${failed[0].error.message}` : " (permission denied)"}`,
        "error"
      );
    } else {
      showToast(keys.length === 1 ? "Change saved" : `${keys.length} changes saved`);
    }
  }

  function discard() {
    setValues(saved);
  }

  const section = SECTIONS.find((s) => s.key === active) || SECTIONS[0];
  const sectionSettings = settings.filter((s) => s.category === active && !RETIRED.has(s.setting_key));

  return (
    <div className={dirtyKeys.length ? "ss-has-savebar" : undefined}>
      <PageHeader
        title="Site settings"
        description="Edit the text, colours, plans and access rules visitors see on the public site."
      />

      <div className="ss-layout">
        <nav className="ss-sections" aria-label="Settings sections">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              className={`ss-section-btn${s.key === active ? " ss-section-btn-active" : ""}`}
              aria-current={s.key === active ? "true" : undefined}
              onClick={() => setActive(s.key)}
            >
              {s.label}
              {dirtySections.has(s.key) && <span className="ss-dot" aria-label="unsaved changes" />}
            </button>
          ))}
        </nav>

        <div className="ss-content">
          <Panel title={section.label} action={<span className="adm-help ss-panel-desc">{section.desc}</span>}>
            {loadError ? (
              <EmptyState title="Settings didn't load" action={<Button onClick={fetchSettings}>Try again</Button>}>
                {loadError}
              </EmptyState>
            ) : loading ? (
              <div style={{ display: "grid", gap: 16 }}>
                <Skeleton height={16} width="30%" />
                <Skeleton height={36} />
                <Skeleton height={16} width="40%" />
                <Skeleton height={36} />
              </div>
            ) : sectionSettings.length === 0 && !section.managed ? (
              <EmptyState title="Nothing to edit here yet" />
            ) : sectionSettings.length === 0 ? (
              <p className="adm-help" style={{ marginTop: 0 }}>
                Everything in this section is managed below.
              </p>
            ) : (
              sectionSettings.map((s) => (
                <SettingField
                  key={s.id}
                  setting={s}
                  value={values[s.setting_key] ?? ""}
                  changed={values[s.setting_key] !== saved[s.setting_key]}
                  onChange={(v) => setValues((prev) => ({ ...prev, [s.setting_key]: v }))}
                />
              ))
            )}
          </Panel>

          {section.managed === "pricing" && (
            <Panel title="Plans and prices">
              <p className="adm-help" style={{ margin: 0 }}>
                Plans, prices, custom packages, trials and coupons are managed under{" "}
                <Link className="adm-link" to="/admin/subscriptions?tab=plans">Subscriptions</Link>. The home page shows the Free plan and the bundles
                from there, with each plan's highlight label (for example "Most popular"); the full list is on the{" "}
                <Link className="adm-link" to="/pricing">pricing page</Link>.
              </p>
            </Panel>
          )}
          {active === "general" && (
            <Panel title="Home page text">
              <p className="adm-help" style={{ margin: 0 }}>
                The home page text is part of the app now, in English and Bangla, in <code>src/i18n/strings/landing.js</code>.
                Prices on the home page come from <Link className="adm-link" to="/admin/subscriptions?tab=plans">Subscriptions</Link>, and the
                contact buttons from the Contact section here.
              </p>
            </Panel>
          )}
        </div>
      </div>

      {dirtyKeys.length > 0 && (
        <div className="ss-savebar" role="region" aria-label="Unsaved changes">
          <span className="ss-savebar-text">
            {dirtyKeys.length === 1 ? "1 unsaved change" : `${dirtyKeys.length} unsaved changes`}
          </span>
          <Button variant="ghost" onClick={discard} disabled={saving}>
            Discard
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      )}

      {toast}
    </div>
  );
}

function SettingField({ setting, value, changed, onChange }) {
  const label = (
    <>
      {setting.label}
      {changed && <span className="ss-changed">Edited</span>}
    </>
  );
  return (
    <Field label={label} help={setting.description}>
      {(id) => {
        switch (setting.setting_type) {
          case "textarea":
            return (
              <textarea
                id={id}
                className="adm-textarea"
                rows={Math.min(10, Math.max(3, (value || "").split("\n").length + 1))}
                value={value}
                onChange={(e) => onChange(e.target.value)}
              />
            );
          case "color":
            return <ColorField id={id} value={value} onChange={onChange} />;
          case "image":
            return <ImageField id={id} settingKey={setting.setting_key} value={value} onChange={onChange} />;
          case "select": {
            const opts = (setting.setting_options || "").split("|").filter(Boolean);
            return (
              <select id={id} className="adm-select" value={value} onChange={(e) => onChange(e.target.value)}>
                {opts.map((o) => (
                  <option key={o} value={o}>
                    {SELECT_LABELS[o] || o}
                  </option>
                ))}
              </select>
            );
          }
          default:
            return <input id={id} className="adm-input" value={value} onChange={(e) => onChange(e.target.value)} />;
        }
      }}
    </Field>
  );
}

// Uploads to the public site-assets bucket and stores the public URL.
// Saved with the rest of the section, like any other field.
function ImageField({ id, settingKey, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return setError("Use a PNG, JPG or WebP image.");
    if (file.size > 2 * 1024 * 1024) return setError("The image must be 2 MB or smaller.");
    setBusy(true);
    setError("");
    const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const path = `${settingKey}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("site-assets").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (upErr) return setError(`Upload failed: ${upErr.message}`);
    onChange(supabase.storage.from("site-assets").getPublicUrl(path).data.publicUrl);
  }

  return (
    <div className="ss-image">
      {value ? <img className="ss-image-preview" src={value} alt="" /> : <div className="ss-image-empty">No image</div>}
      <div className="ss-image-actions">
        <label className="adm-btn" htmlFor={id}>
          {busy ? "Uploading…" : value ? "Replace image" : "Upload image"}
        </label>
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} disabled={busy} className="sr-only" />
        {value && (
          <button type="button" className="adm-btn adm-btn-ghost" onClick={() => onChange("")}>
            Remove
          </button>
        )}
        {error && <span className="ss-image-error">{error}</span>}
      </div>
    </div>
  );
}

function ColorField({ id, value, onChange }) {
  const valid = /^#[0-9a-fA-F]{6}$/.test(value);
  return (
    <div className="ss-color">
      <input
        type="color"
        className="ss-color-swatch"
        value={valid ? value : "#000000"}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Pick colour"
      />
      <input
        id={id}
        className="adm-input ss-color-hex"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#FF6B2B"
        aria-invalid={!valid && value !== ""}
      />
    </div>
  );
}
