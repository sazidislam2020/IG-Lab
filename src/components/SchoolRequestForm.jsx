// Demo / pilot / quote request from a school, teacher, club or coaching
// centre. Works signed in or out: it calls submit_school_request(), which
// saves the request (Admin -> Schools) and emails the admins.
//
//   <SchoolRequestForm />                          full form with a heading
//   <SchoolRequestForm initialKind="pilot" compact />  one column, no heading
//   onSent(id) is called after a successful send.
import { useEffect, useId, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useLang } from "../i18n/LanguageContext";
import { track } from "../lib/analytics";
import "./admin/admin.css";
import "./SchoolRequestForm.css";

export const SCHOOL_KINDS = ["demo", "pilot", "quote", "question"];
export const SCHOOL_ROLES = [
  ["principal", "role_principal"],
  ["ict_teacher", "role_ict"],
  ["teacher", "role_teacher"],
  ["club", "role_club"],
  ["other", "role_other"],
];

const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// Bangla digits typed on a Bangla keyboard become ASCII digits.
const asciiDigits = (s) => String(s || "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

const EMPTY = { name: "", role: "", school: "", city: "", phone: "", email: "", students: "", message: "" };

export default function SchoolRequestForm({ initialKind = "demo", compact = false, source = "schools_page", onSent, defaults }) {
  const { t, lang } = useLang();
  const uid = useId();
  const [kind, setKind] = useState(SCHOOL_KINDS.includes(initialKind) ? initialKind : "demo");
  const [f, setF] = useState(() => ({ ...EMPTY, ...(defaults || {}) }));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const okRef = useRef(null);
  const formRef = useRef(null);

  useEffect(() => {
    if (sent) okRef.current?.focus();
  }, [sent]);

  const set = (k) => (e) => {
    setF((p) => ({ ...p, [k]: e.target.value }));
    if (errors[k] || (errors.contact && (k === "phone" || k === "email"))) {
      setErrors((p) => ({ ...p, [k]: undefined, contact: undefined }));
    }
  };

  function validate() {
    const e = {};
    const phone = asciiDigits(f.phone).trim();
    const email = f.email.trim();
    const students = asciiDigits(f.students).trim();
    if (f.name.trim().length < 2) e.name = t("school.err_name");
    if (!phone && !email) e.contact = t("school.err_contact");
    if (phone && !PHONE_RE.test(phone)) e.phone = t("school.err_phone");
    if (email && !EMAIL_RE.test(email)) e.email = t("school.err_email");
    if (students && !(/^\d+$/.test(students) && +students >= 1 && +students <= 100000)) e.students = t("school.err_students");
    return e;
  }

  async function submit(ev) {
    ev.preventDefault();
    setServerError("");
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      // Move focus to the first field with a problem.
      const first = ["name", "phone", "email", "students"].find((k) => e[k]) || (e.contact ? "phone" : null);
      if (first) formRef.current?.querySelector(`[name="${first}"]`)?.focus();
      return;
    }
    setBusy(true);
    const p = {
      kind,
      name: f.name.trim().slice(0, 120),
      role: f.role || null,
      school: f.school.trim().slice(0, 160) || null,
      city: f.city.trim().slice(0, 80) || null,
      phone: asciiDigits(f.phone).trim() || null,
      email: f.email.trim().toLowerCase() || null,
      students: asciiDigits(f.students).trim() || null,
      message: f.message.trim().slice(0, 2000) || null,
      lang,
    };
    const { data, error } = await supabase.rpc("submit_school_request", { p });
    setBusy(false);
    if (error) {
      setServerError(t("school.err_send", { msg: error.message }));
      return;
    }
    track("school_form_sent", { kind, source, students: p.students ? Number(p.students) : undefined });
    setSent(true);
    onSent?.(data);
  }

  if (sent) {
    return (
      <div className={`srf srf-done${compact ? " srf-compact" : ""}`} role="status" tabIndex={-1} ref={okRef}>
        <div className="srf-done-icon" aria-hidden="true">✓</div>
        <p className="srf-done-title">{t("school.ok_title")}</p>
        <p className="srf-done-body">{t("school.ok_body")}</p>
        <button
          type="button"
          className="srf-btn srf-btn-ghost"
          onClick={() => {
            setF({ ...EMPTY, ...(defaults || {}) });
            setSent(false);
          }}
        >
          {t("school.ok_again")}
        </button>
      </div>
    );
  }

  const id = (k) => `${uid}-${k}`;
  const describedBy = (k, help) => [errors[k] && id(`${k}-err`), help && id(`${k}-help`)].filter(Boolean).join(" ") || undefined;
  const fieldErr = (k) => errors[k] && <p className="srf-err" id={id(`${k}-err`)}>{errors[k]}</p>;

  return (
    <form ref={formRef} className={`srf${compact ? " srf-compact" : ""}`} onSubmit={submit} noValidate>
      {!compact && <h3 className="srf-title">{t("school.form_title")}</h3>}

      <fieldset className="srf-kinds">
        <legend className="srf-label">{t("school.f_kind")}</legend>
        <div className="srf-kind-list">
          {SCHOOL_KINDS.map((k) => (
            <label key={k} className={`srf-kind${kind === k ? " srf-kind-on" : ""}`}>
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
              <span>{t(`school.kind_${k}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="srf-grid">
        <div className="srf-field">
          <label className="srf-label" htmlFor={id("name")}>{t("school.f_name")}</label>
          <input
            id={id("name")} name="name" className="srf-input" autoComplete="name" maxLength={120} required
            value={f.name} onChange={set("name")} aria-invalid={!!errors.name} aria-describedby={describedBy("name")}
          />
          {fieldErr("name")}
        </div>

        <div className="srf-field">
          <label className="srf-label" htmlFor={id("role")}>{t("school.f_role")}</label>
          <select id={id("role")} name="role" className="srf-input" value={f.role} onChange={set("role")}>
            <option value="">–</option>
            {SCHOOL_ROLES.map(([v, k]) => <option key={v} value={v}>{t(`school.${k}`)}</option>)}
          </select>
        </div>

        <div className="srf-field">
          <label className="srf-label" htmlFor={id("school")}>{t("school.f_school")}</label>
          <input id={id("school")} name="school" className="srf-input" autoComplete="organization" maxLength={160} value={f.school} onChange={set("school")} />
        </div>

        <div className="srf-field">
          <label className="srf-label" htmlFor={id("city")}>{t("school.f_city")}</label>
          <input id={id("city")} name="city" className="srf-input" autoComplete="address-level2" maxLength={80} value={f.city} onChange={set("city")} />
        </div>

        <div className="srf-field">
          <label className="srf-label" htmlFor={id("phone")}>{t("school.f_phone")}</label>
          <input
            id={id("phone")} name="phone" className="srf-input" type="tel" inputMode="tel" autoComplete="tel" maxLength={20}
            placeholder="01XXXXXXXXX" value={f.phone} onChange={set("phone")}
            aria-invalid={!!(errors.phone || errors.contact)} aria-describedby={describedBy("phone", true)}
          />
          <p className="srf-help" id={id("phone-help")}>{t("school.f_phone_help")}</p>
          {fieldErr("phone")}
        </div>

        <div className="srf-field">
          <label className="srf-label" htmlFor={id("email")}>{t("school.f_email")}</label>
          <input
            id={id("email")} name="email" className="srf-input" type="email" inputMode="email" autoComplete="email" maxLength={160}
            value={f.email} onChange={set("email")}
            aria-invalid={!!(errors.email || errors.contact)} aria-describedby={describedBy("email")}
          />
          {fieldErr("email")}
        </div>

        <p className={`srf-span srf-contact-help${errors.contact ? " srf-err" : ""}`} role={errors.contact ? "alert" : undefined}>
          {errors.contact || t("school.f_contact_help")}
        </p>

        <div className="srf-field">
          <label className="srf-label" htmlFor={id("students")}>{t("school.f_students")}</label>
          <input
            id={id("students")} name="students" className="srf-input" inputMode="numeric" maxLength={6}
            value={f.students} onChange={set("students")} aria-invalid={!!errors.students} aria-describedby={describedBy("students")}
          />
          {fieldErr("students")}
        </div>

        <div className="srf-field srf-span">
          <label className="srf-label" htmlFor={id("message")}>
            {t("school.f_message")} <span className="srf-opt">({t("common.optional")})</span>
          </label>
          <textarea
            id={id("message")} name="message" className="srf-input srf-textarea" rows={compact ? 3 : 4} maxLength={2000}
            placeholder={t("school.f_message_ph")} value={f.message} onChange={set("message")}
          />
        </div>
      </div>

      {Object.keys(errors).some((k) => errors[k]) && <p className="srf-err srf-err-top" role="alert">{t("school.err_fix")}</p>}
      {serverError && <p className="srf-err srf-err-top" role="alert">{serverError}</p>}

      <button type="submit" className="srf-btn srf-btn-primary" disabled={busy}>
        {busy ? t("school.f_sending") : t("school.f_submit")}
      </button>
    </form>
  );
}
