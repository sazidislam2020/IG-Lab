"""Branded syllabus with learning outcomes, one PDF per course:
public/course-books/IgniteLab_<n>_<Name>_Syllabus.pdf (and a copy in ../Courses for review).

    python scripts/course-books/brand/syllabus.py            # all courses
    python scripts/course-books/brand/syllabus.py drone      # one course
"""
import html
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.dirname(HERE))
import art  # noqa: E402
import doc  # noqa: E402

FREE_WEEKS = 2  # build.py's default; a course can set its own free_weeks

LAB = {
    "beginner": "The Ignite Lab code lab, in your browser. Every task runs real Python and is checked when you press Submit.",
    "intermediate": "The code lab and the Python data lab, in your browser, with pandas ready to use. Nothing to install.",
    "expert": "The code lab, in your browser. Your solutions run on our server against hidden tests, like a contest judge.",
    "drone": "The drone lab: a 3D room in your browser where you fly a drone with Python. No drone to buy.",
    "robot_industrial": "The Robot Lab in Industrial mode: a virtual six-axis arm, a teach pendant and RAPID-style programs.",
    "drone_industrial": "The drone lab in Tello and Industrial modes: Tello SDK commands, async Python and a MAVSDK-style API.",
}

INCLUDED = {
    "default": ["A weekly live online class with your teacher",
                "Graded tasks with instant feedback",
                "The course guide book (PDF)",
                "A certificate when you finish the course"],
}


def courses():
    import books
    import drone
    import drone_industrial
    import robot_industrial
    out = {c["key"]: c for c in books.COURSES}
    for c in (drone.DRONE, robot_industrial.ROBOT_IND, drone_industrial.DRONE_IND):
        out[c["key"]] = c
    return out


def e(s):
    return html.escape(str(s))


def free_text(n):
    if n == 1:
        return "Week 1 is free"
    return "Weeks 1 and 2 are free" if n == 2 else f"Weeks 1 to {n} are free"


def pdf_name(key, c):
    num = art.COURSES[key]["num"]
    return f"IgniteLab_{num}_{art.COURSES[key]['short'].replace(' ', '_')}_Syllabus.pdf"


def build(key, c):
    a = art.COURSES[key]
    p = art.palette(a["accent"])
    page = c["page"]
    weeks = c["weeks"]
    free = c.get("free_weeks", FREE_WEEKS)
    tasks = sum(len(w["tasks"]) for w in weeks)
    points = sum(t["points"] for w in weeks for t in w["tasks"])
    band = art.header_band(key, 1080, 330).replace('width="1080" height="330"', 'width="100%" height="auto"', 1)

    facts = [("Length", f"{len(weeks)} weeks"), ("Live class", f"{c['live_minutes']} min a week"),
             ("Graded tasks", f"{tasks} tasks, {points} points"), ("Try it", free_text(free)), ("Level", page["level"])]
    facts_html = "".join(f'<div><span>{e(k)}</span><b>{e(v)}</b></div>' for k, v in facts)
    outcomes = "".join(f"<li>{e(o)}</li>" for o in page["outcomes"])
    rows = []
    for i, w in enumerate(weeks, start=1):
        topics = "".join(f"<li>{e(t)}</li>" for t in w.get("topics", []))
        pts = sum(t["points"] for t in w["tasks"])
        tag = '<i class="free">Free</i>' if i <= free else ""
        rows.append(f'<tr><td class="wk"><b>{i}</b>{tag}</td><td><h4>{e(w["title"])}</h4><p>{e(w.get("tagline", ""))}</p></td>'
                    f'<td><ul>{topics}</ul></td><td class="num">{len(w["tasks"])} tasks<br><span>{pts} points</span></td></tr>')
    included = "".join(f"<li>{e(x)}</li>" for x in INCLUDED["default"])

    body = f"""
<header class="band">{band}</header>
<p class="lead">{e(c["description"])}</p>
<div class="facts">{facts_html}</div>

<div class="cols">
  <section><h3>Who it's for</h3><p>{e(page["audience"])}</p></section>
  <section><h3>Where you practise</h3><p>{e(LAB[key])}</p></section>
</div>

<section class="outcomes-box">
  <h2>Learning outcomes</h2>
  <p class="muted">By the end of the course, you will be able to:</p>
  <ol class="outcomes">{outcomes}</ol>
</section>

<section class="how">
  <h2>How each week works</h2>
  <div class="steps">
    <div><b>1</b><h4>Live class</h4><p>{c["live_minutes"]} minutes online with your teacher. You learn the week's idea and try it together.</p></div>
    <div><b>2</b><h4>Practise</h4><p>Work through the examples in the lab at your own pace, and ask when you get stuck.</p></div>
    <div><b>3</b><h4>Graded tasks</h4><p>Short tasks checked when you press Submit. You see your score and can try again.</p></div>
  </div>
</section>

<section class="weeks">
  <h2>Week by week</h2>
  <table><thead><tr><th>Week</th><th>Topic</th><th>What you'll learn</th><th>Tasks</th></tr></thead><tbody>{"".join(rows)}</tbody></table>
</section>

<section class="finish">
  <div>
    <h2>Certificate</h2>
    <p>Finish the course to earn your Ignite Lab certificate. It shows your name, the course and the date you finished.</p>
  </div>
  <div>
    <h2>What's included</h2>
    <ul class="ticks">{included}</ul>
  </div>
</section>
<p class="end">Ignite Lab, hands-on robotics, coding and data for students in Bangladesh. Course {a["num"]}: {e(a["short"])}.</p>
"""
    style = doc.FONT_IMPORT + f"""
@page {{ size: A4; margin: 12mm 13mm 16mm;
  @bottom-left {{ content: "Ignite Lab | {e(a['short'])} | Syllabus"; font: 8pt Inter, sans-serif; color: #8A93A3; }}
  @bottom-right {{ content: counter(page) " of " counter(pages); font: 600 8.5pt 'Space Grotesk', sans-serif; color: {p['accent']}; }} }}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; }}
body {{ font: 10pt/1.55 Inter, sans-serif; color: #141A26; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
h2, h3, h4, .facts b, .steps b, .wk b {{ font-family: 'Space Grotesk', Inter, sans-serif; }}
h2 {{ font-size: 17pt; margin: 0 0 6px; letter-spacing: -0.3px; }}
h3 {{ font-size: 11.5pt; margin: 0 0 4px; color: {p['deep']}; }}
h4 {{ font-size: 10.5pt; margin: 0 0 2px; }}
p {{ margin: 0 0 6px; }}
.muted {{ color: #556070; }}
.band {{ border-radius: 10px; overflow: hidden; line-height: 0; }}
.band svg {{ width: 100%; height: auto; display: block; }}
.lead {{ font-size: 11.5pt; margin: 14px 0 12px; color: #2A3342; }}
.facts {{ display: grid; grid-template-columns: repeat(5, 1fr); border: 1.5px solid {p['field']}; border-radius: 8px; margin-bottom: 14px; }}
.facts div {{ padding: 8px 10px; border-left: 1px solid #D8DEE7; }}
.facts div:first-child {{ border-left: 0; }}
.facts span {{ display: block; font-size: 8pt; color: #6A7484; }}
.facts b {{ font-size: 10.5pt; }}
.cols {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px; }}
.cols section {{ background: {p['soft']}; border-radius: 8px; padding: 10px 12px; }}
.outcomes-box {{ border: 1.5px solid {p['accent']}; border-radius: 10px; padding: 12px 16px; margin-bottom: 14px; break-inside: avoid; }}
.outcomes {{ margin: 4px 0 0; padding: 0; list-style: none; counter-reset: o; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; }}
.outcomes li {{ counter-increment: o; position: relative; padding-left: 30px; }}
.outcomes li::before {{ content: counter(o); position: absolute; left: 0; top: 0; width: 20px; height: 20px; border-radius: 50%;
  background: {p['accent']}; color: #fff; font: 700 9pt/20px 'Space Grotesk', sans-serif; text-align: center; }}
.how {{ break-before: page; break-inside: avoid; margin-bottom: 16px; }}
.steps {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }}
.steps div {{ border-top: 3px solid {p['accent']}; background: #F5F7FA; padding: 8px 12px 10px; border-radius: 0 0 8px 8px; }}
.steps b {{ font-size: 20pt; color: #FF6B2B; line-height: 1; }}
.steps p {{ font-size: 9pt; margin: 0; }}
.weeks {{ }}
table {{ width: 100%; border-collapse: collapse; font-size: 9pt; }}
thead th {{ background: {p['field']}; color: #fff; text-align: left; padding: 7px 9px; font: 500 9pt Inter, sans-serif; }}
td {{ border-bottom: 1px solid #DDE3EA; padding: 7px 9px; vertical-align: top; }}
tr {{ break-inside: avoid; }}
td ul {{ margin: 0; padding-left: 15px; }}
td li {{ margin: 0 0 1px; }}
td p {{ color: #556070; margin: 0; }}
.wk {{ width: 46px; text-align: center; }}
.wk b {{ display: block; font-size: 17pt; color: {p['accent']}; line-height: 1.1; }}
.free {{ display: inline-block; font-style: normal; font-size: 7.5pt; background: #FF6B2B; color: #fff; border-radius: 99px; padding: 0 6px; margin-top: 3px; }}
.num {{ white-space: nowrap; font-weight: 600; width: 70px; }}
.num span {{ font-weight: 400; color: #6A7484; }}
.finish {{ display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; break-inside: avoid; }}
.finish > div {{ background: {p['soft']}; border-radius: 10px; padding: 12px 14px; }}
.ticks {{ list-style: none; padding: 0; margin: 0; }}
.ticks li {{ padding-left: 20px; position: relative; margin-bottom: 3px; }}
.ticks li::before {{ content: ""; position: absolute; left: 2px; top: 5px; width: 9px; height: 5px; border-left: 2px solid {p['accent']}; border-bottom: 2px solid {p['accent']}; transform: rotate(-45deg); }}
.end {{ margin-top: 14px; font-size: 8.5pt; color: #6A7484; }}
"""
    return (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>{e(a["short"])}: syllabus</title>'
            f'<style>{style}</style></head><body>{body}</body></html>')


def main(keys):
    all_c = courses()
    out_dir = os.path.join(doc.ROOT, "public", "course-books")
    review = os.path.join(os.path.dirname(doc.ROOT), "Courses")
    tmp = os.path.join(HERE, "out")
    os.makedirs(tmp, exist_ok=True)
    for key in keys:
        c = all_c[key]
        html_path = os.path.join(tmp, f"syllabus_{key}.html")
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(build(key, c))
        pdf = os.path.join(out_dir, pdf_name(key, c))
        doc.print_pdf(html_path, pdf)
        if os.path.isdir(review):
            shutil.copyfile(pdf, os.path.join(review, os.path.basename(pdf)))
        print("wrote", pdf)


if __name__ == "__main__":
    main(sys.argv[1:] or list(art.COURSES))
