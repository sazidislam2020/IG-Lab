# Course 4: Drone Coding (Beginner), as course data for build.py.
#
# 8 weeks. Each week:
#   - a live online class, where the class flies that week's mission together in the drone lab
#     (Robot Lab -> Drone, /simulation/drone);
#   - classwork: three graded Python tasks on the same idea (the server grades them, so they print a flight
#     plan or work out numbers instead of flying), plus that week's lab mission to fly.
# Week 8 is the boss week: functions and the final course.
#
# The guide book (scripts/course-books/drone-guide/build_guide.py) follows the same weeks.
from books import T

MISSION = {
    1: "Mission 1, Take off and land", 2: "Mission 2, Fly a square", 3: "Mission 3, Shapes with loops",
    4: "Mission 4, Through the hoops", 5: "Mission 5, Stop before the wall", 6: "Mission 6, Deliver the parcel",
    7: "Mission 7, Find the red pad", 8: "Mission 8, the final course",
    9: "Mission 9, Pick and place", 10: "Mission 10, Sort the boxes",
}


def extra(n):
    """The extra lab challenge a week gained in 0036 (pick and drop)."""
    return f"Extra challenge: {MISSION[n]}, with pick() and drop()."


def added(task):
    """A task added after 0035 went live: 0035 skips it, 0036 adds it (build.py)."""
    return dict(task, added=36)


def lab(n):
    return (f"In class we fly {MISSION[n]} together. After class, fly it yourself: Robot Lab, then Drone, "
            f"then Missions.")


DRONE = dict(
    key="drone",
    page=dict(
        tagline="Program a drone in Python, from first takeoff to an obstacle course.",
        level="Beginner",
        audience="Class 6 to 8, ages 11 to 14. No experience needed, no drone to buy: you fly in the browser.",
        accent="#0284C7",
        guide="IgniteLab_4_Drone_Coding_Guide.pdf",
        order=4,
        outcomes=[
            "Write Python programs that fly a drone: take off, move, turn and land",
            "Plan flights with distances in cm, turns in degrees and time in seconds",
            "Repeat moves with loops to fly squares, polygons and spirals",
            "Use sensors with if and while to stop before walls and find coloured pads",
            "Use x and y coordinates to deliver a parcel and measure a route",
            "Write your own functions and fly a full obstacle course",
        ],
    ),
    title="Drone Coding (Beginner)",
    description=(
        "Program a drone in Python, from first takeoff to an obstacle course. For class 6 to 8 (ages 11 to 14), "
        "no experience needed and no drone to buy: every flight happens in the drone lab in your browser. "
        "8 weeks: one live online class, three graded tasks and one lab mission each week."
    ),
    # 0036 (pick and drop): these replace description and the outcome list, but only while they still hold
    # the 0035 text, so edits made in Admin -> Courses are kept.
    description_36=(
        "Program a drone in Python, from first takeoff to an obstacle course. For class 6 to 8 (ages 11 to 14), "
        "no experience needed and no drone to buy: every flight happens in the drone lab in your browser. "
        "8 weeks: one live online class, graded tasks and one lab mission each week, plus extra challenges "
        "where the drone picks up boxes and sorts them."
    ),
    outcomes_36_after="Use x and y coordinates to deliver a parcel and measure a route",
    outcome_36="Pick up boxes with pick() and drop(), and sort them by colour",
    live_minutes=60,
    weeks=[
        dict(
            title="Take off and land",
            tagline="Meet the drone, and give it its first three commands.",
            topics=["What a drone is and how it flies", "The drone lab tour", "Commands run in order",
                    "takeoff(), hover() and land()", "Flying safely"],
            live_note=lab(1),
            tasks=[
                T("First flight plan", 20,
                  "Print the three commands of the first flight, each on its own line, exactly like this: "
                  "takeoff(), then hover(2), then land().",
                  "# Print each command on its own line\n",
                  'print("takeoff()")\nprint("hover(2)")\nprint("land()")\n',
                  "takeoff()\nhover(2)\nland()"),
                T("Climb time", 30,
                  "takeoff() climbs 100 cm at 50 cm per second. Work out the time in a variable and print "
                  "Climb time: 2.0 seconds.",
                  "height = 100\nclimb_speed = 50\n# Work out the time, then print it\n",
                  'height = 100\nclimb_speed = 50\ntime = height / climb_speed\nprint(f"Climb time: {time} seconds")\n',
                  "Climb time: 2.0 seconds"),
                T("Flights per charge", 40,
                  "A full battery gives 8 minutes of flying. One practice flight takes 45 seconds. How many whole "
                  "flights fit in one charge? Print Flights per charge: 10. Hint: change minutes to seconds, then "
                  "use //.",
                  "battery_minutes = 8\nflight_seconds = 45\n# Print the number of whole flights\n",
                  "battery_minutes = 8\nflight_seconds = 45\nflights = battery_minutes * 60 // flight_seconds\n"
                  'print(f"Flights per charge: {flights}")\n',
                  "Flights per charge: 10"),
            ],
        ),
        dict(
            title="Squares and turns",
            tagline="Move in four directions, and turn the drone's nose.",
            topics=["forward(), back(), left() and right()", "The drone's own front", "Turning in degrees",
                    "Flying a square", "Keeping track of the heading"],
            live_note=lab(2),
            tasks=[
                T("A full turn", 20,
                  "A square needs 4 turns of 90 degrees. Work out the total and print Total turn: 360 degrees.",
                  "turns = 4\nangle = 90\n# Print the total turn\n",
                  'turns = 4\nangle = 90\nprint(f"Total turn: {turns * angle} degrees")\n',
                  "Total turn: 360 degrees"),
                T("Path lengths", 30,
                  "Print the length of a square path with sides of 100 cm, then a rectangle path of 200 cm by "
                  "100 cm, on two lines: Square path: 400 cm and Rectangle path: 600 cm.",
                  "side = 100\nlength = 200\nwidth = 100\n# Print both path lengths\n",
                  'side = 100\nlength = 200\nwidth = 100\nprint(f"Square path: {4 * side} cm")\n'
                  'print(f"Rectangle path: {2 * (length + width)} cm")\n',
                  "Square path: 400 cm\nRectangle path: 600 cm"),
                T("Which way now?", 50,
                  "The heading starts at 0. turn_left adds degrees, turn_right takes them away, and the heading "
                  "always stays between 0 and 359 (use % 360). Apply the four turns in the comments, in order, "
                  "then print Heading: 315.",
                  "heading = 0\n# turn_left(90)\n# turn_left(90)\n# turn_right(45)\n# turn_left(180)\n"
                  "# Update heading for each turn, then print it\n",
                  "heading = 0\nheading = (heading + 90) % 360\nheading = (heading + 90) % 360\n"
                  "heading = (heading - 45) % 360\nheading = (heading + 180) % 360\n"
                  'print(f"Heading: {heading}")\n',
                  "Heading: 315"),
            ],
        ),
        dict(
            title="Loops and shapes",
            tagline="Let a loop repeat the moves for you.",
            topics=["Repeating with for and range()", "Indenting the loop's body", "The turn for any polygon",
                    "Hexagons and spirals", "Changing a number each time round"],
            live_note=lab(3),
            tasks=[
                T("Square with a loop", 30,
                  "Use a for loop to print the flight plan of a square: forward(100) then turn_right(90), four "
                  "times (8 lines).",
                  "# Use a for loop\n",
                  'for side in range(4):\n    print("forward(100)")\n    print("turn_right(90)")\n',
                  "forward(100)\nturn_right(90)\nforward(100)\nturn_right(90)\n"
                  "forward(100)\nturn_right(90)\nforward(100)\nturn_right(90)"),
                T("Polygon turns", 30,
                  "To fly a shape with n equal sides, turn 360 / n degrees at each corner. For each number in "
                  "the list, print a line like 6 sides: turn 60 degrees. Use //.",
                  "shapes = [3, 4, 5, 6, 8]\n# Print the turn for each shape\n",
                  'shapes = [3, 4, 5, 6, 8]\nfor n in shapes:\n    print(f"{n} sides: turn {360 // n} degrees")\n',
                  "3 sides: turn 120 degrees\n4 sides: turn 90 degrees\n5 sides: turn 72 degrees\n"
                  "6 sides: turn 60 degrees\n8 sides: turn 45 degrees"),
                T("Square spiral", 50,
                  "A spiral gets longer each side: 20, 40, 60, 80 and 100 cm, with turn_right(90) after each. "
                  "Print the plan with a loop (use range(20, 101, 20)), then the total distance: Total: 300 cm.",
                  "total = 0\n# Print the spiral plan, then the total\n",
                  'total = 0\nfor d in range(20, 101, 20):\n    print(f"forward({d})")\n    print("turn_right(90)")\n'
                  '    total = total + d\nprint(f"Total: {total} cm")\n',
                  "forward(20)\nturn_right(90)\nforward(40)\nturn_right(90)\nforward(60)\nturn_right(90)\n"
                  "forward(80)\nturn_right(90)\nforward(100)\nturn_right(90)\nTotal: 300 cm"),
            ],
        ),
        dict(
            title="Variables and height",
            tagline="Climb and sink through the hoops, with numbers you can change.",
            topics=["up() and down()", "Variables that change during a flight", "Working out a change: new minus old",
                    "Speed, distance and time", "Change height between hoops"],
            live_note=lab(4),
            tasks=[
                T("Hoop by hoop", 30,
                  "The drone is at 100 cm. The hoop centres are 80, 140 and 100 cm high. For each hoop, print the "
                  "command that gets the drone to its height: down(20), up(60), down(40). Keep height up to date.",
                  "height = 100\nhoops = [80, 140, 100]\n# Print up(...) or down(...) for each hoop\n",
                  "height = 100\nhoops = [80, 140, 100]\nfor h in hoops:\n    change = h - height\n"
                  '    if change > 0:\n        print(f"up({change})")\n    else:\n        print(f"down({-change})")\n'
                  "    height = h\n",
                  "down(20)\nup(60)\ndown(40)"),
                T("Flight time", 30,
                  "After set_speed(40) the drone flies 40 cm each second. Print the time to fly 300 cm: "
                  "Time: 7.5 seconds.",
                  "speed = 40\ndistance = 300\n# Print the time\n",
                  'speed = 40\ndistance = 300\nprint(f"Time: {distance / speed} seconds")\n',
                  "Time: 7.5 seconds"),
                T("Under the ceiling", 40,
                  "The drone starts at 100 cm and climbs by each amount in the list, but it must never go above "
                  "280 cm. After each climb print Height: and the height. Use min().",
                  "height = 100\nclimbs = [50, 80, -30, 120]\n# Print the height after each climb\n",
                  'height = 100\nclimbs = [50, 80, -30, 120]\nfor c in climbs:\n    height = min(height + c, 280)\n'
                  '    print(f"Height: {height}")\n',
                  "Height: 150\nHeight: 230\nHeight: 200\nHeight: 280"),
            ],
        ),
        dict(
            title="Sensors and decisions",
            tagline="Let the drone look ahead and decide.",
            topics=["Sensors: distance_ahead(), height(), battery()", "Choosing with if, elif and else",
                    "Repeating while something is true", "Stopping before a wall", "Landing when the battery is low"],
            live_note=lab(5),
            tasks=[
                T("Go, slow or stop", 30,
                  "For each distance reading, print Go if it is 100 cm or more, Slow down if it is 50 to 99 cm, "
                  "and Stop if it is under 50 cm.",
                  "readings = [250, 80, 35]\n# Print Go, Slow down or Stop for each reading\n",
                  'readings = [250, 80, 35]\nfor d in readings:\n    if d >= 100:\n        print("Go")\n'
                  '    elif d >= 50:\n        print("Slow down")\n    else:\n        print("Stop")\n',
                  "Go\nSlow down\nStop"),
                T("Creep to the wall", 40,
                  "The wall is 230 cm ahead. While the distance is more than 50 cm, the drone moves 20 cm closer. "
                  "Count the moves, then print Moves: 9, distance left: 50 cm.",
                  "distance = 230\nmoves = 0\n# Use a while loop\n",
                  "distance = 230\nmoves = 0\nwhile distance > 50:\n    distance = distance - 20\n    moves = moves + 1\n"
                  'print(f"Moves: {moves}, distance left: {distance} cm")\n',
                  "Moves: 9, distance left: 50 cm"),
                T("Low battery", 40,
                  "The battery starts at 100%. Each move uses 7%. The drone keeps moving while the battery is "
                  "above 20%. Print Moves before landing: 12, battery: 16%.",
                  "battery = 100\nmoves = 0\n# Use a while loop\n",
                  "battery = 100\nmoves = 0\nwhile battery > 20:\n    battery = battery - 7\n    moves = moves + 1\n"
                  'print(f"Moves before landing: {moves}, battery: {battery}%")\n',
                  "Moves before landing: 12, battery: 16%"),
            ],
        ),
        dict(
            title="Coordinates and delivery",
            tagline="Use x and y to find any spot in the room, and deliver a parcel.",
            topics=["x forward, y left, z up", "fly_to(x, y, z)", "Straight-line distance", "Measuring a route",
                    "Dropping a parcel safely"],
            live_note=lab(6),
            extra_note=extra(9),
            tasks=[
                T("Straight to the pad", 30,
                  "The blue pad is at x = 300, y = 150. Print the command fly_to(300, 150, 100), then the "
                  "straight-line distance from home rounded to 1 decimal: Straight line: 335.4 cm. "
                  "Use math.hypot(x, y).",
                  "import math\nx = 300\ny = 150\n# Print the command, then the distance\n",
                  'import math\nx = 300\ny = 150\nprint(f"fly_to({x}, {y}, 100)")\n'
                  'print(f"Straight line: {round(math.hypot(x, y), 1)} cm")\n',
                  "fly_to(300, 150, 100)\nStraight line: 335.4 cm"),
                T("Route length", 40,
                  "The drone visits these points in order. Add up the length of every leg (use math.hypot on the "
                  "difference in x and in y) and print Route: 900 cm.",
                  "import math\nroute = [(0, 0), (300, 0), (300, 150), (0, 150), (0, 0)]\n# Print the route length\n",
                  "import math\nroute = [(0, 0), (300, 0), (300, 150), (0, 150), (0, 0)]\ntotal = 0\n"
                  "for i in range(len(route) - 1):\n    x1, y1 = route[i]\n    x2, y2 = route[i + 1]\n"
                  "    total = total + math.hypot(x2 - x1, y2 - y1)\n"
                  'print(f"Route: {round(total)} cm")\n',
                  "Route: 900 cm"),
                T("Safe drop", 40,
                  "A parcel dropped from higher than 70 cm breaks. For each drop height, print a line like "
                  "120 cm: breaks or 70 cm: safe.",
                  "heights = [120, 70, 40]\n# Print breaks or safe for each height\n",
                  'heights = [120, 70, 40]\nfor h in heights:\n    if h > 70:\n        print(f"{h} cm: breaks")\n'
                  '    else:\n        print(f"{h} cm: safe")\n',
                  "120 cm: breaks\n70 cm: safe\n40 cm: safe"),
                added(T("Pick-up plan", 30,
                  "The drone moves every box to the green pad at x = 300, y = 100. It can only pick a box up from "
                  "low down, so it flies at 40 cm. For each box print fly_to(x, y, 40), pick(), "
                  "fly_to(300, 100, 40) and drop(). Then print land() and Boxes moved: 2.",
                  "boxes = [(100, 0), (200, -50)]\n# Print the plan for every box, then land() and the count\n",
                  'boxes = [(100, 0), (200, -50)]\nfor x, y in boxes:\n    print(f"fly_to({x}, {y}, 40)")\n'
                  '    print("pick()")\n    print("fly_to(300, 100, 40)")\n    print("drop()")\n'
                  'print("land()")\nprint(f"Boxes moved: {len(boxes)}")\n',
                  "fly_to(100, 0, 40)\npick()\nfly_to(300, 100, 40)\ndrop()\n"
                  "fly_to(200, -50, 40)\npick()\nfly_to(300, 100, 40)\ndrop()\nland()\nBoxes moved: 2")),
            ],
        ),
        dict(
            title="Searching with lists",
            tagline="Search for the right pad, and keep a log of the flight.",
            topics=["Lists of readings", "Finding an item with a loop", "Stopping a loop early with break",
                    "color_below()", "Averages and the lowest value"],
            live_note=lab(7),
            tasks=[
                T("Where is red?", 30,
                  "The pads are 100, 200 and 300 cm ahead, in the order of the list. Find the red one and print "
                  "Red pad at 300 cm.",
                  'pads = ["green", "blue", "red"]\n# Print where the red pad is\n',
                  'pads = ["green", "blue", "red"]\nfor i in range(len(pads)):\n    if pads[i] == "red":\n'
                  '        print(f"Red pad at {(i + 1) * 100} cm")\n',
                  "Red pad at 300 cm"),
                T("Search plan", 40,
                  "Print the search plan: forward(100) to reach each pad, checking each one, and land() as soon "
                  "as the pad is red. With this list the plan is forward(100), forward(100), land().",
                  'pads = ["blue", "red", "green"]\n# Print the plan; use break\n',
                  'pads = ["blue", "red", "green"]\nfor colour in pads:\n    print("forward(100)")\n'
                  '    if colour == "red":\n        print("land()")\n        break\n',
                  "forward(100)\nforward(100)\nland()"),
                T("Battery log", 40,
                  "These are battery readings, one per minute. Print the average use per minute, then the lowest "
                  "reading: Uses 6.0% per minute and Lowest: 70%.",
                  "log = [100, 96, 91, 85, 78, 70]\n# Print the average use, then the lowest reading\n",
                  "log = [100, 96, 91, 85, 78, 70]\nuse = (log[0] - log[-1]) / (len(log) - 1)\n"
                  'print(f"Uses {use}% per minute")\nprint(f"Lowest: {min(log)}%")\n',
                  "Uses 6.0% per minute\nLowest: 70%"),
            ],
        ),
        dict(
            title="Functions and the final course",
            tagline="Make your own commands, and fly the whole obstacle course.",
            topics=["def: your own commands", "Inputs (parameters) and return values",
                    "Breaking a big flight into small parts", "Planning on paper first", "The final course"],
            live_note=lab(8),
            extra_note=extra(10),
            boss=True,
            tasks=[
                T("Square function", 30,
                  "Write a function square(side) that prints the plan of a square: forward(side) then "
                  "turn_right(90), four times. The last line calls square(50).",
                  "def square(side):\n    # print the plan\n    pass\n\nsquare(50)\n",
                  'def square(side):\n    for i in range(4):\n        print(f"forward({side})")\n'
                  '        print("turn_right(90)")\n\nsquare(50)\n',
                  "forward(50)\nturn_right(90)\nforward(50)\nturn_right(90)\n"
                  "forward(50)\nturn_right(90)\nforward(50)\nturn_right(90)"),
                T("Hop over", 40,
                  "Write hop_over(height, length): it prints up(height), forward(length), down(height). Call it "
                  "twice: hop_over(100, 60), then hop_over(50, 40).",
                  "def hop_over(height, length):\n    # print the three commands\n    pass\n\n"
                  "hop_over(100, 60)\nhop_over(50, 40)\n",
                  'def hop_over(height, length):\n    print(f"up({height})")\n    print(f"forward({length})")\n'
                  '    print(f"down({height})")\n\nhop_over(100, 60)\nhop_over(50, 40)\n',
                  "up(100)\nforward(60)\ndown(100)\nup(50)\nforward(40)\ndown(50)"),
                T("Mission planner", 60,
                  "Write plan(points, z): for each (x, y) point it prints fly_to(x, y, z), then it prints land(), "
                  "and it returns the total route length from home (0, 0), rounded. Print the result as "
                  "Total: 900 cm.",
                  "import math\n\ndef plan(points, z):\n    # print fly_to for each point, then land()\n"
                  "    # return the total length, starting from (0, 0)\n    pass\n\n"
                  "total = plan([(300, 0), (300, 150), (0, 150), (0, 0)], 100)\nprint(f\"Total: {total} cm\")\n",
                  "import math\n\ndef plan(points, z):\n    total = 0\n    x0, y0 = 0, 0\n    for x, y in points:\n"
                  '        print(f"fly_to({x}, {y}, {z})")\n        total = total + math.hypot(x - x0, y - y0)\n'
                  '        x0, y0 = x, y\n    print("land()")\n    return round(total)\n\n'
                  "total = plan([(300, 0), (300, 150), (0, 150), (0, 0)], 100)\nprint(f\"Total: {total} cm\")\n",
                  "fly_to(300, 0, 100)\nfly_to(300, 150, 100)\nfly_to(0, 150, 100)\nfly_to(0, 0, 100)\nland()\n"
                  "Total: 900 cm"),
                added(T("Sorting plan", 40,
                  "Red boxes go to the red pad at (100, 150) and blue boxes to the blue pad at (200, 150). Write "
                  "deliver(colour, x, y): it prints fly_to(x, y, 40) and pick(), then uses if to fly to the pad of "
                  "that colour at 40 cm, and prints drop(). Call it for every box, then print land().",
                  'boxes = [("red", 100, 0), ("blue", 200, 0), ("red", 300, 0)]\n\n'
                  "def deliver(colour, x, y):\n    # pick the box up, fly to its pad, drop it\n    pass\n\n"
                  "# call deliver for every box, then print land()\n",
                  'boxes = [("red", 100, 0), ("blue", 200, 0), ("red", 300, 0)]\n\n'
                  'def deliver(colour, x, y):\n    print(f"fly_to({x}, {y}, 40)")\n    print("pick()")\n'
                  '    if colour == "red":\n        print("fly_to(100, 150, 40)")\n    else:\n'
                  '        print("fly_to(200, 150, 40)")\n    print("drop()")\n\n'
                  'for colour, x, y in boxes:\n    deliver(colour, x, y)\nprint("land()")\n',
                  "fly_to(100, 0, 40)\npick()\nfly_to(100, 150, 40)\ndrop()\n"
                  "fly_to(200, 0, 40)\npick()\nfly_to(200, 150, 40)\ndrop()\n"
                  "fly_to(300, 0, 40)\npick()\nfly_to(100, 150, 40)\ndrop()\nland()")),
            ],
        ),
    ],
)
