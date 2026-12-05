import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { PageHeader, Panel, EmptyState, Skeleton, Segment } from "../../components/admin/ui";
import "./subscriptions/subs.css";

// Growth: where visitors come from and how many become paying members, per
// segment (what people said they are at sign-up). Data from
// analytics_funnel(p_days): visits come from our own events, sign-ups,
// trials and payments from the real tables.

const SEGMENTS = { student: "Students", parent: "Parents", teacher: "Teachers", school: "Schools" };
const STEPS = [
  ["signups", "Signed up"],
  ["trials", "Started a trial"],
  ["paid_tries", "Tried to pay"],
  ["paying", "Paying"],
];
const LANGS = { en: "English", bn: "Bangla" };

const num = (v) => Number(v || 0).toLocaleString("en-US");
const pct = (a, b) => (Number(b) > 0 ? Math.round((Number(a) / Number(b)) * 100) : null);

const css = `
.gr-bars { display: grid; gap: 10px; }
.gr-row { display: grid; grid-template-columns: minmax(110px, 160px) minmax(0, 1fr) auto; gap: 10px; align-items: center; }
.gr-label { font-size: 13px; color: var(--txt-sec); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gr-track { height: 14px; background: color-mix(in srgb, var(--border) 60%, transparent); border-radius: 99px; overflow: hidden; }
.gr-fill { display: block; height: 100%; min-width: 2px; background: var(--accent); border-radius: 99px; }
.gr-fill-2 { background: var(--info); }
.gr-val { font-variant-numeric: tabular-nums; font-size: 13px; white-space: nowrap; text-align: right; min-width: 72px; }
.gr-val small { color: var(--txt-sec); margin-left: 6px; }
.gr-seg + .gr-seg { margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--border); }
.gr-seg-head { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.gr-seg-title { font-weight: 600; }
.gr-note { color: var(--txt-sec); font-size: 13px; }
.gr-note ol { margin: 6px 0 0; padding-left: 20px; display: grid; gap: 4px; }
@media (max-width: 560px) {
  .gr-row { grid-template-columns: 1fr auto; }
  .gr-track { grid-column: 1 / -1; grid-row: 2; }
}
`;

function Bar({ label, value, max, sub, tone }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (Number(value) / max) * 100)) : 0;
  return (
    <div className="gr-row">
      <span className="gr-label" title={label}>{label}</span>
      <span className="gr-track" aria-hidden="true">
        <span className={`gr-fill${tone === 2 ? " gr-fill-2" : ""}`} style={{ width: `${w}%` }} />
      </span>
      <span className="gr-val">
        {num(value)}
        {sub && <small>{sub}</small>}
      </span>
    </div>
  );
}

export default function AdminGrowth() {
  const [days, setDays] = useState("30");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setData(null);
    supabase.rpc("analytics_funnel", { p_days: Number(days) }).then(({ data: d, error: err }) => {
      if (!live) return;
      setError(err ? err.message : "");
      setData(d || { segments: [], sources: [], languages: {} });
    });
    return () => {
      live = false;
    };
  }, [days]);

  const segments = data?.segments || [];
  const sources = data?.sources || [];
  const langs = Object.entries(data?.languages || {});
  const langTotal = langs.reduce((s, [, v]) => s + Number(v || 0), 0);
  const totals = STEPS.reduce((o, [k]) => ({ ...o, [k]: segments.reduce((s, r) => s + Number(r[k] || 0), 0) }), {});
  const yearly = segments.reduce((s, r) => s + Number(r.yearly || 0), 0);
  const maxSource = Math.max(1, ...sources.map((s) => Number(s.visitors || 0)));

  return (
    <>
      <style>{css}</style>
      <PageHeader
        title="Growth"
        description="Visitors, sign-ups, trials and payments, by who people said they are when they signed up."
        actions={
          <Segment
            label="Period"
            value={days}
            onChange={setDays}
            options={[
              { value: "7", label: "7 days" },
              { value: "30", label: "30 days" },
              { value: "90", label: "90 days" },
            ]}
          />
        }
      />

      {error && (
        <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>
          Couldn't load the numbers: {error}. If it says the function doesn't exist, run <code>supabase/migrations/0030_icp_growth.sql</code>.
        </div>
      )}

      {!data ? (
        <>
          <Skeleton height={90} style={{ marginBottom: 16 }} />
          <Skeleton height={260} style={{ marginBottom: 16 }} />
        </>
      ) : (
        <div className="sub-stack">
          <div className="sub-kpis">
            <div className="sub-kpi">
              <div className="sub-kpi-label">Visitors</div>
              <div className="sub-kpi-value">{num(data.visitors)}</div>
              <div className="sub-kpi-hint">Different browsers that opened any page</div>
            </div>
            <div className="sub-kpi">
              <div className="sub-kpi-label">Tried the demos</div>
              <div className="sub-kpi-value">{num(data.try_visitors)}</div>
              <div className="sub-kpi-hint">Visitors who used something on /try</div>
            </div>
            <div className="sub-kpi">
              <div className="sub-kpi-label">Sign-ups</div>
              <div className="sub-kpi-value">{num(totals.signups)}</div>
              <div className="sub-kpi-hint">
                {pct(totals.signups, data.visitors) !== null ? `${pct(totals.signups, data.visitors)}% of visitors` : "No visits counted yet"}
              </div>
            </div>
            <div className="sub-kpi">
              <div className="sub-kpi-label">School forms</div>
              <div className="sub-kpi-value">{num(data.school_forms)}</div>
              <div className="sub-kpi-hint"><Link className="adm-link" to="/admin/schools">See school requests</Link></div>
            </div>
          </div>

          <Panel title="Funnel by segment">
            {segments.length === 0 ? (
              <EmptyState title="No sign-ups in this period">Students, parents, teachers and schools who sign up show here.</EmptyState>
            ) : (
              <>
                {[{ segment: "all", ...totals, yearly }, ...segments].map((s) => {
                  const top = Number(s.signups || 0);
                  return (
                    <div key={s.segment} className="gr-seg">
                      <div className="gr-seg-head">
                        <span className="gr-seg-title">{s.segment === "all" ? "Everyone" : SEGMENTS[s.segment] || s.segment}</span>
                        <span className="gr-note">
                          {num(s.yearly)} paying yearly
                          {Number(s.paying) > 0 && ` (${pct(s.yearly, s.paying)}% of paying)`}
                        </span>
                      </div>
                      <div className="gr-bars">
                        {STEPS.map(([k, label], i) => {
                          const prev = i === 0 ? null : s[STEPS[i - 1][0]];
                          const p = i === 0 ? null : pct(s[k], prev);
                          return (
                            <Bar
                              key={k}
                              label={label}
                              value={s[k]}
                              max={top}
                              tone={s.segment === "all" ? 1 : 2}
                              sub={i === 0 ? null : p === null ? "–" : `${p}%`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                <p className="gr-note" style={{ marginTop: 14 }}>
                  The % beside each step is the share of the step above. "Tried to pay" means they sent a payment request; "Paying" means one
                  was confirmed. Counts are people who signed up in this period.
                </p>
              </>
            )}
          </Panel>

          <div className="sub-two">
            <Panel title="Top sources">
              {sources.length === 0 ? (
                <EmptyState title="No visits counted yet">Visits are counted from now on, for everyone, with a random visitor id.</EmptyState>
              ) : (
                <>
                  <div className="gr-bars">
                    {sources.map((s) => (
                      <Bar
                        key={s.source}
                        label={s.source.startsWith("partner:") ? `Partner ${s.source.slice(8)}` : s.source}
                        value={s.visitors}
                        max={maxSource}
                        sub={`${num(s.signups)} sign-up${Number(s.signups) === 1 ? "" : "s"}`}
                      />
                    ))}
                  </div>
                  <p className="gr-note" style={{ marginTop: 12 }}>
                    Bars show visitors. The source is the link's utm_source (Facebook ads add fbclid, counted as facebook), else the partner code
                    from ?ref=, else direct. See partners in <Link className="adm-link" to="/admin/partners">Partners</Link>.
                  </p>
                </>
              )}
            </Panel>

            <Panel title="Language at sign-up">
              {langTotal === 0 ? (
                <EmptyState title="No sign-ups in this period" />
              ) : (
                <div className="gr-bars">
                  {langs.map(([k, v]) => (
                    <Bar key={k} label={LANGS[k] || k} value={v} max={langTotal} sub={`${pct(v, langTotal)}%`} tone={2} />
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <Panel title="Facebook Pixel and Google Analytics">
            <div className="gr-note">
              <p style={{ margin: 0 }}>
                The numbers above come from our own counter and work without any setup. To also measure ads in Facebook and Google:
              </p>
              <ol>
                <li>
                  Open <Link className="adm-link" to="/admin/site-settings">Site settings</Link> and fill in <strong>Meta (Facebook) Pixel ID</strong>{" "}
                  (digits only) and/or <strong>Google Analytics 4 ID</strong> (starts with G-).
                </li>
                <li>Visitors then see a small cookie banner. The tags load only for people who press Accept; if they say no, nothing loads.</li>
                <li>
                  Sign-ups, trial starts, checkout views and payment requests are sent to them as events (CompleteRegistration, StartTrial,
                  InitiateCheckout, Purchase), so you can optimise Facebook ads for them.
                </li>
              </ol>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
