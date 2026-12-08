# The lab missions of the Industrial Robot Programming course: one per week, in the virtual arm lab's Industrial
# mode (Robot Lab -> Arm -> Industrial). Each has its room, its goal, the steps the guide book walks through, and a
# model answer printed in the teacher section.
#
# The Industrial mode language is RAPID style (see docs/PRO_TRACK_PLAN.md, section 1). Points are in mm; the
# orientation [0, 1, 0, 0] is a quaternion meaning "tool pointing straight down". These answers must be run in the
# lab once Industrial mode is built, and adjusted if the lab's fixtures end up somewhere else.

MISSIONS = [
    dict(
        id="jog_teach",
        title="Jog and teach",
        room="Three coloured pads on the bench: red, green and blue. Mode starts in T1 (manual, max 250 mm/s).",
        goal="Teach three points, one 20 mm above each pad, then run a program that visits them in order and comes "
             "back to the red pad, at v200.",
        walk=[
            "Open Robot Lab, then Arm, then switch the language at the top of the Code tab to Industrial.",
            "Check the mode badge says T1. Hold the on-screen enabling button (or the Shift key) while you jog: let go "
            "and the arm stops, like a real pendant.",
            "Open Jog. Choose World mode. Use X+, X-, Y+ and Y- to get above the red pad, then Z- until the readout "
            "shows about 20 mm above it.",
            "Press Teach. The lab writes `CONST robtarget p10 := ...;` into your program and adds p10 to the Points "
            "list.",
            "Do the same over the green pad (p20) and the blue pad (p30).",
            "Write `PROC main()` with four MoveJ lines (p10, p20, p30, p10) and `ENDPROC`. Switch to Auto and press "
            "Run.",
            "The mission is done when the tool passes within 5 mm of each taught point in order.",
        ],
        answer="""MODULE Mission1
  CONST robtarget p10 := [[400, -150, 120], [0, 1, 0, 0]];
  CONST robtarget p20 := [[450, 0, 120], [0, 1, 0, 0]];
  CONST robtarget p30 := [[400, 150, 120], [0, 1, 0, 0]];

  PROC main()
    MoveJ p10, v200, fine, tool0;
    MoveJ p20, v200, fine, tool0;
    MoveJ p30, v200, fine, tool0;
    MoveJ p10, v200, fine, tool0;
  ENDPROC
ENDMODULE""",
    ),
    dict(
        id="joints",
        title="Joint positions",
        room="An empty bench. The Data tab shows the arm's joint limits and DH table.",
        goal="Move the arm with joint values only: to home, to ready, and to jA = [30, 20, 10, 0, 60, 30]. At each "
             "pose, print the tool position with TPWrite.",
        walk=[
            "Read the joint limits in the Data tab. Is every value in jA inside its limit?",
            "Write three `CONST jointtarget` lines: jHome, jReady and jA. A jointtarget is six angles in degrees.",
            "Use `MoveAbsJ` (absolute joint move) to go to each one. It never solves IK: it just turns the joints.",
            "After each move, `TPWrite \"Tool:\" \\Pos:=CRobT();` prints where the tool is.",
            "Compare the printed positions with your own forward kinematics from this week's tasks.",
            "Change J1 in jA from 30 to -30. Predict the new y before you run it: it should flip sign.",
        ],
        answer="""MODULE Mission2
  CONST jointtarget jHome  := [[0, 0, 0, 0, 30, 0], [9E9, 9E9, 9E9, 9E9, 9E9, 9E9]];
  CONST jointtarget jReady := [[0, 10, -20, 0, 100, 0], [9E9, 9E9, 9E9, 9E9, 9E9, 9E9]];
  CONST jointtarget jA     := [[30, 20, 10, 0, 60, 30], [9E9, 9E9, 9E9, 9E9, 9E9, 9E9]];

  PROC main()
    MoveAbsJ jHome, v500, fine, tool0;
    TPWrite "Home:" \\Pos:=CRobT();
    MoveAbsJ jReady, v500, fine, tool0;
    TPWrite "Ready:" \\Pos:=CRobT();
    MoveAbsJ jA, v500, fine, tool0;
    TPWrite "jA:" \\Pos:=CRobT();
  ENDPROC
ENDMODULE""",
    ),
    dict(
        id="reach",
        title="Edge of reach",
        room="Four markers on the bench: one near the base, two in the middle, one far out at the edge of the bench.",
        goal="Run the given program. One target is out of reach and stops the robot. Find it from the error, move "
             "it 60 mm closer to the base, and run the whole program without an error.",
        walk=[
            "Press Load example: it fills in p1 to p4 and a main routine that visits all four with MoveL.",
            "Run it. The robot stops with an error like `Position out of reach (p4)`. Which line is highlighted?",
            "Turn on Show reach in the view: the arm's reach is drawn as a shaded shell. Is p4 outside it?",
            "Work out p4's distance from the base with `math.hypot(x, y)`. The reach at that height is in the Data tab.",
            "Change p4 so it is 60 mm closer to the base along the same line, and run again.",
            "Bonus: press Show IK solutions at p2. How many arm shapes reach the same point?",
        ],
        answer="""MODULE Mission3
  CONST robtarget p1 := [[250, 0, 100], [0, 1, 0, 0]];
  CONST robtarget p2 := [[400, 100, 100], [0, 1, 0, 0]];
  CONST robtarget p3 := [[400, -100, 100], [0, 1, 0, 0]];
  ! p4 was [[620, 0, 100]]: out of reach. Moved 60 mm closer to the base.
  CONST robtarget p4 := [[560, 0, 100], [0, 1, 0, 0]];

  PROC main()
    MoveJ p1, v300, z10, tool0;
    MoveL p2, v200, fine, tool0;
    MoveL p3, v200, fine, tool0;
    MoveL p4, v200, fine, tool0;
    MoveJ p1, v300, fine, tool0;
  ENDPROC
ENDMODULE""",
    ),
    dict(
        id="move_types",
        title="MoveJ or MoveL",
        room="A sheet of paper on the bench and a pen tool (pen, 145 mm long). Turn on Trace to see the pen's path.",
        goal="Draw a 200 mm square on the paper with MoveL, pen touching the paper on every side. Then run the same "
             "corners with MoveJ in the air and compare the traces.",
        walk=[
            "Teach one point, pCorner, at the paper's near-left corner, pen just touching (z = 0 in the readout).",
            "Use `Offs(pCorner, x, y, z)` for the other three corners: you only teach one point.",
            "Lift the pen 30 mm before the first move and after the last, so it does not drag.",
            "Run with MoveL. The trace should be a clean square.",
            "Copy the four lines and change MoveL to MoveJ, with the pen 30 mm up. The trace curves: that is why "
            "MoveJ is never used while the tool touches the work.",
            "Write down the run times for v100 and v400. Does four times the speed give a quarter of the time? Why "
            "not? (Think about the trapezoid.)",
        ],
        answer="""MODULE Mission4
  CONST robtarget pCorner := [[350, -100, 0], [0, 1, 0, 0]];

  PROC main()
    MoveJ Offs(pCorner, 0, 0, 30), v500, z10, pen;
    MoveL pCorner, v100, fine, pen;
    MoveL Offs(pCorner, 200, 0, 0), v100, fine, pen;
    MoveL Offs(pCorner, 200, 200, 0), v100, fine, pen;
    MoveL Offs(pCorner, 0, 200, 0), v100, fine, pen;
    MoveL pCorner, v100, fine, pen;
    MoveL Offs(pCorner, 0, 0, 30), v200, fine, pen;
  ENDPROC
ENDMODULE""",
    ),
    dict(
        id="frames",
        title="The fixture moved",
        room="A fixture plate with two parts, and a work object called table on it. The Move fixture button shifts "
             "and turns the plate.",
        goal="Write a program with points taught in the table work object. Press Move fixture. Fix the program by "
             "changing only the work object, not a single point.",
        walk=[
            "Select the work object table in Jog, then teach pPick and pPlace. They are stored in table's frame.",
            "Write the pick and place with `\\WObj:=table` on every move. Run it: it works.",
            "Press Move fixture. The plate moves 20 mm in x, -15 mm in y and turns 10 degrees. Run again: the "
            "gripper misses.",
            "Open Frames, then table. Use the 3-point method: jog to the plate's origin mark, its x mark and its "
            "y mark, and press Define. The lab updates table's user frame.",
            "Run again without touching pPick or pPlace. It works.",
            "Also try: change the tool from gripper to tool0 and run. Where does the flange go now, and why?",
        ],
        answer="""MODULE Mission5
  PERS tooldata gripper := [TRUE, [[0, 0, 110], [1, 0, 0, 0]], [0.2, [0, 0, 50], [1, 0, 0, 0], 0, 0, 0]];
  ! Only this line changed after the fixture moved (was [[350, -100, 0], [1, 0, 0, 0]]).
  PERS wobjdata table := [FALSE, TRUE, "", [[370, -115, 0], [0.99619, 0, 0, 0.08716]], [[0, 0, 0], [1, 0, 0, 0]]];
  CONST robtarget pPick  := [[50, 40, 0], [0, 1, 0, 0]];
  CONST robtarget pPlace := [[200, 120, 0], [0, 1, 0, 0]];

  PROC main()
    MoveJ Offs(pPick, 0, 0, 80), v500, z20, gripper \\WObj:=table;
    MoveL pPick, v100, fine, gripper \\WObj:=table;
    SetDO doGrip, 1;
    WaitTime 0.3;
    MoveL Offs(pPick, 0, 0, 80), v200, z10, gripper \\WObj:=table;
    MoveJ Offs(pPlace, 0, 0, 80), v500, z20, gripper \\WObj:=table;
    MoveL pPlace, v100, fine, gripper \\WObj:=table;
    SetDO doGrip, 0;
    WaitTime 0.3;
    MoveL Offs(pPlace, 0, 0, 80), v200, fine, gripper \\WObj:=table;
  ENDPROC
ENDMODULE""",
    ),
    dict(
        id="pick_io",
        title="Pick with I/O",
        room="A conveyor brings parts one at a time to a stop. A sensor, diPart, turns on when a part is there. A "
             "box on the right takes the parts.",
        goal="Pick 3 parts as they arrive and drop them in the box. Use WaitDI for the sensor and SetDO for the "
             "gripper. Finish in under 20 seconds.",
        walk=[
            "Open the I/O panel. Watch diPart turn on when a part arrives. Click doGrip to close and open the "
            "gripper by hand.",
            "Write `PROC pick_one()`: wait for the part, go down, close the gripper, wait 0.3 s, go up.",
            "Write `PROC drop_one()`: move over the box, open the gripper, wait 0.3 s.",
            "In `main`, use `FOR i FROM 1 TO 3 DO ... ENDFOR` to call both three times.",
            "Run with fine everywhere and note the time. Then use z20 on moves in the air (never on the pick or "
            "drop point) and run again.",
            "The mission is done when three parts are in the box and the clock shows under 20 s.",
        ],
        answer="""MODULE Mission6
  CONST robtarget pConv := [[300, -250, 20], [0, 1, 0, 0]];
  CONST robtarget pBox  := [[300, 250, 60], [0, 1, 0, 0]];

  PROC main()
    FOR i FROM 1 TO 3 DO
      pick_one;
      drop_one;
    ENDFOR
    MoveJ Offs(pConv, 0, 0, 100), v500, fine, gripper;
  ENDPROC

  PROC pick_one()
    MoveJ Offs(pConv, 0, 0, 80), v1000, z20, gripper;
    WaitDI diPart, 1;
    MoveL pConv, v300, fine, gripper;
    SetDO doGrip, 1;
    WaitTime 0.3;
    MoveL Offs(pConv, 0, 0, 80), v500, z20, gripper;
  ENDPROC

  PROC drop_one()
    MoveJ Offs(pBox, 0, 0, 80), v1000, z20, gripper;
    MoveL pBox, v300, fine, gripper;
    SetDO doGrip, 0;
    WaitTime 0.3;
    MoveL Offs(pBox, 0, 0, 80), v500, z20, gripper;
  ENDPROC
ENDMODULE""",
    ),
    dict(
        id="safety",
        title="Stay in the safe zone",
        room="The Safety tab shows a green allowed box, a yellow reduced-speed zone by the operator's table, and a "
             "person who walks in and out.",
        goal="Run the given program. Fix it so it never leaves the allowed box, and so it slows to v250 inside the "
             "yellow zone. It must run three cycles with no protective stop.",
        walk=[
            "Press Load example and run it. It stops with a protective stop. Read the message: which limit, which "
            "line?",
            "Open Safety and turn on Show zones. Find the target that is outside the green box and bring it inside.",
            "The person walks to the operator's table during the second cycle. Watch the speed readout drop to "
            "250 mm/s and then to 0 when they come close.",
            "Moves that end inside the yellow zone must ask for v250 or less, so the program and the safety system "
            "agree. Change them.",
            "Press E-stop during a move, then reset it. What does the robot need before it can run again?",
            "The mission is done after three cycles with no protective stop.",
        ],
        answer="""MODULE Mission7
  CONST robtarget pA := [[300, -200, 150], [0, 1, 0, 0]];
  ! pB was [[650, 0, 150]]: outside the allowed box (x max 600).
  CONST robtarget pB := [[560, 0, 150], [0, 1, 0, 0]];
  ! pC is inside the yellow reduced-speed zone, so its moves use v250.
  CONST robtarget pC := [[300, 220, 150], [0, 1, 0, 0]];

  PROC main()
    FOR i FROM 1 TO 3 DO
      MoveJ pA, v800, z20, gripper;
      MoveJ pB, v800, z20, gripper;
      MoveL pC, v250, fine, gripper;
      WaitTime 0.5;
      MoveL Offs(pC, 0, 0, 100), v250, z20, gripper;
    ENDFOR
  ENDPROC
ENDMODULE""",
    ),
    dict(
        id="cell",
        title="The full cell",
        room="The conveyor from Mission 6, a stacking plate in the table work object, and the ROS view panel.",
        goal="Pick 3 parts from the conveyor and stack them on pStack (each part is 25 mm high), with I/O, zones and "
             "safety on, in under 25 seconds. Then open the ROS view and name the nodes and the topic that carries "
             "the joint angles.",
        walk=[
            "Plan on paper first: list the moves of one cycle, mark which are MoveJ and which are MoveL, and which "
            "are fine and which zones.",
            "Write `pick_one` and `place_one(n)`. `place_one` uses `Offs(pStack, 0, 0, n * 25)` so each part goes "
            "on top of the last.",
            "Turn on Trace and Cycle timer. Run once slowly (override 30%) and watch every move. Then 100%.",
            "Make it faster: zones in the air, higher speed far from the parts, fewer wasted moves.",
            "Open ROS view. Find the nodes (camera, planner, arm_controller, gripper) and the topics between them. "
            "Which topic carries the joint angles? (Answer: /joint_states.)",
            "Click table in the TF tree: its transform is the work object you defined in Mission 5.",
        ],
        answer="""MODULE Mission8
  CONST robtarget pConv  := [[300, -250, 20], [0, 1, 0, 0]];
  CONST robtarget pStack := [[150, 100, 0], [0, 1, 0, 0]];
  CONST num partHeight := 25;

  PROC main()
    FOR n FROM 0 TO 2 DO
      pick_one;
      place_one n;
    ENDFOR
    MoveJ Offs(pConv, 0, 0, 120), v1000, fine, gripper;
    TPWrite "Stack done";
  ENDPROC

  PROC pick_one()
    MoveJ Offs(pConv, 0, 0, 80), v1000, z20, gripper;
    WaitDI diPart, 1;
    MoveL pConv, v300, fine, gripper;
    SetDO doGrip, 1;
    WaitTime 0.3;
    MoveL Offs(pConv, 0, 0, 80), v500, z20, gripper;
  ENDPROC

  PROC place_one(num n)
    MoveJ Offs(pStack, 0, 0, n * partHeight + 80), v1000, z20, gripper \\WObj:=table;
    MoveL Offs(pStack, 0, 0, n * partHeight), v200, fine, gripper \\WObj:=table;
    SetDO doGrip, 0;
    WaitTime 0.3;
    MoveL Offs(pStack, 0, 0, n * partHeight + 80), v500, z20, gripper \\WObj:=table;
  ENDPROC
ENDMODULE""",
    ),
]
