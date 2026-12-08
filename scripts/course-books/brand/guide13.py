"""Guide books for courses 1 to 3 (Python Starter, Python for Data Analysis, Olympiad Coding Puzzles), made from the
course data in books.py. The course book (book_url) teaches; this guide plans the weeks: what each week covers, its
graded tasks with their starter code, a reference card, words in English and Bangla, and notes for parents and
teachers. It never prints the task answers.

    python scripts/course-books/brand/guide13.py              # all three
    python scripts/course-books/brand/guide13.py beginner     # one

Writes public/course-books/IgniteLab_<n>_<Name>_Guide.pdf (and a copy in ../Courses for review).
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
from syllabus import FREE_WEEKS, LAB, free_text  # noqa: E402

KEYS = ["beginner", "intermediate", "expert"]

WELCOME = {
    "beginner": ("Welcome, new programmer",
                 "In eight weeks you will go from your first print() to a quiz game you build yourself. Each week adds "
                 "one idea: variables, numbers, decisions, loops, lists and functions. Small steps, lots of practice, "
                 "and every program runs right in your browser."),
    "intermediate": ("Welcome, data analyst",
                     "In eight weeks you will learn to answer real questions with data: read a CSV file, clean it, "
                     "filter it, group it, and show the answer in a chart that tells the truth. The tools are Python "
                     "and pandas, the same ones used in offices and research labs."),
    "expert": ("Welcome, contest programmer",
               "In eight weeks you will learn the ideas behind olympiad problems: counting steps, prefix sums, binary "
               "search, recursion, greedy methods, dynamic programming and graphs. Then you will practise them under "
               "time pressure in two mock rounds."),
}

CARD = {
    "beginner": [
        ('print("Hello")', "Show text on the screen"),
        ('name = "Mina"', "Store a value in a variable"),
        ('age = int(input("Age? "))', "Ask a question and turn the answer into a number"),
        ("7 // 2   and   7 % 2", "Whole-number division (3) and remainder (1)"),
        ("if x > 5: ... elif ...: ... else: ...", "Choose what to do"),
        ("for i in range(1, 6):", "Repeat with i = 1, 2, 3, 4, 5"),
        ("while tries < 3:", "Repeat while a test is True"),
        ("marks = [70, 85, 90]", "A list of values"),
        ("marks.append(60)   len(marks)", "Add to a list, count its items"),
        ("sum(marks)  max(marks)  sorted(marks)", "Total, biggest, sorted copy"),
        ("def area(w, h):\n    return w * h", "A function with parameters and a result"),
        ("import random\nrandom.randint(1, 10)", "A random whole number from 1 to 10"),
    ],
    "intermediate": [
        ("import pandas as pd", "Load pandas"),
        ("df = pd.read_csv(io.StringIO(data))", "Read CSV text into a table"),
        ("df.head()  df.shape  df.dtypes", "First rows, (rows, columns), column types"),
        ('df["units"]   df[["city", "units"]]', "One column, several columns"),
        ('df["revenue"] = df["units"] * df["price"]', "Add a column"),
        ('df[df["city"] == "Dhaka"]', "Keep the rows that pass a test"),
        ('df[(df.units > 20) & (df.category == "Mobile")]', "Two tests together (use | for or)"),
        ('df.groupby("city")["revenue"].sum()', "Total for each group"),
        ('df["city"].value_counts()', "How many rows of each value"),
        ("df.isna().sum()   df.fillna(0)", "Count and fill missing values"),
        ('df.sort_values("revenue", ascending=False)', "Sort, biggest first"),
        ('df["a"].corr(df["b"])', "Correlation between two columns"),
    ],
    "expert": [
        ("import sys\ndata = sys.stdin.read().split()", "Read all input fast"),
        ("pre[i + 1] = pre[i] + a[i]", "Prefix sums: any range total in one step"),
        ("from collections import Counter, deque", "Counting, and a fast queue for BFS"),
        ("a.sort(key=lambda s: (-s[1], s[0]))", "Sort by score down, then name up"),
        ("from bisect import bisect_left", "Binary search in a sorted list"),
        ("from functools import lru_cache", "Memoisation for recursion"),
        ("sys.setrecursionlimit(10000)", "Allow deeper recursion"),
        ("dp[i] = dp[i - 1] + dp[i - 2]", "A dynamic programming transition"),
        ("graph = [[] for _ in range(n)]", "An adjacency list"),
        ("O(n log n)", "Fine for n up to about a million"),
        ("O(n²)", "Fine for n up to a few thousand"),
        ("O(2ⁿ)", "Only for n up to about 20"),
    ],
}

CHECK = {
    "beginner": ["Print exactly the words the task asks for, with the same capitals, spaces and full stops.",
                 "Run your program once before you press Submit.",
                 "An error? Read the line number it gives, then look at that line and the one above it.",
                 "Spaces at the start of a line matter: code inside if, for and def moves in by 4 spaces."],
    "intermediate": ["Spell column names exactly as they are in the data, capitals too.",
                     "Print only what the task asks for, in the format it shows.",
                     "Look at the data first with head() before you filter or group it.",
                     "Round only at the end, and only if the task says so."],
    "expert": ["Read the input exactly as described: how many numbers, on which lines.",
               "Try the smallest case and the biggest case before you submit.",
               "Estimate the steps: will your method finish in time for the biggest input?",
               "When stuck, write a slow brute force first, then compare it with your fast answer."],
}

GLOSSARY = {
    "beginner": [
        ("program", "প্রোগ্রাম", "A list of steps the computer follows"),
        ("variable", "ভেরিয়েবল (চলক)", "A named box that stores a value"),
        ("string", "স্ট্রিং (লেখা)", "Text inside quotes"),
        ("integer", "পূর্ণসংখ্যা", "A whole number, like 7"),
        ("input", "ইনপুট", "What the user types"),
        ("condition", "শর্ত", "A test that is True or False"),
        ("loop", "লুপ (পুনরাবৃত্তি)", "Code that repeats"),
        ("list", "লিস্ট (তালিকা)", "Many values in one variable"),
        ("function", "ফাংশন", "A named block of code you can use again"),
        ("indent", "ইনডেন্ট", "Spaces at the start of a line that group code"),
        ("error", "এরর (ত্রুটি)", "A message saying what went wrong, and on which line"),
    ],
    "intermediate": [
        ("dataset", "ডেটাসেট", "A table of data"),
        ("row, column", "সারি, কলাম", "One record; one field of every record"),
        ("CSV file", "সিএসভি ফাইল", "Text with values separated by commas"),
        ("DataFrame", "ডেটাফ্রেম", "A pandas table"),
        ("filter", "ফিল্টার", "Keep only the rows that pass a test"),
        ("group", "গ্রুপ (দল)", "Rows that share a value, like the same city"),
        ("mean", "গড়", "The total divided by the count"),
        ("missing value", "অনুপস্থিত মান", "An empty cell"),
        ("duplicate", "ডুপ্লিকেট", "The same row twice"),
        ("correlation", "সম্পর্ক (কোরিলেশন)", "How two columns go up and down together"),
        ("chart", "চার্ট (লেখচিত্র)", "A picture of numbers"),
    ],
    "expert": [
        ("algorithm", "অ্যালগরিদম", "Exact steps that solve a problem"),
        ("complexity", "জটিলতা", "How the work grows as the input grows"),
        ("prefix sum", "প্রিফিক্স সাম", "Running totals, for fast range sums"),
        ("binary search", "বাইনারি সার্চ", "Halve the search range at every step"),
        ("recursion", "রিকার্শন", "A function that calls itself"),
        ("memoisation", "মেমোইজেশন", "Saving answers you already worked out"),
        ("greedy", "গ্রিডি পদ্ধতি", "Take the best choice now and never undo it"),
        ("dynamic programming", "ডায়নামিক প্রোগ্রামিং", "Build the answer from answers to smaller problems"),
        ("graph", "গ্রাফ", "Nodes joined by edges"),
        ("brute force", "ব্রুট ফোর্স", "Try every possibility"),
        ("test case", "টেস্ট কেস", "One input and its correct output"),
    ],
}

RHYTHM = [("Class day", "Join the live class and try the examples with your teacher."),
          ("Day 2", "Read about the week's idea in the course book. Do task 1."),
          ("Day 3", "Do task 2. Stuck for 15 minutes? Write down your question."),
          ("Day 4", "Do task 3, then fix anything that didn't pass. Bring questions to the next class.")]

CLASS_PLAN = [("0 to 10", "Warm-up", "Go over last week's tasks. Ask two students to explain their answers."),
              ("10 to 30", "New idea", "Teach the week's idea by writing code live, mistakes included."),
              ("30 to 50", "Try it", "Students start task 1 while the teacher helps. Share one good answer."),
              ("50 to 60", "Wrap-up", "Questions, and a look at this week's three tasks.")]


def e(s):
    return html.escape(str(s))


def code(s):
    return f'<pre class="code"><code>{e(s.rstrip())}</code></pre>'


def pdf_name(key):
    a = art.COURSES[key]
    return f"IgniteLab_{a['num']}_{a['short'].replace(' ', '_')}_Guide.pdf"


def chapter(i, w, free):
    topics = "".join(f"<li>{e(t)}</li>" for t in w["topics"])
    tasks = []
    for n, t in enumerate(w["tasks"], start=1):
        starter = t.get("starter", "").strip()
        tasks.append(f'<div class="task"><div class="tn">{n}</div><div class="tb"><h4>{e(t["title"])}<span>{t["points"]} points</span></h4>'
                     f'<p>{e(t["prompt"].replace("shown below", "shown on the task page"))}</p>{code(starter) if starter else ""}</div></div>')
    pts = sum(t["points"] for t in w["tasks"])
    free_tag = '<span class="pill">Free</span>' if i <= free else ""
    return f"""
<section class="chapter" id="ch{i}">
  <div class="ch-head"><div class="ch-num">Week {i}{free_tag}</div><h2>{e(w["title"])}</h2><p class="tagline">{e(w["tagline"])}</p></div>
  <div class="learn"><h3>This week you'll learn</h3><ul>{topics}</ul></div>
  <h3>Graded tasks: {len(w["tasks"])} tasks, {pts} points</h3>
  <p class="small">The starter code is what you see when you open the task. Finish it, run it, then press Submit.</p>
  {"".join(tasks)}
</section>"""


def build(key, c):
    a = art.COURSES[key]
    page = c["page"]
    weeks = c["weeks"]
    free = c.get("free_weeks", FREE_WEEKS)
    total_tasks = sum(len(w["tasks"]) for w in weeks)
    total_points = sum(t["points"] for w in weeks for t in w["tasks"])
    toc = "".join(f'<li><a href="#ch{i}"><span>Week {i}</span>{e(w["title"])}</a></li>' for i, w in enumerate(weeks, start=1))
    outcomes = "".join(f"<li>{e(o)}</li>" for o in page["outcomes"])
    card = "".join(f"<tr><td>{code(x)}</td><td>{e(y)}</td></tr>" for x, y in CARD[key])
    gloss = "".join(f'<tr><td>{e(x)}</td><td class="bn">{e(y)}</td><td>{e(z)}</td></tr>' for x, y, z in GLOSSARY[key])
    rhythm = "".join(f"<tr><td><b>{e(x)}</b></td><td>{e(y)}</td></tr>" for x, y in RHYTHM)
    plan = "".join(f"<tr><td>{e(x)}</td><td><b>{e(y)}</b></td><td>{e(z)}</td></tr>" for x, y, z in CLASS_PLAN)
    check = "".join(f"<li>{e(x)}</li>" for x in CHECK[key])
    wt, wp = WELCOME[key]
    chapters = "".join(chapter(i, w, free) for i, w in enumerate(weeks, start=1))
    body = f"""
{doc.cover_page(key)}
<section class="page-section">
  <h2 class="plain">Contents</h2>
  <ol class="toc">
    <li><a href="#how"><span>Start</span>How this course works</a></li>
    <li><a href="#card"><span>Start</span>Reference card</a></li>
    {toc}
    <li><a href="#glossary"><span>End</span>Words in English and Bangla</a></li>
    <li><a href="#teachers"><span>End</span>For parents and teachers</a></li>
  </ol>
  <div class="box welcome"><h3>{e(wt)}</h3><p>{e(wp)}</p></div>
  <div class="box"><h3>Who it's for</h3><p>{e(page["audience"])}</p></div>
</section>

<section class="page-section" id="how">
  <h2 class="plain">How this course works</h2>
  <div class="three">
    <div class="box"><div class="big">1</div><h3>Live class</h3><p>Once a week, {c["live_minutes"]} minutes online with your teacher.</p></div>
    <div class="box"><div class="big">2</div><h3>Course book</h3><p>The course book, free on the course page, explains every idea with examples. Read it after class.</p></div>
    <div class="box"><div class="big">3</div><h3>Graded tasks</h3><p>{e(LAB[key])}</p></div>
  </div>
  <h3>What you'll be able to do</h3><ul class="outcomes">{outcomes}</ul>
  <h3>A good week</h3>
  <table class="cmds"><tbody>{rhythm}</tbody></table>
  <h3>Good to know</h3>
  <ul>
    <li>{free_text(free)}. The rest of the course comes with your plan.</li>
    <li>There are {total_tasks} graded tasks worth {total_points} points in all. You can try a task again until it passes.</li>
    <li>Finish the course to earn your certificate.</li>
  </ul>
  <div class="box check"><h3>Before you press Submit</h3><ul>{check}</ul></div>
</section>

<section class="page-section" id="card">
  <h2 class="plain">Reference card</h2>
  <p>Keep this page open while you work. Every line here is used somewhere in the course.</p>
  <table class="cmds ref"><thead><tr><th>Code</th><th>What it does</th></tr></thead><tbody>{card}</tbody></table>
</section>

{chapters}

<section class="page-section" id="glossary">
  <h2 class="plain">Words in English and Bangla</h2>
  <table class="cmds"><thead><tr><th>English</th><th>বাংলা</th><th>Meaning</th></tr></thead><tbody>{gloss}</tbody></table>
  <div class="box welcome"><h3>You finished the course</h3><p>Pass the graded tasks to earn your certificate. Then
  build something of your own with what you learned, and show it to your class.</p></div>
</section>

<section class="page-section" id="teachers">
  <h2 class="plain">For parents and teachers</h2>
  <h3>Teachers: a plan for every live class</h3>
  <p>Each week has one {c["live_minutes"]}-minute live online class. Schedule all eight at once in Live classes with Repeat every week.</p>
  <table class="cmds"><thead><tr><th>Minutes</th><th>Part</th><th>What happens</th></tr></thead><tbody>{plan}</tbody></table>
  <h3>Parents: how to help</h3>
  <ul><li>Ask your child to show you one program from this week and explain how it works.</li>
  <li>Praise the fix, not only the result: most of programming is finding and fixing small mistakes.</li>
  <li>Twenty minutes, four days a week, beats one long session.</li>
  <li>The task answers are not in this book on purpose. Ask the teacher in class if your child is stuck.</li></ul>
</section>"""
    css = BASE_CSS + doc.css(key, f"Ignite Lab | {a['short']} guide book")
    p = art.palette(a["accent"])
    css += (f".ch-head {{ background: {p['field']}; }} .learn {{ background: {p['soft']}; border-left-color: {a['accent']}; }}"
            f" .task h4 span {{ color: {a['accent']}; }} .outcomes li::marker {{ color: {a['accent']}; }}")
    return (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>{e(a["short"])}: guide book</title>'
            f'<style>{doc.FONT_IMPORT}{css}</style></head><body>{body}</body></html>')


BASE_CSS = r"""
@page { size: A4; margin: 16mm 15mm 18mm; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { color: #141A26; font-size: 10.5pt; line-height: 1.55; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
a { color: inherit; text-decoration: none; }
p { margin: 0 0 8px; }
code { font-family: "JetBrains Mono", Consolas, monospace; font-size: 0.92em; }
pre.code { background: #141A26; color: #F1F4F8; border-radius: 8px; padding: 9px 13px; font-size: 8.8pt; line-height: 1.5; margin: 6px 0 4px; white-space: pre-wrap; break-inside: avoid; }
table.ref pre.code { margin: 0; padding: 5px 9px; }
h2 { font-size: 22pt; line-height: 1.15; margin: 0 0 4px; }
h2.plain { margin-bottom: 14px; }
h3 { font-size: 12.5pt; margin: 14px 0 6px; }
h4 { margin: 0 0 2px; font-size: 10.5pt; }
ul, ol { margin: 0 0 8px; padding-left: 20px; }
li { margin-bottom: 3px; }
.small { font-size: 9pt; color: #556070; }
.page-section, .chapter { break-before: page; }
.toc { list-style: none; padding: 0; }
.toc li { border-bottom: 1px solid #E1E6ED; padding: 7px 0; margin: 0; }
.toc a { display: flex; gap: 14px; font-weight: 500; }
.toc span { width: 60px; font-weight: 600; font-size: 9pt; padding-top: 2px; }
.box { border: 1px solid #E1E6ED; border-radius: 10px; padding: 10px 14px; margin: 10px 0; break-inside: avoid; }
.box h3 { margin-top: 0; }
.box p:last-child, .box ul:last-child { margin-bottom: 0; }
.welcome { background: #FFF4EC; border-color: #FFD9C2; }
.check { background: #F3F6FA; }
.three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.three .box { margin: 0; }
.three p { font-size: 9.4pt; }
.big { font-size: 26pt; font-weight: 700; line-height: 1; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9.6pt; }
th, td { text-align: left; vertical-align: top; padding: 6px 9px; border-bottom: 1px solid #E1E6ED; }
thead th { color: #fff; font-weight: 500; }
tr { break-inside: avoid; }
table.ref td:first-child { width: 58%; }
.ch-head { color: #fff; border-radius: 12px; padding: 14px 18px; margin-bottom: 12px; border-bottom: 4px solid #FF6B2B; }
.ch-num { font-weight: 600; font-size: 10pt; opacity: 0.85; }
.ch-head h2 { color: #fff; }
.tagline { margin: 2px 0 0; font-size: 11pt; opacity: 0.92; }
.pill { background: #FF6B2B; color: #fff; font-size: 8pt; padding: 1px 8px; border-radius: 99px; margin-left: 8px; vertical-align: 1px; }
.learn { border-left: 4px solid; padding: 8px 14px; border-radius: 6px; margin-bottom: 10px; break-inside: avoid; }
.learn h3 { margin-top: 0; }
.learn ul { margin: 0; }
.task { display: flex; gap: 10px; border: 1px solid #E1E6ED; border-radius: 8px; padding: 9px 12px; margin-bottom: 8px; break-inside: avoid; }
.tb { flex: 1; min-width: 0; }
.task p { margin: 0; font-size: 9.8pt; }
.tn { width: 24px; height: 24px; border-radius: 50%; background: #141A26; color: #fff; font-weight: 700; font-size: 10pt; display: grid; place-items: center; flex-shrink: 0; }
.task h4 span { font-weight: 500; font-size: 9pt; margin-left: 8px; }
"""


def main(keys):
    from syllabus import courses
    all_c = courses()
    out_dir = os.path.join(doc.ROOT, "public", "course-books")
    review = os.path.join(os.path.dirname(doc.ROOT), "Courses")
    tmp = os.path.join(HERE, "out")
    os.makedirs(tmp, exist_ok=True)
    for key in keys:
        path = os.path.join(tmp, f"guide_{key}.html")
        with open(path, "w", encoding="utf-8") as f:
            f.write(build(key, all_c[key]))
        pdf = os.path.join(out_dir, pdf_name(key))
        doc.print_pdf(path, pdf)
        if os.path.isdir(review):
            shutil.copyfile(pdf, os.path.join(review, os.path.basename(pdf)))
        print("wrote", pdf)


if __name__ == "__main__":
    main(sys.argv[1:] or KEYS)
