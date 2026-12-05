// Shared admin building blocks. Styling lives in admin.css (adm-* classes).
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../Icon";

export function PageHeader({ title, description, actions }) {
  return (
    <div className="adm-page-head">
      <div>
        <h1 className="adm-page-title">{title}</h1>
        {description && <p className="adm-page-desc">{description}</p>}
      </div>
      {actions && <div className="adm-page-actions">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, bodyClassName = "adm-panel-body", className = "" }) {
  return (
    <section className={`adm-panel ${className}`.trim()}>
      {(title || action) && (
        <div className="adm-panel-head">
          {title && <h2 className="adm-panel-title">{title}</h2>}
          {action}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

const BUTTON_VARIANTS = {
  primary: "adm-btn adm-btn-primary",
  secondary: "adm-btn",
  ghost: "adm-btn adm-btn-ghost",
  danger: "adm-btn adm-btn-danger",
};

/** Renders a <Link> when `to` is given, otherwise a <button>. */
export function Button({ variant = "secondary", to, children, className = "", ...rest }) {
  const cls = `${BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.secondary} ${className}`.trim();
  if (to) {
    return (
      <Link to={to} className={cls} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}

/** tone: neutral | success | danger | warn | info | violet */
export function Badge({ tone = "neutral", children }) {
  return <span className={`adm-badge adm-badge-${tone}`}>{children}</span>;
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="adm-empty">
      <div className="adm-empty-title">{title}</div>
      {children && <div>{children}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

export function Skeleton({ width = "100%", height = 14, style }) {
  return <div className="adm-skel" style={{ width, height, ...style }} aria-hidden="true" />;
}

/** Segmented filter. options: [{ value, label, count? }] */
export function Segment({ options, value, onChange, label }) {
  return (
    <div className="adm-segment" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`adm-segment-btn${o.value === value ? " adm-segment-btn-active" : ""}`}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined && <span className="adm-segment-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search", label = "Search" }) {
  return (
    <div className="adm-search">
      <span className="adm-search-icon">
        <Icon name="search" size={15} />
      </span>
      <input
        type="search"
        className="adm-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
      />
    </div>
  );
}

/** On/off switch (a real checkbox underneath, announced as a switch). */
export function Switch({ checked, onChange, label, disabled = false, hideLabel = false }) {
  return (
    <label className={`adm-switch${disabled ? " adm-switch-disabled" : ""}`}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="adm-switch-track" aria-hidden="true">
        <span className="adm-switch-thumb" />
      </span>
      <span className={hideLabel ? "sr-only" : "adm-switch-label"}>{label}</span>
    </label>
  );
}

/** Labelled form field. Children receive the generated id via render prop or use `id`. */
export function Field({ label, help, children, id }) {
  const auto = useId();
  const fieldId = id || auto;
  return (
    <div className="adm-field">
      {label && (
        <label className="adm-label" htmlFor={fieldId}>
          {label}
        </label>
      )}
      {typeof children === "function" ? children(fieldId) : children}
      {help && <p className="adm-help">{help}</p>}
    </div>
  );
}

/**
 * Modal dialog: Esc and the backdrop close it, focus moves into it on open
 * and returns to the opener on close.
 */
export function Dialog({ title, onClose, children, footer, width }) {
  const ref = useRef(null);
  const titleId = useId();
  // Read through a ref so a new onClose each render doesn't re-run the
  // open effect (which would yank focus back to the first field).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    const first = ref.current?.querySelector(
      "input, select, textarea, button:not([data-dialog-close])"
    );
    (first || ref.current)?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (opener && typeof opener.focus === "function") opener.focus();
    };
  }, []);

  return (
    <div className="adm-dialog-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        className="adm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={width ? { maxWidth: width } : undefined}
      >
        <div className="adm-dialog-head">
          <h2 className="adm-dialog-title" id={titleId}>
            {title}
          </h2>
          <button
            type="button"
            className="adm-btn adm-btn-ghost adm-btn-icon"
            onClick={onClose}
            aria-label="Close"
            data-dialog-close
          >
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="adm-dialog-body">{children}</div>
        {footer && <div className="adm-dialog-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Small transient message. Returns [node, show(text, tone?)]. */
export function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const show = useCallback((text, tone = "default") => {
    clearTimeout(timer.current);
    setToast({ text, tone });
    timer.current = setTimeout(() => setToast(null), tone === "error" ? 6000 : 3200);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const node = toast ? (
    <div className={`adm-toast${toast.tone === "error" ? " adm-toast-error" : ""}`} role="status">
      {toast.text}
    </div>
  ) : null;
  return [node, show];
}
