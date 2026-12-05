import LogoMark from "./LogoMark";

/**
 * Shared loading screen: the animated Ignite Lab mark plus a short label.
 * variant:
 *   "page"    – fills the screen (route / auth / app start)
 *   "section" – fills a page's content area (data still loading)
 *   "overlay" – covers its positioned parent (e.g. an iframe while it loads)
 */
export default function LogoLoader({ label = "Loading…", variant = "page", size, style }) {
  const px = size || (variant === "page" ? 72 : 56);
  return (
    <div className={`ig-loader ig-loader--${variant}`} role="status" aria-live="polite" style={style}>
      <LogoMark size={px} motion="loader" />
      {label && <span className="ig-loader__label">{label}</span>}
    </div>
  );
}
