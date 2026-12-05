// Small formatting helpers shared by the admin pages.

export function timeAgo(dateStr) {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return days === 1 ? "yesterday" : `${days} days ago`;
  return new Date(dateStr).toLocaleDateString();
}

export const fullDate = (dateStr) => (dateStr ? new Date(dateStr).toLocaleString() : "");

export const ROLE_LABELS = {
  student: "Student",
  teacher: "Teacher",
  admin: "Admin",
  super_admin: "Super admin",
};

export const displayName = (p) => p?.full_name?.trim() || p?.email?.split("@")[0] || "Unknown";

/** Tell the admin layout to refresh its sidebar badge counts. */
export const refreshAdminCounts = () => window.dispatchEvent(new Event("admin:counts-changed"));
