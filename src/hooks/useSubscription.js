import { useEntitlements } from "../contexts/EntitlementsContext";

/**
 * useSubscription — older pages' view of the member's plan, now read from
 * the entitlements (migration 0028). Kept so those pages need few changes.
 *
 *  - subscription: { plan_name, expires_at } of the plan to show, or null
 *  - isPaid: the member has any plan, trial, grant or school seat
 *  - isFree / hasAccess: whether paid course modules are locked / open
 */
export function useSubscription() {
  const ent = useEntitlements();
  const m = ent.main;
  const lic = ent.licences[0];
  const subscription = m
    ? { plan_name: m.name, expires_at: m.ends_at, source: m.source }
    : lic
      ? { plan_name: `${lic.plan} (${lic.name})`, expires_at: lic.ends_at, source: "school" }
      : null;
  const courses = ent.has("courses");
  return {
    loading: ent.loading,
    subscription,
    isFree: !courses,
    isPaid: ent.hasPaidAccess && !ent.isStaff,
    hasAccess: courses,
    refresh: ent.refresh,
  };
}

/**
 * isModuleGated — returns true if a module requires a paid subscription
 * Uses the is_free column: super admin can toggle any module as free or paid.
 */
export function isModuleGated(module) {
  return module.is_free === false;
}
