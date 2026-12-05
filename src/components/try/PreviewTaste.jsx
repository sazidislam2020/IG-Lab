// /try: what a live class and a certificate look like. Plain previews:
// no names of real people, no numbers we can't stand behind.
import LogoMark from "../brand/LogoMark";
import { useLang } from "../../i18n/LanguageContext";

function LiveClassPreview({ t }) {
  return (
    <div className="try-live" aria-hidden="true">
      <div className="try-live-top">
        <span className="try-live-dot" /> {t("try.live_mock_live")}
        <span className="try-live-title">{t("try.live_mock_title")}</span>
      </div>
      <div className="try-live-body">
        <div className="try-live-screen">
          <svg viewBox="0 0 200 110" width="100%" height="100%">
            <rect width="200" height="110" fill="#1d2430" />
            <rect x="0" y="80" width="200" height="30" fill="#5b6472" />
            <rect x="60" y="66" width="24" height="14" fill="#3a3d44" />
            <line x1="72" y1="66" x2="88" y2="34" stroke="#2f6fd6" strokeWidth="7" strokeLinecap="round" />
            <line x1="88" y1="34" x2="122" y2="44" stroke="#2f6fd6" strokeWidth="6" strokeLinecap="round" />
            <line x1="122" y1="44" x2="126" y2="62" stroke="#3a3d44" strokeWidth="5" strokeLinecap="round" />
            <rect x="120" y="70" width="12" height="10" fill="#ff6b2b" />
            <circle cx="88" cy="34" r="4" fill="#ff6b2b" />
            <circle cx="122" cy="44" r="4" fill="#ff6b2b" />
          </svg>
          <span className="try-live-tag">{t("try.live_mock_screen")}</span>
        </div>
        <div className="try-live-side">
          <div className="try-live-cam">
            <svg viewBox="0 0 60 44" width="100%" height="100%">
              <rect width="60" height="44" fill="#2a2f3a" />
              <circle cx="30" cy="17" r="8" fill="#9aa3b2" />
              <path d="M14 44 C14 30, 46 30, 46 44 Z" fill="#9aa3b2" />
            </svg>
            <span className="try-live-tag">{t("try.live_mock_teacher")}</span>
          </div>
          <div className="try-live-chat">
            <p><b>{t("try.live_mock_you")}</b> {t("try.live_mock_q")}</p>
            <p><b>{t("try.live_mock_teacher")}</b> {t("try.live_mock_a")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SampleCertificate({ t }) {
  return (
    <div className="try-cert" role="img" aria-label={t("try.cert_label")}>
      <span className="try-cert-sample">{t("try.cert_sample")}</span>
      <div className="try-cert-in">
        <div className="try-cert-brand"><LogoMark size={22} /> Ignite Lab</div>
        <p className="try-cert-kicker">{t("try.cert_title")}</p>
        <p className="try-cert-small">{t("try.cert_given_to")}</p>
        <p className="try-cert-name">{t("try.cert_name")}</p>
        <p className="try-cert-small">{t("try.cert_for")}</p>
        <p className="try-cert-course">{t("try.cert_course")}</p>
        <div className="try-cert-foot">
          <span>{t("try.cert_date")}</span>
          <span>{t("try.cert_id")}</span>
        </div>
      </div>
    </div>
  );
}

export default function PreviewTaste() {
  const { t } = useLang();
  return (
    <div className="try-previews">
      <section className="try-card" aria-labelledby="try-live-h">
        <h3 id="try-live-h">{t("try.live_title")}</h3>
        <LiveClassPreview t={t} />
        <ul className="try-list">
          <li>{t("try.live_p1")}</li>
          <li>{t("try.live_p2")}</li>
          <li>{t("try.live_p3")}</li>
        </ul>
      </section>
      <section className="try-card" aria-labelledby="try-cert-h">
        <h3 id="try-cert-h">{t("try.cert_h")}</h3>
        <SampleCertificate t={t} />
        <ul className="try-list">
          <li>{t("try.cert_p1")}</li>
          <li>{t("try.cert_p2")}</li>
        </ul>
      </section>
    </div>
  );
}
