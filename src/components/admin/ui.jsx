// Shared admin building blocks. Styling lives in admin.css (adm-* classes).
import { Link } from "react-router-dom";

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
