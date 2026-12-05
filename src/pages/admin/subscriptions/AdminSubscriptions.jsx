// Super admin: everything about plans and money in one place.
import { useSearchParams } from "react-router-dom";
import { PageHeader, Segment, Button, useToast } from "../../../components/admin/ui";
import { useCatalog } from "../../../lib/billing";
import RevenueTab from "./RevenueTab";
import PlansTab from "./PlansTab";
import FeaturesTab from "./FeaturesTab";
import MembersTab from "./MembersTab";
import CouponsTab from "./CouponsTab";
import SchoolsTab from "./SchoolsTab";
import "../../../pages/billing/Billing.css";
import "./subs.css";

const TABS = [
  { value: "revenue", label: "Revenue" },
  { value: "members", label: "Subscribers" },
  { value: "plans", label: "Plans" },
  { value: "features", label: "Features and prices" },
  { value: "coupons", label: "Coupons" },
  { value: "schools", label: "Schools" },
];

export default function AdminSubscriptions() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get("tab")) ? params.get("tab") : "revenue";
  const { loading, catalog, error, reload } = useCatalog();
  const [toast, showToast] = useToast();

  const props = { catalog, reload, showToast };

  return (
    <>
      <PageHeader
        title="Subscriptions"
        description="Plans, prices, custom packages, subscribers, coupons and school licences."
        actions={<Button variant="ghost" to="/pricing">View pricing page</Button>}
      />
      <div className="sub-tabs">
        <Segment options={TABS} value={tab} onChange={(v) => setParams({ tab: v })} label="Sections" />
      </div>
      {error ? (
        <div className="adm-notice adm-notice-danger">
          The subscription tables aren't in the database yet. Run <code>supabase/migrations/0028_subscriptions.sql</code> in the Supabase SQL editor.
        </div>
      ) : loading ? (
        <div className="adm-skel" style={{ height: 240 }} />
      ) : (
        <>
          {tab === "revenue" && <RevenueTab {...props} />}
          {tab === "members" && <MembersTab {...props} />}
          {tab === "plans" && <PlansTab {...props} />}
          {tab === "features" && <FeaturesTab {...props} />}
          {tab === "coupons" && <CouponsTab {...props} />}
          {tab === "schools" && <SchoolsTab {...props} />}
        </>
      )}
      {toast}
    </>
  );
}
