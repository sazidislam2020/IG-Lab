import{w as e}from"./data-DIC_qtAI.js";const t=[{id:"w1",title:"Numbers, lists and loops",markdown:'# Numbers, lists and loops\n\nThis book uses three months of daily weather from Lisbon, Oslo and Nairobi. Every example has a **Run in Python** button that opens the Python lab beside the page and runs the code. The weather file is already there, at `data/weather.csv`.\n\n## A week of temperatures\n\n```python\nweek = [14.2, 15.8, 13.1, 16.4, 17.0, 12.9, 15.5]\n\nprint("Warmest:", max(week))\nprint("Coldest:", min(week))\nprint("Average:", round(sum(week) / len(week), 1))\n```\n\nA list keeps values in order. `max`, `min`, `sum` and `len` work on any list of numbers.\n\n## Doing something for each value\n\n```python\nweek = [14.2, 15.8, 13.1, 16.4, 17.0, 12.9, 15.5]\ndays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]\n\nfor day, temp in zip(days, week):\n    label = "warm" if temp >= 15 else "cool"\n    print(f"{day}: {temp}°C, {label}")\n```\n\n`zip` walks two lists side by side. The `f"..."` string puts values straight into the text.\n\n> **Try it:** count the warm days. Start with `warm = 0` and add 1 inside the loop when `temp >= 15`.\n'},{id:"w2",title:"Reading the file",markdown:`# Reading the file

Python's \`csv\` module reads a CSV file row by row. Each row becomes a dictionary keyed by the column names.

\`\`\`python
import csv

with open("data/weather.csv") as f:
    rows = list(csv.DictReader(f))

print(len(rows), "rows")
print(rows[0])
\`\`\`

Everything in a CSV file is text, so numbers need converting with \`float\` before you can do maths on them.

\`\`\`python
import csv

with open("data/weather.csv") as f:
    rows = list(csv.DictReader(f))

rainy = [r for r in rows if r["city"] == "Oslo" and float(r["rain_mm"]) > 0]
print("Rainy days in Oslo:", len(rainy))

wettest = max(rows, key=lambda r: float(r["rain_mm"]))
print("Wettest day:", wettest["date"], wettest["city"], wettest["rain_mm"], "mm")
\`\`\`

The square brackets with \`for\` and \`if\` inside are a *list comprehension*: a short way to build a new list from an old one.
`},{id:"w3",title:"Tables with pandas",markdown:`# Tables with pandas

For real tables, most people use **pandas**. The lab downloads it the first time you use it, which takes a few seconds.

\`\`\`python
import pandas as pd

df = pd.read_csv("data/weather.csv", parse_dates=["date"])
df.head()
\`\`\`

The last line of a cell is shown as a table, just like in a notebook.

## Summaries by group

\`\`\`python
import pandas as pd

df = pd.read_csv("data/weather.csv", parse_dates=["date"])
summary = df.groupby("city").agg(
    avg_max=("temp_max", "mean"),
    coldest=("temp_min", "min"),
    rain_total=("rain_mm", "sum"),
    rainy_days=("rain_mm", lambda s: (s > 0).sum()),
)
summary.round(1)
\`\`\`

## By month

\`\`\`python
import pandas as pd

df = pd.read_csv("data/weather.csv", parse_dates=["date"])
df["month"] = df["date"].dt.month_name()
pd.pivot_table(df, index="month", columns="city", values="temp_max", aggfunc="mean", sort=False).round(1)
\`\`\`

A pivot table puts one variable down the side and another across the top.

> **Try it:** add a column \`range\` with \`df["temp_max"] - df["temp_min"]\`, then find which city has the biggest average daily range.
`},{id:"w4",title:"Drawing a chart",markdown:`# Drawing a chart

\`matplotlib\` draws charts. The lab shows each figure under the code.

\`\`\`python
import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("data/weather.csv", parse_dates=["date"])

fig, ax = plt.subplots(figsize=(8, 3.5))
for city, rows in df.groupby("city"):
    ax.plot(rows["date"], rows["temp_max"], label=city, linewidth=1.5)
ax.set_ylabel("Daily high (°C)")
ax.set_title("January to March 2026")
ax.legend()
plt.show()
\`\`\`

## Rain by week

\`\`\`python
import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("data/weather.csv", parse_dates=["date"])
weekly = df.set_index("date").groupby("city")["rain_mm"].resample("W").sum().unstack(0)

fig, ax = plt.subplots(figsize=(8, 3.5))
width = 0.27
for i, city in enumerate(weekly.columns):
    ax.bar([w + i * width for w in range(len(weekly))], weekly[city], width=width, label=city)
ax.set_xticks([w + width for w in range(len(weekly))])
ax.set_xticklabels(weekly.index.strftime("%d %b"), rotation=45)
ax.set_ylabel("Rain (mm)")
ax.legend()
plt.tight_layout()
plt.show()
\`\`\`

\`resample("W")\` groups the days into weeks. Each city's bars sit side by side, shifted by one bar width.

> **Try it:** draw one chart per city with \`plt.subplots(3, 1, sharex=True)\`.
`}],s={title:"A Weather Diary in Python",author:"Learning Engine",description:"Python basics, reading files, pandas and charts, with three months of weather from three cities.",chapters:t,datasets:e()};export{s as default};
