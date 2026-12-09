// Pieces of a course landing page: cover, header, outcomes, week outline, teacher card, items and the
// congratulation card. Used by the public page (/course/<id>), the student course page and the admin preview.
import { Link } from "react-router-dom";
import { useLang } from "../../i18n/LanguageContext";
import { courseStats, fillCard, openSyllabus } from "../../lib/coursePages";
import Icon from "../Icon";
import { useContact } from "../ContactButtons";
import "./course.css";

/** The description without a first sentence that just repeats the tagline. */
const dropLead = (text, lead) => (lead && text.startsWith(lead) ? text.slice(lead.length).trim() || text : text);
const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "#FF5A1F");

/** The course picture: the uploaded cover, or a drawn one in the course colour. */
export function CourseCover({ page, title, size = "md" }) {
  const accent = safeColor(page?.accent);
  if (page?.cover_url) {
    return <div className={`cr-cover cr-cover-${size}`} style={{ "--cr": accent, backgroundImage: `url("${page.cover_url}")` }} role="img" aria-label={title} />;
  }
  return (
    <div className={`cr-cover cr-cover-${size} cr-cover-drawn`} style={{ "--cr": accent }} aria-hidden="true">
      <span className="cr-cover-code">{"{ }"}</span>
      {page?.level && <span className="cr-cover-level">{page.level}</span>}
      <span className="cr-cover-title">{title}</span>
    </div>
  );
}

/** A course card for the landing page and catalogues. */
export function CourseCard({ course }) {
  const { t, n } = useLang();
  const s = courseStats(course);
  return (
    <Link to={`/course/${course.id}`} className="cr-card" style={{ "--cr": safeColor(course.accent) }}>
      <CourseCover page={course} title={course.title} size="sm" />
      <div className="cr-card-body">
        <div className="cr-chips">
          {course.level && <span className="cr-chip cr-chip-accent">{course.level}</span>}
          {course.beta && <span className="cr-chip cr-chip-beta">{t("course.beta_badge")}</span>}
          {s.weeks && <span className="cr-chip">{t("course.weeks", { n: n(s.weeks) })}</span>}
          {s.live && <span className="cr-chip">{t("course.live_weekly")}</span>}
        </div>
        <h3 className="cr-card-title">{course.title}</h3>
        <p className="cr-card-text">{course.tagline || course.description}</p>
        <span className="cr-card-link">{t("course.view_course")} <Icon name="arrowRight" size={14} /></span>
      </div>
    </Link>
  );
}

/** The top of a course page: cover, title, tagline, facts and the action buttons. */
export function CourseHeader({ course, page, actions, enrolled }) {
  const { t, n } = useLang();
  const s = courseStats(course);
  return (
    <header className="cr-hero" style={{ "--cr": safeColor(page?.accent) }}>
      <CourseCover page={page} title={course.title} size="lg" />
      <div className="cr-hero-main">
        <div className="cr-chips">
          {page?.level && <span className="cr-chip cr-chip-accent">{t("course.level", { level: page.level })}</span>}
          {page?.beta && <span className="cr-chip cr-chip-beta">{t("course.beta_badge")}</span>}
          {enrolled && <span className="cr-chip cr-chip-ok"><Icon name="check" size={12} strokeWidth={3} /> {t("course.enrolled_badge")}</span>}
        </div>
        <h1 className="cr-title">{course.title}</h1>
        {page?.tagline && <p className="cr-tagline">{page.tagline}</p>}
        {course.description && <p className="cr-desc">{dropLead(course.description, page?.tagline)}</p>}
        <ul className="cr-facts">
          {s.weeks && <li><Icon name="clock" size={15} /> {t("course.weeks", { n: n(s.weeks) })}</li>}
          {s.live && <li><Icon name="video" size={15} /> {t("course.live_weekly")}</li>}
          {s.tasks > 0 && <li><Icon name="code" size={15} /> {t("course.tasks", { n: n(s.tasks) })}</li>}
          {course.is_free ? <li><Icon name="unlock" size={15} /> {t("course.free_course")}</li>
            : s.freeWeeks > 0 && <li><Icon name="unlock" size={15} /> {s.freeWeeks === 1 ? t("course.free_week_one") : t("course.free_weeks", { n: n(s.freeWeeks) })}</li>}
          {course.certificate_enabled !== false && <li><Icon name="award" size={15} /> {t("course.certificate")}</li>}
        </ul>
        {page?.audience && <p className="cr-audience"><strong>{t("course.for_whom")}:</strong> {page.audience}</p>}
        {actions && <div className="cr-actions">{actions}</div>}
        {page?.beta && <BetaNote title={course.title} />}
      </div>
    </header>
  );
}

/** For a Beta course: what works, and a WhatsApp button to report what doesn't. */
export function BetaNote({ title }) {
  const { t } = useLang();
  const c = useContact();
  const href = c?.whatsapp ? `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(t("course.beta_wa", { course: title }))}` : null;
  return (
    <div className="cr-beta" role="note">
      <p className="cr-beta-title"><Icon name="bolt" size={15} /> {t("course.beta_title")}</p>
      <p className="cr-beta-text">{t("course.beta_text")}</p>
      {href && <a className="cr-beta-link" href={href} target="_blank" rel="noreferrer">{t("course.beta_report")}</a>}
    </div>
  );
}

export function Outcomes({ outcomes }) {
  const { t } = useLang();
  if (!outcomes?.length) return null;
  return (
    <section className="cr-block" aria-labelledby="cr-outcomes">
      <h2 id="cr-outcomes" className="cr-h2">{t("course.outcomes_title")}</h2>
      <ul className="cr-outcomes">
        {outcomes.map((o) => (
          <li key={o}><span className="cr-tick" aria-hidden="true"><Icon name="check" size={13} strokeWidth={3} /></span>{o}</li>
        ))}
      </ul>
    </section>
  );
}

export function WeekOutline({ course }) {
  const { t, n } = useLang();
  const { outline } = courseStats(course);
  if (!outline.length) return null;
  return (
    <section className="cr-block" aria-labelledby="cr-weeks">
      <h2 id="cr-weeks" className="cr-h2">{t("course.syllabus_title")}</h2>
      <ol className="cr-weeks">
        {outline.map((w) => (
          <li key={w.key} className="cr-week">
            {w.n && <span className="cr-week-n">{t("course.week", { n: n(w.n) })}</span>}
            <span className="cr-week-title">{w.title}</span>
            <span className="cr-week-tags">
              {w.live && <span className="cr-chip"><Icon name="video" size={12} /> {t("course.live_class")}</span>}
              {w.tasks > 0 && <span className="cr-chip">{t("course.classwork", { n: n(w.tasks) })}</span>}
              {w.boss && <span className="cr-chip cr-chip-accent">{t("course.boss")}</span>}
              {w.free && <span className="cr-chip cr-chip-ok">{t("course.free_tag")}</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function TeacherCard({ card }) {
  const { t } = useLang();
  if (!card?.name) return null;
  const initials = card.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <section className="cr-block" aria-labelledby="cr-teacher">
      <h2 id="cr-teacher" className="cr-h2">{t("course.teacher_title")}</h2>
      <div className="cr-teacher">
        {card.photo_url
          ? <img className="cr-teacher-photo" src={card.photo_url} alt="" />
          : <span className="cr-teacher-photo cr-teacher-initials" aria-hidden="true">{initials}</span>}
        <div>
          <div className="cr-teacher-name">{card.name}</div>
          {card.title && <div className="cr-teacher-role">{card.title}</div>}
          {card.bio && <p className="cr-teacher-bio">{card.bio}</p>}
        </div>
      </div>
    </section>
  );
}

/**
 * The items a course comes with. Guide book and welcome card only for enrolled students and staff.
 * onOpenCard: show the congratulation card again.
 */
export function CourseItems({ course, page, member, onOpenCard }) {
  const { t } = useLang();
  const items = [
    { key: "syllabus", icon: "list", title: t("course.item_syllabus"), text: t("course.item_syllabus_d"),
      action: <button type="button" className="cr-item-btn" onClick={() => openSyllabus(course, page)}>{t("course.download")}</button> },
    page?.book_url && { key: "book", icon: "book", title: t("course.item_book"), text: t("course.item_book_d"),
      action: <Link className="cr-item-btn" to={`/learn?book=${course.id}`}>{t("course.read")}</Link> },
    member && page?.guide_url && { key: "guide", icon: "book", title: t("course.item_guide"), text: t("course.item_guide_d"),
      action: <a className="cr-item-btn" href={page.guide_url} target="_blank" rel="noopener noreferrer">{t("course.open")}</a> },
    member && onOpenCard && { key: "card", icon: "award", title: t("course.item_card"), text: t("course.item_card_d"),
      action: <button type="button" className="cr-item-btn" onClick={onOpenCard}>{t("course.open")}</button> },
  ].filter(Boolean);
  return (
    <section className="cr-block" aria-labelledby="cr-items">
      <h2 id="cr-items" className="cr-h2">{t("course.items_title")}</h2>
      <ul className="cr-items">
        {items.map((it) => (
          <li key={it.key} className="cr-item">
            <span className="cr-item-icon" aria-hidden="true"><Icon name={it.icon} size={18} /></span>
            <span className="cr-item-text"><strong>{it.title}</strong><span>{it.text}</span></span>
            {it.action}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The congratulation card. {name} and {course} in the title and message are filled in. */
export function CongratsCard({ course, page, name }) {
  const { t } = useLang();
  const card = page?.congrats_card || {};
  const vars = { name: name || "", course: course.title.split(" (")[0] };
  const title = fillCard(card.title || t("course.congrats_title_default", { course: vars.course }), vars);
  const message = fillCard(card.message || t("course.congrats_msg_default", { name: vars.name }), vars);
  return (
    <div className="cr-congrats" style={{ "--cr": safeColor(page?.accent) }}>
      {card.image_url && <img className="cr-congrats-img" src={card.image_url} alt="" />}
      <div className="cr-congrats-burst" aria-hidden="true"><Icon name="award" size={30} /></div>
      <h2 className="cr-congrats-title">{title}</h2>
      <p className="cr-congrats-msg">{message}</p>
      <p className="cr-congrats-sign">{card.signed_by || t("course.signed_by_default")}</p>
    </div>
  );
}
