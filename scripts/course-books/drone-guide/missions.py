# Model answers for the eight drone lab missions, as printed in the guide book's teacher section.
# Each one was run in the drone lab (src/drone) and completed its mission.
SOLUTIONS = {
    "takeoff": """takeoff()
hover(2)
land()
""",
    "square": """takeoff()
forward(100)
turn_right(90)
forward(100)
turn_right(90)
forward(100)
turn_right(90)
forward(100)
land()
""",
    "hexagon": """takeoff()
for side in range(6):
    forward(100)
    turn_left(60)
land()
""",
    "hoops": """half = 50
takeoff()
down(20)          # hoop 1 is 80 cm high
forward(half)
forward(half)     # through hoop 1
forward(half)     # halfway to hoop 2
up(60)            # hoop 2 is 140 cm high
forward(half)     # through hoop 2
forward(half)
down(40)          # hoop 3 is 100 cm high
forward(half)     # through hoop 3
forward(2 * half) # over the green pad
land()
""",
    "wall": """takeoff()
while distance_ahead() > 50:
    forward(20)
print("Stopped at", distance_ahead())
land()
""",
    "parcel": """takeoff()
fly_to(300, 150, 100)
down(40)          # 60 cm high: low enough
drop()
fly_to(0, 0, 100)
land()
""",
    "colors": """takeoff()
down(50)
while color_below() != "red":
    forward(100)
land()
""",
    "course": """def hop_over(height, length):
    up(height)
    forward(length)
    down(height)

takeoff()
forward(200)        # hoop 1
hop_over(100, 140)  # the wall
down(20)            # hoop 2 is 80 cm
forward(150)        # hoop 2, green pad
land()
""",
}
