# The three Ignite Lab course books (Courses/*.pdf), as course data.
#
# Each course is 8 weeks. Each week is one chapter of the book:
#   - a "live" module: the weekly online class (a teacher schedules the
#     actual session on it from Create class),
#   - a "classwork" module with the chapter's practice tasks
#     (the last week is the "boss" module instead).
#
# Task text, starter code, solutions and expected output come from the
# books' task cards and answer keys. build.py runs every solution and
# checks it prints the expected output before writing the migration.

DATA_ROWS = '''date,product,category,city,units,price
2026-01-03,Rice 5kg,Grocery,Dhaka,12,420
2026-01-09,Notebook,Stationery,Dhaka,35,60
2026-01-25,Data card,Mobile,Dhaka,40,299
2026-02-10,Data card,Mobile,Sylhet,22,299
2026-02-20,Pen box,Stationery,Dhaka,25,90
2026-03-15,Notebook,Stationery,Sylhet,20,60
'''

SALES_HEAD = 'import io\nimport pandas as pd\ndata = """' + DATA_ROWS + '"""\ndf = pd.read_csv(io.StringIO(data))\n'
SALES_REV = SALES_HEAD + 'df["revenue"] = df["units"] * df["price"]\n'

CITY_CSV = 'import csv\nimport io\n{extra}data = """city,units\nDhaka,12\nSylhet,9\nDhaka,40\nChattogram,15\nSylhet,22\n"""\n'

SURVEY_HEAD = '''import io
import pandas as pd
data = """student,class,city,study_hours,phone_hours,marks
1,9,Dhaka,2.0,4.0,62
2,9,Dhaka,3.5,2.5,74
3,10,Dhaka,4.0,2.0,81
4,10,Chattogram,1.5,5.0,55
5,9,Chattogram,3.0,3.0,70
6,10,Sylhet,2.5,3.5,66
7,9,Sylhet,4.5,1.5,88
8,10,Chattogram,5.0,1.0,92
"""
df = pd.read_csv(io.StringIO(data))
'''


def T(title, points, prompt, starter, solution, expected, language="python"):
    return dict(title=title, points=points, prompt=prompt, starter=starter,
                solution=solution, expected=expected, language=language)


# ---------------------------------------------------------------------------
# Book 1: Python Starter (Beginner)
# ---------------------------------------------------------------------------
BEGINNER = dict(
    key="beginner",
    page=dict(
        tagline="Your first programs, one small step at a time.",
        level="Beginner",
        audience="Class 6 to 8, ages 11 to 14. No experience needed.",
        accent="#16A34A",
        book="IgniteLab_1_Beginner_Python_Starter.pdf",
        order=1,
        outcomes=[
            "Write and run Python programs that print, calculate and ask questions",
            "Store and change information with variables, numbers and text",
            "Make your program choose with if, elif and else",
            "Repeat work with for and while loops",
            "Keep many values in a list and work with them",
            "Write your own functions, and build a guessing game and a quiz game",
        ],
    ),
    title="Python Starter (Beginner)",
    description=(
        "Your first real Python programs, one small step at a time. For class 6 to 8 "
        "(ages 11 to 14), no experience needed. 8 weeks: one live online class and "
        "three graded tasks each week, ending with a quiz game you build yourself."
    ),
    live_minutes=60,
    weeks=[
        dict(
            title="Print and variables",
            tagline="Make the computer talk, and teach it to remember.",
            topics=["What a program is", "Showing text with print()", "Storing things in variables",
                    "Mixing variables into sentences"],
            tasks=[
                T("Say hello", 20, "Print the message Hello, Bangladesh! exactly as written.",
                  "# Write your code below\n",
                  'print("Hello, Bangladesh!")\n',
                  "Hello, Bangladesh!"),
                T("Your name and age", 30,
                  "The variables name and age are set for you. Print one line that looks like: "
                  "My name is Rafi and I am 12 years old. Use the variables, do not type the values.",
                  'name = "Rafi"\nage = 12\n# Print the sentence\n',
                  'name = "Rafi"\nage = 12\nprint(f"My name is {name} and I am {age} years old")\n',
                  "My name is Rafi and I am 12 years old"),
                T("Shop total", 50,
                  "A pen costs 25 taka and you buy 4. Calculate the total in a variable called total, "
                  "then print Total: 100 taka.",
                  "price = 25\nquantity = 4\n# Calculate total, then print it\n",
                  'price = 25\nquantity = 4\ntotal = price * quantity\nprint(f"Total: {total} taka")\n',
                  "Total: 100 taka"),
            ],
        ),
        dict(
            title="Numbers and input",
            tagline="Use Python as a calculator, and let the user type answers.",
            topics=["Adding, subtracting, multiplying, dividing", "Whole numbers and decimals",
                    "Division with // and %", "Asking questions with input()"],
            tasks=[
                T("Rickshaw fare", 30,
                  "The fare is the base fare plus the distance times the rate per km. "
                  "Print Fare: 125 taka using the variables.",
                  "distance_km = 7\nrate_per_km = 15\nbase_fare = 20\n# Print the fare\n",
                  'distance_km = 7\nrate_per_km = 15\nbase_fare = 20\n'
                  'print(f"Fare: {base_fare + distance_km * rate_per_km} taka")\n',
                  "Fare: 125 taka"),
                T("Share the biscuits", 30,
                  "Share the biscuits between the friends. Print Each friend gets 3, left over: 2. Use // and %.",
                  "biscuits = 17\nfriends = 5\n# Print the result\n",
                  'biscuits = 17\nfriends = 5\neach = biscuits // friends\nleft = biscuits % friends\n'
                  'print(f"Each friend gets {each}, left over: {left}")\n',
                  "Each friend gets 3, left over: 2"),
                T("Temperature converter", 40,
                  "Fahrenheit = celsius x 9 / 5 + 32. Print 30C = 86.0F using the variables.",
                  "celsius = 30\n# Work out fahrenheit, then print\n",
                  'celsius = 30\nfahrenheit = celsius * 9 / 5 + 32\nprint(f"{celsius}C = {fahrenheit}F")\n',
                  "30C = 86.0F"),
            ],
        ),
        dict(
            title="Making decisions",
            tagline="Let your program choose what to do.",
            topics=["Comparing values", "if, elif and else", "Combining tests with and, or, not",
                    "Why spaces at the start of a line matter"],
            tasks=[
                T("Ticket price", 30,
                  "Children under 12 pay 50 taka, everyone else pays 100 taka. For age 9, print Ticket: 50 taka.",
                  "age = 9\n# Decide the price and print it\n",
                  'age = 9\nif age < 12:\n    print("Ticket: 50 taka")\nelse:\n    print("Ticket: 100 taka")\n',
                  "Ticket: 50 taka"),
                T("Grade", 30,
                  "80 or more is A+, 70 or more is A, 60 or more is B, anything lower is C. "
                  "For 78 marks, print Grade: A.",
                  "marks = 78\n# Print the grade\n",
                  'marks = 78\nif marks >= 80:\n    grade = "A+"\nelif marks >= 70:\n    grade = "A"\n'
                  'elif marks >= 60:\n    grade = "B"\nelse:\n    grade = "C"\nprint(f"Grade: {grade}")\n',
                  "Grade: A"),
                T("Leap year", 40,
                  "A year is a leap year if it divides by 4, except years that divide by 100, unless they "
                  "also divide by 400. For 2024 print 2024 is a leap year. Hint: year % 4 == 0.",
                  "year = 2024\n# Print whether it is a leap year\n",
                  'year = 2024\nif year % 4 == 0 and (year % 100 != 0 or year % 400 == 0):\n'
                  '    print(f"{year} is a leap year")\nelse:\n    print(f"{year} is not a leap year")\n',
                  "2024 is a leap year"),
            ],
        ),
        dict(
            title="Loops",
            tagline="Repeat work without repeating yourself.",
            topics=["for loops and range()", "Adding up with a running total", "while loops",
                    "break and stopping on time"],
            tasks=[
                T("Countdown", 30, "Print 3, 2, 1 each on its own line, then Go!.",
                  "# Use a loop\n",
                  'for n in range(3, 0, -1):\n    print(n)\nprint("Go!")\n',
                  "3\n2\n1\nGo!"),
                T("Sum from 1 to 100", 30, "Add the numbers from 1 to 100 and print Total: 5050.",
                  "total = 0\n# Add the numbers, then print\n",
                  'total = 0\nfor n in range(1, 101):\n    total += n\nprint(f"Total: {total}")\n',
                  "Total: 5050"),
                T("Table of 7", 40,
                  "Print the 7 times table from 7 x 1 to 7 x 10, one line each, like 7 x 1 = 7.",
                  "# Use a loop\n",
                  'for i in range(1, 11):\n    print(f"7 x {i} = {7 * i}")\n',
                  "\n".join(f"7 x {i} = {7 * i}" for i in range(1, 11))),
            ],
        ),
        dict(
            title="Lists",
            tagline="Keep many values together in one place.",
            topics=["Creating a list and reading items", "Adding and removing items", "Looping over a list",
                    "sum, max, min and sorting"],
            tasks=[
                T("Fruit shop", 30,
                  'Add "litchi" to the list. Print the list, then print how many fruits there are.',
                  'fruits = ["mango", "banana"]\n# Add litchi, then print\n',
                  'fruits = ["mango", "banana"]\nfruits.append("litchi")\nprint(fruits)\nprint(len(fruits))\n',
                  "['mango', 'banana', 'litchi']\n3"),
                T("Highest score", 30, "Print the highest score as Highest: 87.",
                  "scores = [56, 87, 73, 64]\n# Print the highest\n",
                  'scores = [56, 87, 73, 64]\nprint(f"Highest: {max(scores)}")\n',
                  "Highest: 87"),
                T("Average marks", 40, "Work out the average of the marks and print Average: 77.5.",
                  "marks = [70, 85, 90, 65]\n# Print the average\n",
                  'marks = [70, 85, 90, 65]\nprint(f"Average: {sum(marks) / len(marks)}")\n',
                  "Average: 77.5"),
            ],
        ),
        dict(
            title="Functions",
            tagline="Name a piece of work once, use it as many times as you like.",
            topics=["Writing a function with def", "Parameters and return values", "Default values",
                    "Variables that live inside a function"],
            tasks=[
                T("Area of a rectangle", 30, "Finish area_rect so it returns length times width.",
                  "def area_rect(length, width):\n    # return the area\n    pass\n\nprint(area_rect(5, 3))\n",
                  "def area_rect(length, width):\n    return length * width\n\nprint(area_rect(5, 3))\n",
                  "15"),
                T("Even or odd", 30,
                  "Finish is_even so it returns True for even numbers and False otherwise.",
                  "def is_even(n):\n    # return True or False\n    pass\n\nprint(is_even(10))\nprint(is_even(7))\n",
                  "def is_even(n):\n    return n % 2 == 0\n\nprint(is_even(10))\nprint(is_even(7))\n",
                  "True\nFalse"),
                T("Taka to dollars", 40, "Finish taka_to_usd with a default rate of 120.",
                  "def taka_to_usd(taka, rate=120):\n    # return the amount in dollars\n    pass\n\n"
                  "print(taka_to_usd(1200))\nprint(taka_to_usd(1200, 100))\n",
                  "def taka_to_usd(taka, rate=120):\n    return taka / rate\n\n"
                  "print(taka_to_usd(1200))\nprint(taka_to_usd(1200, 100))\n",
                  "10.0\n12.0"),
            ],
        ),
        dict(
            title="Mini game: guess the number",
            tagline="Put loops, decisions and functions together in your first game.",
            topics=["How a guessing game works", "Random numbers with the random module",
                    "Keeping the game logic in a function", "Counting the number of tries"],
            live_note="In class, students play the guessing game and share their own versions.",
            tasks=[
                T("Check the guess", 30,
                  "Finish check_guess. It returns Too low, Too high or Correct!.",
                  "def check_guess(secret, guess):\n    # return Too low, Too high or Correct!\n    pass\n\n"
                  "print(check_guess(14, 10))\nprint(check_guess(14, 18))\nprint(check_guess(14, 14))\n",
                  'def check_guess(secret, guess):\n    if guess < secret:\n        return "Too low"\n'
                  '    if guess > secret:\n        return "Too high"\n    return "Correct!"\n\n'
                  "print(check_guess(14, 10))\nprint(check_guess(14, 18))\nprint(check_guess(14, 14))\n",
                  "Too low\nToo high\nCorrect!"),
                T("Count the attempts", 30,
                  "Finish count_attempts. Give back the attempt number on which the secret was guessed, or -1.",
                  "def count_attempts(secret, guesses):\n    # return the attempt number, or -1\n    pass\n\n"
                  "print(count_attempts(14, [10, 18, 14]))\nprint(count_attempts(14, [1, 2, 3]))\n",
                  "def count_attempts(secret, guesses):\n    for number, guess in enumerate(guesses, start=1):\n"
                  "        if guess == secret:\n            return number\n    return -1\n\n"
                  "print(count_attempts(14, [10, 18, 14]))\nprint(count_attempts(14, [1, 2, 3]))\n",
                  "3\n-1"),
                T("Hot or cold", 40,
                  "Return Hot if the guess is within 2 of the secret, Warm if within 5, otherwise Cold. "
                  "Hint: abs(a - b) gives the distance.",
                  "def hint(secret, guess):\n    # return Hot, Warm or Cold\n    pass\n\n"
                  "print(hint(14, 15))\nprint(hint(14, 10))\nprint(hint(14, 1))\n",
                  'def hint(secret, guess):\n    distance = abs(secret - guess)\n    if distance <= 2:\n'
                  '        return "Hot"\n    if distance <= 5:\n        return "Warm"\n    return "Cold"\n\n'
                  "print(hint(14, 15))\nprint(hint(14, 10))\nprint(hint(14, 1))\n",
                  "Hot\nWarm\nCold"),
            ],
        ),
        dict(
            title="Final project: quiz game",
            tagline="Build a complete program you can show your family.",
            topics=["Planning a program in small steps", "Storing questions in a list",
                    "Checking answers fairly", "Showing a final score"],
            live_note="In class, students show their quiz games.",
            boss=True,
            tasks=[
                T("Boss: Calculator", 50,
                  'Write a function called calculate(a, b, operation) that takes two numbers and an operation '
                  'string ("add", "subtract", "multiply", "divide"). Return the result. Handle division by zero '
                  'by returning "Error".',
                  'def calculate(a, b, operation):\n    # Your code here\n    pass\n\n'
                  'print(calculate(10, 5, "add"))\nprint(calculate(10, 5, "subtract"))\n'
                  'print(calculate(10, 5, "multiply"))\nprint(calculate(10, 0, "divide"))\n',
                  'def calculate(a, b, operation):\n    if operation == "add":\n        return a + b\n'
                  '    if operation == "subtract":\n        return a - b\n    if operation == "multiply":\n'
                  '        return a * b\n    if operation == "divide":\n        if b == 0:\n'
                  '            return "Error"\n        return a / b\n\n'
                  'print(calculate(10, 5, "add"))\nprint(calculate(10, 5, "subtract"))\n'
                  'print(calculate(10, 5, "multiply"))\nprint(calculate(10, 0, "divide"))\n',
                  "15\n5\n50\nError"),
                T("Score the quiz", 50,
                  "Finish score so it counts how many answers match the correct answers "
                  "(ignore capital letters and extra spaces).",
                  'def score(correct, answers):\n    # count the matches\n    pass\n\n'
                  'right = ["dhaka", "7", "60", "earth"]\nplayer = ["Dhaka", "7", "50", " earth "]\n'
                  'print(score(right, player))\n',
                  'def score(correct, answers):\n    total = 0\n    for right, given in zip(correct, answers):\n'
                  '        if given.strip().lower() == right:\n            total += 1\n    return total\n\n'
                  'right = ["dhaka", "7", "60", "earth"]\nplayer = ["Dhaka", "7", "50", " earth "]\n'
                  'print(score(right, player))\n',
                  "3"),
                T("Result message", 50,
                  "Finish message so it returns Excellent for 80 percent or more, Good for 50 percent or more, "
                  "and Try again below that. Percent = score x 100 // total.",
                  "def message(score, total):\n    # return the message\n    pass\n\n"
                  "print(message(9, 10))\nprint(message(3, 5))\nprint(message(1, 4))\n",
                  'def message(score, total):\n    percent = score * 100 // total\n    if percent >= 80:\n'
                  '        return "Excellent"\n    if percent >= 50:\n        return "Good"\n    return "Try again"\n\n'
                  "print(message(9, 10))\nprint(message(3, 5))\nprint(message(1, 4))\n",
                  "Excellent\nGood\nTry again"),
            ],
        ),
    ],
)


# ---------------------------------------------------------------------------
# Book 2: Python for Data Analysis (Intermediate)
# Chapters 3 to 8 use pandas: language "python-data" runs on Judge0's
# "Python for ML" runner, which has pandas and matplotlib.
# ---------------------------------------------------------------------------
PD = "python-data"

INTERMEDIATE = dict(
    key="intermediate",
    page=dict(
        tagline="Turn tables into answers with pandas and honest charts.",
        level="Intermediate",
        audience="Class 9 and 10, university students and job seekers. Needs basic Python.",
        accent="#2563EB",
        book="IgniteLab_2_Intermediate_Python_for_Data_Analysis.pdf",
        order=2,
        outcomes=[
            "Work with records as lists of dictionaries",
            "Read CSV files and total them by group",
            "Load, explore and sort tables with pandas",
            "Filter, group and summarise data to answer real questions",
            "Find and clean missing and messy values",
            "Pick honest charts and write findings from a full survey analysis",
        ],
    ),
    title="Python for Data Analysis (Intermediate)",
    description=(
        "Turn tables into answers with pandas and honest charts. For class 9 and 10, university "
        "students and job seekers. Needs basic Python. 8 weeks: one live online class and three "
        "graded tasks each week, ending with a full survey analysis."
    ),
    live_minutes=60,
    weeks=[
        dict(
            title="Python recap for data",
            tagline="The Python you already know, pointed at real records.",
            topics=["Records as a list of dictionaries", "Totals with loops and comprehensions",
                    "Counting with a dictionary", "Sorting records by a field"],
            tasks=[
                T("Total revenue", 30,
                  "Add up units times price for every sale, and print the total in the form shown below.",
                  'sales = [\n    {"item": "Rice 5kg", "units": 12, "price": 420},\n'
                  '    {"item": "Notebook", "units": 35, "price": 60},\n'
                  '    {"item": "Data card", "units": 22, "price": 299},\n'
                  '    {"item": "Pen box", "units": 25, "price": 90},\n]\n# Print the total revenue\n',
                  'sales = [\n    {"item": "Rice 5kg", "units": 12, "price": 420},\n'
                  '    {"item": "Notebook", "units": 35, "price": 60},\n'
                  '    {"item": "Data card", "units": 22, "price": 299},\n'
                  '    {"item": "Pen box", "units": 25, "price": 90},\n]\n'
                  'total = sum(s["units"] * s["price"] for s in sales)\nprint(f"Total revenue: {total}")\n',
                  "Total revenue: 15968"),
                T("Best seller", 30,
                  "Find the item with the most units and print it in the form shown below.",
                  'sales = [\n    {"item": "Rice 5kg", "units": 12},\n    {"item": "Notebook", "units": 35},\n'
                  '    {"item": "Data card", "units": 22},\n]\n# Print the best seller\n',
                  'sales = [\n    {"item": "Rice 5kg", "units": 12},\n    {"item": "Notebook", "units": 35},\n'
                  '    {"item": "Data card", "units": 22},\n]\n'
                  'best = max(sales, key=lambda s: s["units"])\nprint(f"Best seller: {best[\'item\']}")\n',
                  "Best seller: Notebook"),
                T("Sales per city", 40, "Count how many sales each city has. Print the dictionary.",
                  'cities = ["Dhaka", "Sylhet", "Dhaka", "Chattogram", "Dhaka", "Sylhet"]\ncounts = {}\n'
                  '# Fill counts, then print it\n',
                  'cities = ["Dhaka", "Sylhet", "Dhaka", "Chattogram", "Dhaka", "Sylhet"]\ncounts = {}\n'
                  'for city in cities:\n    counts[city] = counts.get(city, 0) + 1\nprint(counts)\n',
                  "{'Dhaka': 3, 'Sylhet': 2, 'Chattogram': 1}"),
            ],
        ),
        dict(
            title="Reading a CSV file",
            tagline="Load real data from a file and answer questions with the csv module.",
            topics=["What a CSV file is", "Reading rows with csv.DictReader", "Turning text into numbers",
                    "Totals by group, and saving results"],
            tasks=[
                T("Count the rows", 30, "Read the data and print Rows: 5.",
                  CITY_CSV.format(extra="") + "# Print the number of rows\n",
                  CITY_CSV.format(extra="") + 'rows = list(csv.DictReader(io.StringIO(data)))\n'
                  'print(f"Rows: {len(rows)}")\n',
                  "Rows: 5"),
                T("Total units", 30, "Add up the units column. Print the total in the form shown below.",
                  CITY_CSV.format(extra="") + "# Print the total units\n",
                  CITY_CSV.format(extra="") + 'rows = csv.DictReader(io.StringIO(data))\n'
                  'total = sum(int(r["units"]) for r in rows)\nprint(f"Total units: {total}")\n',
                  "Total units: 98"),
                T("Units by city", 40,
                  "Add up the units for each city and print them in alphabetical order, one per line, "
                  "like Dhaka: 52.",
                  CITY_CSV.format(extra="from collections import defaultdict\n")
                  + "# Total the units per city and print\n",
                  CITY_CSV.format(extra="from collections import defaultdict\n")
                  + 'totals = defaultdict(int)\nfor r in csv.DictReader(io.StringIO(data)):\n'
                  '    totals[r["city"]] += int(r["units"])\nfor city in sorted(totals):\n'
                  '    print(f"{city}: {totals[city]}")\n',
                  "Chattogram: 15\nDhaka: 52\nSylhet: 31"),
            ],
        ),
        dict(
            title="pandas basics",
            tagline="Load a whole table in one line and look around.",
            topics=["Loading data with read_csv", "head, shape, dtypes, describe", "Selecting columns",
                    "Adding a column and sorting"],
            tasks=[
                T("Shape of the data", 30, "Load the data and print Rows: 6, Columns: 6.",
                  SALES_HEAD + "# Print the rows and columns\n",
                  SALES_HEAD + 'rows, cols = df.shape\nprint(f"Rows: {rows}, Columns: {cols}")\n',
                  "Rows: 6, Columns: 6", PD),
                T("Total revenue", 30,
                  "Add a revenue column (units times price) and print the total in the form shown below.",
                  SALES_HEAD + "# Add revenue, print the total\n",
                  SALES_REV + 'print(f"Total revenue: {df[\'revenue\'].sum()}")\n',
                  "Total revenue: 29128", PD),
                T("Top 3 sales", 40,
                  "Print the three sales with the biggest revenue, showing only product and revenue, sorted "
                  "from biggest. Use to_string(index=False) so the format matches.",
                  SALES_REV + "# Print the top 3\n",
                  SALES_REV + 'top = df.sort_values("revenue", ascending=False).head(3)\n'
                  'print(top[["product", "revenue"]].to_string(index=False))\n',
                  None, PD),
            ],
        ),
        dict(
            title="Filtering rows and columns",
            tagline="Ask a question of the table and keep only the rows that answer it.",
            topics=["Boolean masks", "Combining conditions with & and |", "isin, str.contains and query",
                    "loc, nlargest"],
            tasks=[
                T("Dhaka only", 30, "Keep only the Dhaka sales and print how many there are as Dhaka sales: 4.",
                  SALES_HEAD + "# Filter and print\n",
                  SALES_HEAD + 'dhaka = df[df["city"] == "Dhaka"]\nprint(f"Dhaka sales: {len(dhaka)}")\n',
                  "Dhaka sales: 4", PD),
                T("Big mobile sales", 30,
                  "Keep sales where units are at least 25 and the category is Stationery or Mobile. "
                  "Print the product column using to_string(index=False).",
                  SALES_HEAD + "# Filter and print the product column\n",
                  SALES_HEAD + 'mask = (df["units"] >= 25) & df["category"].isin(["Stationery", "Mobile"])\n'
                  'print(df[mask]["product"].to_string(index=False))\n',
                  None, PD),
                T("Not in Dhaka", 40,
                  "Keep the sales that are not in Dhaka (use !=). Print the product and city columns with "
                  "to_string(index=False).",
                  SALES_HEAD + "# Filter and print\n",
                  SALES_HEAD + 'other = df[df["city"] != "Dhaka"]\n'
                  'print(other[["product", "city"]].to_string(index=False))\n',
                  None, PD),
            ],
        ),
        dict(
            title="Grouping and summarising",
            tagline="Turn thousands of rows into a table of answers.",
            topics=["groupby and a summary function", "Several summaries at once with agg",
                    "Counting with value_counts", "Dates, months and pivot tables"],
            live_note="In class, the teacher walks through a full groupby analysis.",
            tasks=[
                T("Revenue by category", 30, "Total the revenue for each category. Print it using to_string().",
                  SALES_REV + "# Group and print\n",
                  SALES_REV + 'print(df.groupby("category")["revenue"].sum().to_string())\n',
                  None, PD),
                T("Average units by city", 30,
                  "Find the average units per sale in each city, rounded to 1 decimal place. "
                  "Print it using to_string().",
                  SALES_HEAD + "# Group, average, round, print\n",
                  SALES_HEAD + 'avg = df.groupby("city")["units"].mean().round(1)\nprint(avg.to_string())\n',
                  None, PD),
                T("Revenue by month", 40,
                  "Convert the date column, then total the revenue for each month number. "
                  "Print it using to_string().",
                  SALES_REV + "# Convert dates, group by month, print\n",
                  SALES_REV + 'df["month"] = pd.to_datetime(df["date"]).dt.month\n'
                  'print(df.groupby("month")["revenue"].sum().to_string())\n',
                  None, PD),
            ],
        ),
        dict(
            title="Missing and messy values",
            tagline="Real data is dirty. Cleaning it is most of the job.",
            topics=["Finding missing values", "Filling or dropping them", "Fixing spelling and capital letters",
                    "Removing duplicates"],
            tasks=[
                T("Count the gaps", 30, "Count the missing values in each column and print them using to_string().",
                  'import io\nimport pandas as pd\ndata = """name,marks,city\nAnika,78,Dhaka\nRafi,,Sylhet\n'
                  'Tania,91,\nSamir,,Dhaka\n"""\ndf = pd.read_csv(io.StringIO(data))\n# Print the missing counts\n',
                  'import io\nimport pandas as pd\ndata = """name,marks,city\nAnika,78,Dhaka\nRafi,,Sylhet\n'
                  'Tania,91,\nSamir,,Dhaka\n"""\ndf = pd.read_csv(io.StringIO(data))\n'
                  'print(df.isna().sum().to_string())\n',
                  None, PD),
                T("Tidy the cities", 30,
                  "Clean the city column (remove spaces, capitalise each word), then print the unique cities "
                  "as a list.",
                  'import io\nimport pandas as pd\ndata = """name,city\nAnika,dhaka\nRafi,SYLHET\nTania, Dhaka\n'
                  'Samir,dhaka\n"""\ndf = pd.read_csv(io.StringIO(data))\n# Clean the city column, print unique cities\n',
                  'import io\nimport pandas as pd\ndata = """name,city\nAnika,dhaka\nRafi,SYLHET\nTania, Dhaka\n'
                  'Samir,dhaka\n"""\ndf = pd.read_csv(io.StringIO(data))\n'
                  'df["city"] = df["city"].str.strip().str.title()\nprint(df["city"].unique().tolist())\n',
                  "['Dhaka', 'Sylhet']", PD),
                T("Fill with the mean", 40,
                  "Fill the missing marks with the mean of the other marks, then print the marks column using "
                  "to_string(index=False).",
                  'import io\nimport pandas as pd\ndata = """name,marks\nAnika,80\nRafi,\nTania,90\nSamir,70\n"""\n'
                  'df = pd.read_csv(io.StringIO(data))\n# Fill the gap and print marks\n',
                  'import io\nimport pandas as pd\ndata = """name,marks\nAnika,80\nRafi,\nTania,90\nSamir,70\n"""\n'
                  'df = pd.read_csv(io.StringIO(data))\ndf["marks"] = df["marks"].fillna(df["marks"].mean())\n'
                  'print(df["marks"].to_string(index=False))\n',
                  None, PD),
            ],
        ),
        dict(
            title="Charts that say something",
            tagline="A good chart answers one question at a glance.",
            topics=["Bar charts for comparing", "Line charts for change over time",
                    "Using colour to point at the answer", "Five rules for honest charts"],
            tasks=[
                T("Data behind a bar chart", 30,
                  "A bar chart of units by product needs the totals first. Print the total units per product, "
                  "from biggest to smallest, with to_string().",
                  SALES_HEAD + "# Group, sort, print\n",
                  SALES_HEAD + 'units = df.groupby("product")["units"].sum()\n'
                  'print(units.sort_values(ascending=False).to_string())\n',
                  None, PD),
                T("Data behind a line chart", 30, "Print the revenue for each month number (1, 2, 3) with to_string().",
                  SALES_REV + "# Group by month and print\n",
                  SALES_REV + 'df["month"] = pd.to_datetime(df["date"]).dt.month\n'
                  'print(df.groupby("month")["revenue"].sum().to_string())\n',
                  None, PD),
                T("Which bar is orange?", 40,
                  "Print the name of the city with the highest revenue as Highest: Dhaka. That is the bar you "
                  "would colour orange.",
                  SALES_REV + "# Find the top city\n",
                  SALES_REV + 'by_city = df.groupby("city")["revenue"].sum()\nprint(f"Highest: {by_city.idxmax()}")\n',
                  "Highest: Dhaka", PD),
            ],
        ),
        dict(
            title="Final project: survey analysis",
            tagline="Do a complete analysis, from raw file to three findings.",
            topics=["Planning an analysis with a question", "Summaries by group",
                    "Correlation and a scatter plot", "Writing findings honestly"],
            live_note="In class, students present their three findings.",
            boss=True,
            tasks=[
                T("Correlation", 50,
                  "Print the correlation between study_hours and marks, rounded to 2 decimal places, in the "
                  "form shown below.",
                  SURVEY_HEAD + "# Print the correlation\n",
                  SURVEY_HEAD + 'r = df["study_hours"].corr(df["marks"])\nprint(f"Correlation: {r:.2f}")\n',
                  None, PD),
                T("Best city", 50, "Find the city with the highest average marks. Print it in the form shown below.",
                  SURVEY_HEAD + "# Find the best city\n",
                  SURVEY_HEAD + 'avg = df.groupby("city")["marks"].mean()\nprint(f"Best city: {avg.idxmax()}")\n',
                  "Best city: Sylhet", PD),
                T("Study groups", 50,
                  "Compare students who study 3 hours or more with the others. Print the average marks of each "
                  "group on two lines, rounded to 1 decimal place, in the form shown below.",
                  SURVEY_HEAD + "# Compare the two groups\n",
                  SURVEY_HEAD + 'high = df[df["study_hours"] >= 3]["marks"].mean()\n'
                  'low = df[df["study_hours"] < 3]["marks"].mean()\n'
                  'print(f"3 hours or more: {high:.1f}")\nprint(f"Under 3 hours: {low:.1f}")\n',
                  "3 hours or more: 81.0\nUnder 3 hours: 61.0", PD),
            ],
        ),
    ],
)


# ---------------------------------------------------------------------------
# Book 3: Olympiad Coding Puzzles (Expert)
# ---------------------------------------------------------------------------
EXPERT = dict(
    key="expert",
    page=dict(
        tagline="Contest-level problems, solved step by step.",
        level="Expert",
        audience="Olympiad teams, class 9 and up. Needs Python Starter.",
        accent="#7C3AED",
        book="IgniteLab_3_Expert_Olympiad_Coding_Puzzles.pdf",
        order=3,
        outcomes=[
            "Read a contest problem and pick a method that is fast enough",
            "Use prefix sums, two pointers, sliding windows and counting",
            "Sort and binary search, including binary search on the answer",
            "Solve problems with recursion, backtracking and greedy methods",
            "Build dynamic programming solutions",
            "Search graphs and grids with BFS and DFS, and compete in timed mock rounds",
        ],
    ),
    title="Olympiad Coding Puzzles (Expert)",
    description=(
        "Contest-level problems, solved step by step. For olympiad teams, class 9 and up. Needs "
        "Python Starter. 8 weeks: one live online class and graded puzzles each week, ending with "
        "two timed mock contest rounds."
    ),
    live_minutes=60,
    weeks=[
        dict(
            title="Thinking like a contest programmer",
            tagline="Read the problem, count the steps, pick a method that is fast enough.",
            topics=["The shape of a contest problem", "Reading input quickly", "Estimating speed before coding",
                    "Counting steps: O(n) and O(n squared)"],
            tasks=[
                T("Read and add", 30, "The text holds n and then n numbers. Parse it and print the sum of the numbers.",
                  'text = "5\\n3 1 4 1 5"\n# Parse the text and print the sum\n',
                  'text = "5\\n3 1 4 1 5"\ndata = text.split()\nn = int(data[0])\n'
                  'print(sum(int(x) for x in data[1:1 + n]))\n',
                  "14"),
                T("Biggest gap", 30,
                  "Print the difference between the biggest and the smallest number, using a single pass.",
                  "nums = [8, 3, 10, 1, 7]\n# Print max minus min\n",
                  "nums = [8, 3, 10, 1, 7]\nsmallest = biggest = nums[0]\nfor x in nums:\n"
                  "    smallest = min(smallest, x)\n    biggest = max(biggest, x)\nprint(biggest - smallest)\n",
                  "9"),
                T("Pairs with a given sum", 40,
                  "Count the pairs of positions i < j whose numbers add up to the target. Use two loops. This is "
                  "the slow method, and week 2 makes it faster.",
                  "nums = [1, 5, 3, 4, 2, 6, 0]\ntarget = 6\n# Count the pairs and print the count\n",
                  "nums = [1, 5, 3, 4, 2, 6, 0]\ntarget = 6\ncount = 0\nfor i in range(len(nums)):\n"
                  "    for j in range(i + 1, len(nums)):\n        if nums[i] + nums[j] == target:\n"
                  "            count += 1\nprint(count)\n",
                  "3"),
            ],
        ),
        dict(
            title="Arrays and strings",
            tagline="Four patterns that solve a third of all contest problems.",
            topics=["Prefix sums", "Two pointers", "Sliding windows", "Counting with Counter"],
            tasks=[
                T("Range sums", 30,
                  "Build prefix sums, then print the answer to each query (left and right are 0-based and "
                  "inclusive), one per line.",
                  "nums = [5, 2, 7, 1, 8, 3]\nqueries = [(0, 2), (1, 4), (3, 5)]\n# Print each range sum\n",
                  "nums = [5, 2, 7, 1, 8, 3]\nqueries = [(0, 2), (1, 4), (3, 5)]\nprefix = [0]\nfor x in nums:\n"
                  "    prefix.append(prefix[-1] + x)\nfor left, right in queries:\n"
                  "    print(prefix[right + 1] - prefix[left])\n",
                  "14\n18\n12"),
                T("Best window", 30, "Find the largest sum of 4 numbers in a row, using a sliding window.",
                  "nums = [1, 4, 2, 10, 2, 3, 1, 0, 20]\nk = 4\n# Print the best window sum\n",
                  "nums = [1, 4, 2, 10, 2, 3, 1, 0, 20]\nk = 4\nwindow = sum(nums[:k])\nbest = window\n"
                  "for i in range(k, len(nums)):\n    window += nums[i] - nums[i - k]\n    best = max(best, window)\n"
                  "print(best)\n",
                  "24"),
                T("First unique letter", 40,
                  "Print the position of the first letter that appears only once, or -1 if there is none. "
                  "Print one answer per word.",
                  'from collections import Counter\nwords = ["swiss", "aabb", "contest"]\n# Print one position per word\n',
                  'from collections import Counter\nwords = ["swiss", "aabb", "contest"]\nfor w in words:\n'
                  '    counts = Counter(w)\n    answer = -1\n    for i, ch in enumerate(w):\n'
                  '        if counts[ch] == 1:\n            answer = i\n            break\n    print(answer)\n',
                  "1\n-1\n0"),
            ],
        ),
        dict(
            title="Sorting and searching",
            tagline="Sort once, then answer questions in a flash.",
            topics=["Sorting with keys", "Binary search", "The bisect module", "Binary search on the answer"],
            tasks=[
                T("Rank the students", 30,
                  "Sort by marks from high to low, and by name for equal marks. Print one name and marks per line.",
                  'students = [("Rafi", 70), ("Anika", 85), ("Samir", 70), ("Tania", 92)]\n# Sort and print\n',
                  'students = [("Rafi", 70), ("Anika", 85), ("Samir", 70), ("Tania", 92)]\n'
                  'for name, marks in sorted(students, key=lambda s: (-s[1], s[0])):\n    print(name, marks)\n',
                  "Tania 92\nAnika 85\nRafi 70\nSamir 70"),
                T("How many are smaller?", 30,
                  "For each query, print how many numbers in the sorted list are smaller than it. Use bisect_left.",
                  "from bisect import bisect_left\nnums = [2, 4, 4, 7, 10, 15]\nqueries = [4, 8, 1, 20]\n"
                  "# Print one count per query\n",
                  "from bisect import bisect_left\nnums = [2, 4, 4, 7, 10, 15]\nqueries = [4, 8, 1, 20]\n"
                  "for q in queries:\n    print(bisect_left(nums, q))\n",
                  "1\n4\n0\n6"),
                T("Integer square root", 40,
                  "Find the largest whole number x with x times x not more than n, using binary search on the answer.",
                  "n = 1000000007\n# Print the integer square root\n",
                  "n = 1000000007\nlo, hi, best = 0, n, 0\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n"
                  "    if mid * mid <= n:\n        best = mid\n        lo = mid + 1\n    else:\n        hi = mid - 1\n"
                  "print(best)\n",
                  "31622"),
            ],
        ),
        dict(
            title="Recursion and backtracking",
            tagline="Solve a big problem by trusting a smaller copy of it.",
            topics=["Base case and recursive case", "Why naive recursion explodes, and memoisation", "Fast power",
                    "Backtracking: trying every choice"],
            tasks=[
                T("Sum of digits", 30,
                  "Write a recursive function that adds the digits of a number. Hint: n % 10 is the last digit, "
                  "n // 10 is the rest.",
                  "def sum_digits(n):\n    # use recursion\n    pass\n\nprint(sum_digits(12345))\nprint(sum_digits(7))\n",
                  "def sum_digits(n):\n    if n < 10:\n        return n\n    return n % 10 + sum_digits(n // 10)\n\n"
                  "print(sum_digits(12345))\nprint(sum_digits(7))\n",
                  "15\n7"),
                T("Fast power", 30, "Finish power so it uses the halving idea.",
                  "def power(x, n):\n    # halve n each time\n    pass\n\nprint(power(2, 40))\nprint(power(5, 0))\n",
                  "def power(x, n):\n    if n == 0:\n        return 1\n    half = power(x, n // 2)\n"
                  "    if n % 2 == 0:\n        return half * half\n    return half * half * x\n\n"
                  "print(power(2, 40))\nprint(power(5, 0))\n",
                  "1099511627776\n1"),
                T("Subsets with a given sum", 40,
                  "Count the subsets of the list whose numbers add up to the target (the empty subset does not "
                  "count unless the target is 0).",
                  "def count_subsets(nums, target):\n    # try leaving out or taking each number\n    pass\n\n"
                  "print(count_subsets([1, 2, 3, 4, 5], 5))\n",
                  "def count_subsets(nums, target):\n    def go(i, remaining):\n        if i == len(nums):\n"
                  "            return 1 if remaining == 0 else 0\n"
                  "        return go(i + 1, remaining) + go(i + 1, remaining - nums[i])\n    return go(0, target)\n\n"
                  "print(count_subsets([1, 2, 3, 4, 5], 5))\n",
                  "3"),
            ],
        ),
        dict(
            title="Greedy methods",
            tagline="Take the best-looking choice now, and prove it is safe.",
            topics=["What greedy means", "Coins and notes", "Scheduling activities", "When greedy fails"],
            tasks=[
                T("Fewest notes", 30, "Find the fewest notes and coins needed to make 1278 taka.",
                  "NOTES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]\namount = 1278\n# Print the fewest pieces\n",
                  "NOTES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]\namount = 1278\ncount = 0\n"
                  "for note in sorted(NOTES, reverse=True):\n    count += amount // note\n    amount %= note\n"
                  "print(count)\n",
                  "7"),
                T("Most jobs", 30,
                  "Find the largest number of jobs that do not overlap. A job may start at the moment the last one ends.",
                  "jobs = [(2, 5), (1, 3), (4, 7), (6, 8), (7, 9), (3, 4)]\n# Print the most jobs\n",
                  "jobs = [(2, 5), (1, 3), (4, 7), (6, 8), (7, 9), (3, 4)]\ncount, last_end = 0, 0\n"
                  "for start, end in sorted(jobs, key=lambda j: j[1]):\n    if start >= last_end:\n"
                  "        count += 1\n        last_end = end\nprint(count)\n",
                  "4"),
                T("Boats", 40,
                  "Count the boats needed. A boat carries one or two people with total weight at most the limit.",
                  "weights = [5, 1, 4, 2, 3, 3]\nlimit = 6\n# Print the number of boats\n",
                  "weights = sorted([5, 1, 4, 2, 3, 3])\nlimit = 6\nleft, right, count = 0, len(weights) - 1, 0\n"
                  "while left <= right:\n    if weights[left] + weights[right] <= limit:\n        left += 1\n"
                  "    right -= 1\n    count += 1\nprint(count)\n",
                  "3"),
            ],
        ),
        dict(
            title="Dynamic programming",
            tagline="When greedy fails and brute force is too slow, remember sub-answers.",
            topics=["State, base case and transition", "Counting ways", "Fewest coins, the right way",
                    "Knapsack and longest common subsequence"],
            tasks=[
                T("Staircase", 30, "Count the ways to climb 10 steps taking 1 or 2 steps at a time.",
                  "n = 10\n# Print the number of ways\n",
                  "n = 10\nways = [1, 1] + [0] * (n - 1)\nfor i in range(2, n + 1):\n"
                  "    ways[i] = ways[i - 1] + ways[i - 2]\nprint(ways[n])\n",
                  "89"),
                T("Fewest coins", 30,
                  "Find the fewest coins that make 11 with these coins. Greedy gives the wrong answer here.",
                  "coins = [1, 5, 6, 9]\namount = 11\n# Print the fewest coins\n",
                  "coins = [1, 5, 6, 9]\namount = 11\nbest = [0] + [10 ** 9] * amount\n"
                  "for a in range(1, amount + 1):\n    for coin in coins:\n        if coin <= a:\n"
                  "            best[a] = min(best[a], best[a - coin] + 1)\nprint(best[amount])\n",
                  "2"),
                T("Knapsack", 40, "Find the best total value the robot can carry. Each item can be taken once.",
                  "items = [(2, 12), (1, 10), (3, 20), (2, 15)]\ncapacity = 5\n# Print the best value\n",
                  "items = [(2, 12), (1, 10), (3, 20), (2, 15)]\ncapacity = 5\nbest = [0] * (capacity + 1)\n"
                  "for weight, value in items:\n    for w in range(capacity, weight - 1, -1):\n"
                  "        best[w] = max(best[w], best[w - weight] + value)\nprint(best[capacity])\n",
                  "37"),
            ],
        ),
        dict(
            title="Graphs: BFS and DFS",
            tagline="Maps, networks and mazes all look the same to a graph algorithm.",
            topics=["Nodes, edges and adjacency lists", "Breadth-first search for shortest paths",
                    "Depth-first search for components", "Searching a grid like a robot"],
            tasks=[
                T("Distance in a network", 30, "Find the fewest edges from node 1 to node 6.",
                  "graph = {1: [2, 3], 2: [1, 4], 3: [1, 5], 4: [2, 6], 5: [3, 6], 6: [4, 5]}\n"
                  "# Print the distance from 1 to 6\n",
                  "from collections import deque\n"
                  "graph = {1: [2, 3], 2: [1, 4], 3: [1, 5], 4: [2, 6], 5: [3, 6], 6: [4, 5]}\n"
                  "dist = {1: 0}\nqueue = deque([1])\nwhile queue:\n    node = queue.popleft()\n"
                  "    for nxt in graph[node]:\n        if nxt not in dist:\n            dist[nxt] = dist[node] + 1\n"
                  "            queue.append(nxt)\nprint(dist[6])\n",
                  "3"),
                T("Count the islands", 30,
                  "A group of 1s joined up, down, left or right is one island. Count the islands.",
                  'grid = [\n    "11000",\n    "11000",\n    "00100",\n    "00011",\n]\n# Print the number of islands\n',
                  'grid = [\n    "11000",\n    "11000",\n    "00100",\n    "00011",\n]\n'
                  "rows, cols = len(grid), len(grid[0])\nseen = set()\n\ndef dfs(r, c):\n"
                  "    if not (0 <= r < rows and 0 <= c < cols):\n        return\n"
                  '    if grid[r][c] != "1" or (r, c) in seen:\n        return\n    seen.add((r, c))\n'
                  "    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):\n        dfs(r + dr, c + dc)\n\n"
                  "count = 0\nfor r in range(rows):\n    for c in range(cols):\n"
                  '        if grid[r][c] == "1" and (r, c) not in seen:\n            dfs(r, c)\n            count += 1\n'
                  "print(count)\n",
                  "3"),
                T("Robot route", 40, "Find the fewest moves from S to E. Print -1 if there is no route.",
                  'maze = [\n    "S..#",\n    ".#..",\n    "...E",\n]\n# Print the fewest moves\n',
                  'from collections import deque\nmaze = [\n    "S..#",\n    ".#..",\n    "...E",\n]\n'
                  "rows, cols = len(maze), len(maze[0])\ndist = {(0, 0): 0}\nqueue = deque([(0, 0)])\nanswer = -1\n"
                  "while queue:\n    r, c = queue.popleft()\n    if maze[r][c] == \"E\":\n"
                  "        answer = dist[(r, c)]\n        break\n    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):\n"
                  "        nr, nc = r + dr, c + dc\n        if 0 <= nr < rows and 0 <= nc < cols:\n"
                  '            if maze[nr][nc] != "#" and (nr, nc) not in dist:\n'
                  "                dist[(nr, nc)] = dist[(r, c)] + 1\n                queue.append((nr, nc))\n"
                  "print(answer)\n",
                  "5"),
            ],
        ),
        dict(
            title="Mock contests",
            tagline="Stress-test your solutions, manage your time, and run two timed rounds.",
            topics=["A checklist for every problem", "Stress testing against brute force",
                    "Managing three problems in ninety minutes", "Two mock rounds"],
            live_note="This week's class is 90 minutes: two timed mock rounds of three problems each.",
            live_minutes=90,
            boss=True,
            tasks=[
                T("Round A1: Cricket streak", 50,
                  "A batter has scored these runs in consecutive matches. Find the longest streak of consecutive "
                  "matches with at least 30 runs.",
                  "runs = [45, 12, 33, 50, 31, 8, 60, 35, 40]\nminimum = 30\n# Print the longest streak\n",
                  "runs = [45, 12, 33, 50, 31, 8, 60, 35, 40]\nminimum = 30\nbest = current = 0\nfor r in runs:\n"
                  "    current = current + 1 if r >= minimum else 0\n    best = max(best, current)\nprint(best)\n",
                  "3"),
                T("Round A2: Pairs on a budget", 50,
                  "Count the pairs of items (any two different positions) whose prices add up to at most the "
                  "budget. Hint: sort, then two pointers.",
                  "prices = [4, 1, 3, 6, 2, 5]\nbudget = 7\n# Print the number of pairs\n",
                  "prices = sorted([4, 1, 3, 6, 2, 5])\nbudget = 7\nleft, right, count = 0, len(prices) - 1, 0\n"
                  "while left < right:\n    if prices[left] + prices[right] <= budget:\n"
                  "        count += right - left\n        left += 1\n    else:\n        right -= 1\nprint(count)\n",
                  "9"),
                T("Round A3: Doubling robot", 50,
                  "A robot shows the number 3. In one move it can add 1 or double the number. Find the fewest "
                  "moves to show 20. Hint: BFS over the numbers.",
                  "start, target = 3, 20\n# Print the fewest moves\n",
                  "from collections import deque\nstart, target = 3, 20\ndist = {start: 0}\nqueue = deque([start])\n"
                  "while queue:\n    x = queue.popleft()\n    if x == target:\n        break\n"
                  "    for nxt in (x + 1, x * 2):\n        if nxt <= target and nxt not in dist:\n"
                  "            dist[nxt] = dist[x] + 1\n            queue.append(nxt)\nprint(dist[target])\n",
                  "4"),
                T("Round B1: Balanced brackets", 50,
                  "For each text, print Yes if every bracket ( [ { is closed by the right kind in the right "
                  "order, otherwise No. Hint: a stack.",
                  'texts = ["{[()]}", "([)]", "((", "a(b)c"]\n# Print Yes or No for each text\n',
                  'texts = ["{[()]}", "([)]", "((", "a(b)c"]\npairs = {")": "(", "]": "[", "}": "{"}\n'
                  "for text in texts:\n    stack = []\n    ok = True\n    for ch in text:\n"
                  '        if ch in "([{":\n            stack.append(ch)\n        elif ch in pairs:\n'
                  "            if not stack or stack.pop() != pairs[ch]:\n                ok = False\n"
                  '                break\n    print("Yes" if ok and not stack else "No")\n',
                  "Yes\nNo\nNo\nYes"),
                T("Round B2: Blocked stairs", 50,
                  "You climb 1 or 2 steps at a time from step 0 to step 8. Steps 3 and 6 are broken and you "
                  "cannot stand on them. Count the ways.",
                  "n = 8\nblocked = {3, 6}\n# Print the number of ways\n",
                  "n = 8\nblocked = {3, 6}\nways = [0] * (n + 1)\nways[0] = 1\nfor i in range(1, n + 1):\n"
                  "    if i in blocked:\n        continue\n"
                  "    ways[i] = ways[i - 1] + (ways[i - 2] if i >= 2 else 0)\nprint(ways[n])\n",
                  "2"),
                T("Round B3: Grid paths", 50,
                  "A robot starts at the top left and moves only right or down to the bottom right. # cells are "
                  "blocked. Count the different paths.",
                  'grid = [\n    "...",\n    ".#.",\n    "...",\n]\n# Print the number of paths\n',
                  'grid = [\n    "...",\n    ".#.",\n    "...",\n]\nrows, cols = len(grid), len(grid[0])\n'
                  "ways = [[0] * cols for _ in range(rows)]\nways[0][0] = 1\nfor r in range(rows):\n"
                  "    for c in range(cols):\n        if grid[r][c] == \"#\":\n            ways[r][c] = 0\n"
                  "        elif (r, c) != (0, 0):\n            up = ways[r - 1][c] if r > 0 else 0\n"
                  "            left = ways[r][c - 1] if c > 0 else 0\n            ways[r][c] = up + left\n"
                  "print(ways[-1][-1])\n",
                  "2"),
            ],
        ),
    ],
)

COURSES = [BEGINNER, INTERMEDIATE, EXPERT]
