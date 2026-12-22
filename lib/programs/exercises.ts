// The moves used in the training programs, with how to do each one and what to swap in.
// Written for Lively (Dec 2026) in plain words. General guidance for healthy adults, not medical advice.
import type { Exercise, MoveGroup, Muscle } from "./types";

const L: Muscle = "Legs", G: Muscle = "Glutes and hamstrings", C: Muscle = "Chest", B: Muscle = "Back", S: Muscle = "Shoulders", A: Muscle = "Arms", K: Muscle = "Core", V: Muscle = "Calves";
const e = (group: MoveGroup, name: string, works: string, how: string, swap: string, main: Muscle[] = [], also: Muscle[] = []): Exercise => ({ group, name, works, how, swap, main, also });

const SQ = "Squats and lunges", HI = "Hinges and hips", PU = "Pushing", PL = "Pulling", AR = "Arms and shoulders", CO = "Core and carries", JU = "Jumps, throws and sprints", IN = "Injury-proofing", MO = "Mobility", CD = "Conditioning";

export const EXERCISES: Record<string, Exercise> = {
  // ---------- squats and lunges ----------
  "goblet-squat": e(SQ, "Goblet squat", "Front of thighs, glutes, core", "Hold one dumbbell against your chest. Sit down between your knees, keep your heels flat, then stand tall.", "Easier: squat to a bench or chair with no weight.", [L], [G]),
  "back-squat": e(SQ, "Back squat", "Front of thighs, glutes, back", "Bar on your upper back, big breath in, brace. Sit down until your hips reach about knee height, then drive the floor away. Set the rack's safety bars just below your lowest point.", "Swap: goblet squat or leg press.", [L], [G]),
  "front-squat": e(SQ, "Front squat", "Front of thighs, upper back, core", "Bar rests on the front of your shoulders with elbows high. Stay upright the whole way down and up.", "Swap: heavy goblet squat.", [L], [G, K]),
  "leg-press": e(SQ, "Leg press", "Front of thighs, glutes", "Feet shoulder-width in the middle of the plate. Lower until your knees are well bent without your lower back curling off the pad.", "Swap: goblet squat.", [L], [G]),
  "split-squat": e(SQ, "Split squat", "Thighs and glutes, one leg at a time", "Take a long step and stay there. Drop your back knee straight down, then push through the whole front foot.", "Easier: hold a wall or rack for balance.", [L], [G]),
  "bulgarian": e(SQ, "Rear-foot-raised split squat", "Thighs and glutes, one leg at a time", "Back foot on a bench, most of your weight on the front leg. Lower slowly and push up through the front heel.", "Easier: both feet on the floor (split squat).", [L], [G]),
  "reverse-lunge": e(SQ, "Reverse lunge", "Thighs and glutes", "Step back, touch your back knee down softly, then push off the front foot to stand.", "Easier: hold a counter and shorten the step.", [L], [G]),
  "walking-lunge": e(SQ, "Walking lunge", "Thighs and glutes", "Long, steady steps with your chest up. Let the back knee just kiss the floor.", "Swap: reverse lunges on the spot.", [L], [G]),
  "lateral-lunge": e(SQ, "Side lunge", "Inner thighs, glutes", "Step wide to one side and sit into that hip, other leg straight. Push back to the middle.", "Easier: shorter step, hold a wall.", [L], [G]),
  "step-up": e(SQ, "Step-up", "Thighs and glutes", "Whole foot on a knee-high box. Stand up using the top leg only, no push from the floor leg.", "Easier: use a stair.", [L], [G]),
  "leg-extension": e(SQ, "Leg extension", "Front of thighs", "Straighten your knees, pause for a second at the top, lower slowly.", "Swap: split squat.", [L]),
  "bw-squat": e(SQ, "Bodyweight squat", "Thighs and glutes", "Feet shoulder-width, sit back and down, knees in line with toes. Take three seconds on the way down to make it harder.", "Easier: sit to a chair and stand up.", [L], [G]),
  "wall-sit": e(SQ, "Wall sit", "Front of thighs", "Back flat on a wall, thighs level with the floor, breathe normally.", "Easier: slide higher up the wall.", [L]),

  // ---------- hinges and hips ----------
  "deadlift": e(HI, "Deadlift", "Whole back of the body", "Bar over the middle of your feet, chest up, back flat. Push the floor away and stand tall. The bar stays against your legs.", "Swap: Romanian deadlift with dumbbells.", [G], [B, L]),
  "trap-deadlift": e(HI, "Trap bar deadlift", "Legs, glutes, back", "Stand inside the bar, grab the handles, chest up, stand tall. It's the friendliest heavy lift to learn.", "Swap: deadlift, or two heavy dumbbells by your sides.", [G, L], [B]),
  "rdl": e(HI, "Romanian deadlift", "Hamstrings and glutes", "Soft knees, push your hips back until you feel your hamstrings stretch, then squeeze your glutes to stand. Back stays flat.", "Easier: light dumbbells, shorter range.", [G], [B]),
  "single-rdl": e(HI, "One-leg Romanian deadlift", "Hamstrings, glutes, balance", "Stand on one leg, tip forward like a seesaw with your hips square, then stand back up.", "Easier: keep the back toe on the floor.", [G]),
  "hip-thrust": e(HI, "Hip thrust", "Glutes", "Upper back on a bench, weight across your hips. Drive up until your body is flat like a table, chin tucked, squeeze for a second.", "Easier: glute bridge on the floor.", [G]),
  "glute-bridge": e(HI, "Glute bridge", "Glutes", "On your back, feet close to your hips. Squeeze your glutes and lift until knees, hips and shoulders line up.", "Harder: one leg at a time.", [G]),
  "leg-curl": e(HI, "Leg curl", "Hamstrings", "Curl the pad smoothly and take three seconds on the way back.", "Swap: sliding leg curl with socks on a smooth floor.", [G]),
  "slider-curl": e(HI, "Sliding leg curl", "Hamstrings", "Lie on your back, heels on a towel or socks on a smooth floor, hips up. Slide your feet out slowly, then pull them back.", "Easier: only the slow way out, then drop your hips and reset.", [G]),
  "back-extension": e(HI, "Back extension", "Lower back, glutes, hamstrings", "Hinge at the hips, then squeeze your glutes to come up level. Stop at a straight line.", "Swap: glute bridge.", [G]),
  "swing": e(HI, "Kettlebell swing", "Glutes, hamstrings, lungs", "Hike the bell back between your legs, then snap your hips forward so it floats to chest height. Your arms only guide it.", "Easier: kettlebell deadlift until the hip snap feels natural.", [G]),
  "kb-deadlift": e(HI, "Kettlebell deadlift", "Glutes, hamstrings", "Bell between your feet. Push your hips back, flat back, stand tall.", "Easier: raise the bell on a step.", [G]),
  "cable-kickback": e(HI, "Cable kickback", "Glutes", "Lean slightly forward, push one heel back and up without arching your lower back.", "Swap: one-leg glute bridge.", [G]),

  // ---------- pushing ----------
  "push-up": e(PU, "Push-up", "Chest, triceps, core", "Hands just wider than shoulders, body in one straight line, chest to the floor.", "Easier: hands on a bench or counter. Harder: feet on a step.", [C], [A, S, K]),
  "bench": e(PU, "Bench press", "Chest, triceps, front of shoulders", "Shoulder blades pinched together, feet planted. Lower the bar to mid-chest, press up. Use a spotter or safety arms.", "Swap: dumbbell bench press.", [C], [A, S]),
  "db-bench": e(PU, "Dumbbell bench press", "Chest, triceps", "Lower the dumbbells beside your chest with elbows about 45 degrees from your sides, then press up.", "No bench: do it lying on the floor.", [C], [A, S]),
  "incline-db": e(PU, "Incline dumbbell press", "Upper chest, shoulders", "Bench at about 30 degrees. Press up and slightly in.", "Swap: push-ups with your feet raised.", [C], [S, A]),
  "ohp": e(PU, "Overhead press", "Shoulders, triceps", "Squeeze your glutes, press the bar from your collarbones to straight overhead. No leaning back.", "Swap: seated dumbbell press.", [S], [A]),
  "db-press": e(PU, "Dumbbell shoulder press", "Shoulders, triceps", "Press from ear height to overhead with your ribs down.", "Easier: one arm at a time, seated.", [S], [A]),
  "push-press": e(PU, "Push press", "Shoulders, legs, power", "Small dip of the knees, then drive up hard and let the legs start the press.", "Swap: dumbbell push press.", [S], [A]),
  "landmine-press": e(PU, "Landmine press", "Shoulder, chest, core", "One end of the bar in a corner or landmine. Press up and forward from your shoulder with one hand.", "Swap: one-arm dumbbell press. Kind to sore shoulders.", [S], [C, K]),
  "pike-push-up": e(PU, "Pike push-up", "Shoulders", "Hips high in an upside-down V. Lower the top of your head toward the floor and press back.", "Easier: hands on a step.", [S], [A]),
  "dip": e(PU, "Dip", "Chest, triceps", "Lower until your upper arms are about level with the floor, lean forward slightly, press up.", "Easier: use the assisted machine.", [C], [A]),
  "cable-fly": e(PU, "Cable fly", "Chest", "Soft elbows, hug a barrel, squeeze in the middle.", "Swap: dumbbell fly on a bench, light.", [C]),

  // ---------- pulling ----------
  "pull-up": e(PL, "Pull-up", "Back, biceps, grip", "Start from a full hang, pull your elbows to your ribs, chin over the bar, lower with control.", "Easier: band or assisted machine.", [B], [A]),
  "neg-pull-up": e(PL, "Slow lowering pull-up", "Back, biceps", "Step up so your chin is over the bar, then take five seconds to lower to a full hang.", "Easier: keep one foot on a box to take some weight.", [B], [A]),
  "assist-pull-up": e(PL, "Assisted pull-up", "Back, biceps", "Band under your knee or foot, or the machine. Use just enough help to finish every rep cleanly.", "Swap: lat pulldown.", [B], [A]),
  "scap-pull": e(PL, "Shoulder blade pull", "Upper back, shoulders", "Hang with straight arms. Pull your shoulders down away from your ears without bending your elbows.", "Easier: toes on the floor.", [], [B]),
  "dead-hang": e(PL, "Dead hang", "Grip, shoulders", "Hang from the bar with shoulders gently switched on. Breathe.", "Easier: toes on the floor taking some weight.", [], [B]),
  "pulldown": e(PL, "Lat pulldown", "Back, biceps", "Lean back a touch, pull the bar to your upper chest, slow on the way up.", "Swap: band pulldown over a door.", [B], [A]),
  "row-cable": e(PL, "Seated cable row", "Middle of the back", "Sit tall, pull the handle to your belly, squeeze your shoulder blades together.", "Swap: one-arm dumbbell row.", [B], [A]),
  "row-bb": e(PL, "Barbell row", "Back, biceps", "Hinge forward with a flat back, pull the bar to your belly button, lower with control.", "Swap: chest-supported row.", [B], [A]),
  "row-db": e(PL, "One-arm dumbbell row", "Back, biceps", "One hand on a bench. Pull the dumbbell toward your hip, not your shoulder.", "No weights: row a loaded backpack.", [B], [A]),
  "row-chest": e(PL, "Chest-supported row", "Upper back", "Lie face down on an incline bench and row both dumbbells. No cheating with your legs.", "Swap: seated cable row.", [B], [A]),
  "row-invert": e(PL, "Inverted row", "Back, biceps", "Lie under a low bar, body straight, pull your chest to it.", "Easier: bend your knees or raise the bar. At home: a sturdy table edge or a towel in a closed door.", [B], [A, K]),
  "towel-row": e(PL, "Backpack row", "Back, biceps", "Load a backpack with books. Hinge forward, flat back, pull it to your belly.", "Easier: fewer books.", [B], [A]),
  "face-pull": e(PL, "Face pull", "Back of shoulders, upper back", "Rope at face height. Pull toward your eyes with elbows high and end with thumbs behind you.", "Swap: band pull-apart.", [S], [B]),
  "band-apart": e(PL, "Band pull-apart", "Back of shoulders", "Arms straight in front, pull the band apart until it touches your chest.", "Easier: lighter band.", [], [S, B]),

  // ---------- arms and shoulders ----------
  "curl": e(AR, "Biceps curl", "Biceps", "Elbows by your sides, no swinging, lower slowly.", "Swap: band curl.", [A]),
  "triceps": e(AR, "Triceps pushdown", "Triceps", "Elbows pinned to your sides, straighten fully, slow return.", "Swap: close-hand push-ups.", [A]),
  "oh-triceps": e(AR, "Overhead triceps extension", "Triceps", "Weight behind your head, elbows pointing up, straighten your arms.", "Swap: triceps pushdown.", [A]),
  "lateral-raise": e(AR, "Lateral raise", "Sides of shoulders", "Lift out to the side to shoulder height, lead with your elbows, go light.", "Swap: band lateral raise.", [S]),
  "rear-fly": e(AR, "Rear shoulder fly", "Back of shoulders", "Hinge forward, soft elbows, open your arms like wings.", "Swap: band pull-apart.", [S]),
  "wrist-curl": e(AR, "Wrist curl, both ways", "Forearms", "Forearm on your thigh. Curl palm-up, then palm-down, with a light weight.", "Swap: squeeze a tennis ball.", []),

  // ---------- core and carries ----------
  "plank": e(CO, "Plank", "Core", "Elbows under shoulders, squeeze your glutes, ribs down. Stop when your hips sag.", "Easier: knees down.", [K]),
  "side-plank": e(CO, "Side plank", "Sides of the core, hips", "Elbow under your shoulder, body in one straight line.", "Easier: bottom knee down.", [K]),
  "dead-bug": e(CO, "Dead bug", "Deep core", "On your back, lower back pressed into the floor. Reach opposite arm and leg away slowly.", "Easier: move only your legs.", [K]),
  "bird-dog": e(CO, "Bird dog", "Core, lower back", "On hands and knees, reach opposite arm and leg long without wobbling. Pause two seconds.", "Easier: legs only.", [K]),
  "hollow": e(CO, "Hollow hold", "Front of the core", "Lower back glued to the floor, arms and legs long and low.", "Easier: tuck your knees.", [K]),
  "leg-raise": e(CO, "Hanging knee raise", "Lower core, grip", "From a hang, curl your knees up toward your chest without swinging.", "Swap: lying leg raise.", [K]),
  "ab-wheel": e(CO, "Ab wheel rollout", "Core", "From your knees, roll out only as far as you can keep your lower back flat.", "Easier: plank.", [K]),
  "pallof": e(CO, "Anti-twist press", "Core, resisting rotation", "Stand side-on to a cable or band. Press your hands straight out and don't let it turn you.", "Easier: step closer to the anchor.", [K]),
  "chop": e(CO, "Cable or band chop", "Core, rotation", "Turn through your hips and upper back, arms long, from high to low or low to high.", "Easier: lighter, slower.", [K]),
  "farmer": e(CO, "Farmer's carry", "Grip, core, upper back", "A heavy weight in each hand, stand tall, walk with short quick steps.", "At home: two loaded grocery bags.", [K], [B]),
  "suitcase": e(CO, "Suitcase carry", "Side of the core, grip", "A heavy weight in one hand only. Walk without leaning.", "Easier: lighter weight.", [K]),
  "shoulder-taps": e(CO, "Shoulder taps", "Core, shoulders", "In a push-up position, feet wide, tap opposite shoulders without rocking.", "Easier: hands on a bench.", [K]),
  "get-up": e(CO, "Turkish get-up", "Whole body, shoulder control", "From lying to standing with one arm locked overhead, then back down. Slow, eyes on the bell. Learn it with a shoe on your fist first.", "Easier: stop at the elbow or the hand.", [K], [S]),

  // ---------- jumps, throws and sprints ----------
  "box-jump": e(JU, "Box jump", "Leg power", "Jump up, land quietly with soft knees, step back down. The box should be easy: height isn't the point.", "Easier: lower box, or jump and stick on the floor.", []),
  "broad-jump": e(JU, "Broad jump and stick", "Leg power, landing control", "Swing your arms, jump forward, land with knees over toes and freeze for two seconds.", "Easier: half effort.", []),
  "cmj": e(JU, "Vertical jump", "Leg power", "Quick dip, throw your arms up, jump as high as you can. Reset fully between reps.", "Easier: calf pops on the spot.", []),
  "depth-drop": e(JU, "Drop and stick", "Landing strength", "Step off a low box, land quietly on both feet and freeze. Knees stay over toes, not caving in.", "Easier: a stair.", []),
  "lat-bound": e(JU, "Skater jump", "Sideways power", "Jump sideways off one leg, land on the other and hold for a second.", "Easier: smaller hops.", []),
  "pogo": e(JU, "Pogo hops", "Ankles, spring", "Quick bounces with almost straight knees. Spend as little time on the floor as you can.", "Easier: skipping rope.", []),
  "bounds": e(JU, "Bounds", "Running power", "Big, floating running steps. Push long.", "Easier: high skips.", []),
  "single-hop": e(JU, "One-leg hop and stick", "Knee control", "Hop forward on one leg and freeze the landing for two seconds.", "Easier: two-leg jumps.", []),
  "mb-slam": e(JU, "Medicine ball slam", "Whole-body power", "Reach tall, then throw the ball into the floor as hard as you can.", "No ball: fast band pulldowns.", []),
  "mb-rot": e(JU, "Medicine ball side throw", "Rotation power", "Side-on to a wall. Load your back hip, then turn and throw hard.", "No ball: fast band chops.", []),
  "mb-chest": e(JU, "Medicine ball chest throw", "Upper-body power", "Step and throw hard from your chest into a wall.", "Swap: explosive push-ups with hands on a bench.", []),
  "sprint-10": e(JU, "10 m sprints", "First-step speed", "Start in a split stance, lean, drive the ground behind you. Full rest every time.", "Easier: 80% effort for the first two weeks.", []),
  "sprint-30": e(JU, "30 m sprints", "Top speed", "Build up for 10 m, then run tall and relaxed. Stop the session when you slow down.", "Easier: 80% effort for the first two weeks.", []),
  "hill-sprint": e(JU, "Hill sprints", "Acceleration", "Short, steep-ish hill, 8–10 seconds hard, walk back down.", "Swap: stairs.", []),
  "sled-push": e(JU, "Sled push", "Leg drive, lungs", "Arms long, body at 45 degrees, short powerful steps.", "Swap: incline treadmill walk, or hill sprints.", [L]),
  "sled-pull": e(JU, "Sled pull", "Back, grip, legs", "Sit back, pull the rope hand over hand, then step back and repeat.", "Swap: heavy cable rows.", [B]),
  "cod": e(JU, "5-10-5 shuttle", "Change of direction", "Sprint 5 m, touch the line, 10 m the other way, 5 m back. Get low to turn.", "Easier: jog the turns first.", []),
  "decel": e(JU, "Sprint and stop", "Braking", "Run 10–15 m, then stop in three quick low steps.", "Easier: slower run-up.", []),
  "slide-board": e(JU, "Slide board or slider strides", "Skating muscles", "Push sideways, stay low, knee over toe. Socks on a smooth floor work.", "Swap: skater jumps, small and continuous.", []),

  // ---------- injury-proofing ----------
  "nordic": e(IN, "Nordic hamstring curl", "Hamstrings", "Kneel with your heels held down. Lower your body forward as slowly as you can, catch yourself with your hands, push back up.", "Easier: band around your chest, or sliding leg curls. It makes you sore at first, so start with few reps.", [G]),
  "copenhagen": e(IN, "Copenhagen side plank", "Inner thighs, groin", "Side plank with your top leg on a bench. Lift your hips using that inner thigh.", "Easier: rest your top knee, not your foot, on the bench.", [], [K]),
  "calf-raise": e(IN, "Calf raise", "Calves, Achilles", "Full stretch at the bottom, pause at the top, slow down.", "Harder: one leg.", [V]),
  "soleus": e(IN, "Bent-knee calf raise", "Lower calf", "Same as a calf raise with your knees bent, seated or standing.", "Easier: two legs.", [V]),
  "tib-raise": e(IN, "Shin raise", "Shins", "Back against a wall, heels a step out, pull your toes up toward you.", "Easier: feet closer to the wall.", []),
  "ext-rot": e(IN, "Shoulder external rotation", "Rotator cuff", "Elbow at your side with a towel under it. Turn your forearm outward against a light band. Slow both ways.", "Easier: lighter band.", []),
  "ext-rot-90": e(IN, "Overhead shoulder rotation", "Rotator cuff in a throwing position", "Elbow out at shoulder height, forearm turns from flat to pointing up. Light band, slow return.", "Easier: elbow at your side.", []),
  "ytw": e(IN, "Y-T-W raises", "Shoulder blades", "Face down on a bench or the floor. Lift your arms in a Y, then a T, then a W. Thumbs up.", "Easier: no weight.", [], [S]),
  "wall-slide": e(IN, "Wall slide", "Shoulder blades, posture", "Forearms on a wall, slide up and reach at the top without shrugging.", "Easier: smaller range.", []),
  "band-walk": e(IN, "Band side walk", "Outer hips", "Band around your knees or ankles, half squat, small steps sideways. Keep tension the whole time.", "Easier: band above your knees.", [], [G]),
  "neck-iso": e(IN, "Neck holds", "Neck", "Push your head gently into your hand forward, back and each side without moving. Smooth, never jerky.", "Easier: half effort.", []),
  "balance": e(IN, "One-leg balance and reach", "Ankles, knees", "Stand on one leg, reach the other foot forward, side and back.", "Easier: fingertip on a wall.", []),
  "finger-ext": e(IN, "Finger band opens", "Finger balance", "Elastic band around your fingertips, open your hand slowly.", "Easier: thinner band.", []),

  // ---------- mobility ----------
  "cat-cow": e(MO, "Cat-cow", "Spine", "On hands and knees, round and arch slowly with your breath.", "Seated works too."),
  "wgs": e(MO, "World's greatest stretch", "Hips, upper back, hamstrings", "Long lunge, elbow toward the floor, then rotate that arm to the ceiling.", "Easier: back knee down."),
  "9090": e(MO, "90/90 hip switches", "Hips", "Sit with both knees bent at 90 degrees, turn your knees from side to side.", "Easier: hands behind you."),
  "deep-squat": e(MO, "Deep squat hold", "Ankles, hips", "Sit in the bottom of a squat, heels down, elbows gently pushing your knees out.", "Easier: hold a doorframe or put your heels on a book."),
  "couch": e(MO, "Couch stretch", "Front of hips and thighs", "Back knee near a wall or couch, foot up behind you, squeeze your glute.", "Easier: half-kneeling with the foot down."),
  "thread": e(MO, "Thread the needle", "Upper back", "On hands and knees, slide one arm under the other and rest on that shoulder.", "Easier: smaller range."),
  "open-book": e(MO, "Open book", "Upper back, chest", "Lie on your side with knees bent, open your top arm to the other side and follow it with your eyes.", "Easier: pillow under your head."),
  "ham-floss": e(MO, "Lying hamstring stretch", "Hamstrings", "On your back, one leg up with a towel around the foot, gently straighten your knee.", "Easier: keep your knee bent."),
  "ankle-rock": e(MO, "Knee-to-wall ankle rocks", "Ankles", "Foot a few centimetres from a wall, drive your knee over your toes, heel stays down.", "Easier: closer to the wall."),
  "pigeon": e(MO, "Figure-four stretch", "Glutes, outer hips", "On your back, ankle over the opposite knee, pull that leg toward you.", "Easier: do it seated in a chair."),
  "doorway": e(MO, "Doorway chest stretch", "Chest, front of shoulders", "Forearms on a door frame, step through gently.", "Easier: one arm at a time."),
  "childs": e(MO, "Child's pose with slow breathing", "Back, hips, calm", "Hips to heels, arms long, breathe out for longer than you breathe in.", "Easier: pillow under your chest."),
  "adductor-rock": e(MO, "Inner-thigh rock-backs", "Groin, hips", "On hands and knees with one leg straight out to the side, rock your hips back.", "Easier: smaller range."),
  "chin-tuck": e(MO, "Chin tuck", "Neck", "Slide your head straight back like a drawer, hold two seconds.", "Lying down is easiest."),

  // ---------- conditioning ----------
  "rope": e(CD, "Skipping rope", "Calves, lungs, rhythm", "Small jumps, turn from the wrists.", "No rope: pretend you have one."),
  "row-erg": e(CD, "Rowing machine", "Whole body, lungs", "Legs, then lean back, then arms. Reverse it on the way in.", "Swap: any cardio machine."),
  "ski-erg": e(CD, "Ski machine", "Back, core, lungs", "Hinge and pull down with straight-ish arms, stand tall between pulls.", "Swap: rowing machine."),
  "bike": e(CD, "Bike", "Legs, lungs, easy on joints", "Seat at hip height, light on the hands.", "Swap: brisk uphill walk."),
  "burpee": e(CD, "Burpee", "Whole body", "Hands down, step or jump back, chest to the floor, stand up and hop.", "Easier: step instead of jumping."),
  "burpee-broad": e(CD, "Burpee broad jump", "Whole body, legs", "Burpee, then jump forward from where your feet land.", "Easier: step up and step forward."),
  "climbers": e(CD, "Mountain climbers", "Core, lungs", "Push-up position, drive knees to chest quickly with hips low.", "Easier: hands on a bench."),
  "jacks": e(CD, "Jumping jacks", "Lungs", "Light on your feet, steady breathing.", "Easier: step side to side."),
  "wall-ball": e(CD, "Wall ball", "Legs, shoulders, lungs", "Squat with the ball at your chest, stand up fast and throw it at the target, catch and repeat.", "Swap: dumbbell squat to press.", [L], [S]),
  "sandbag-lunge": e(CD, "Sandbag lunge", "Legs, core", "Bag across your shoulders, back knee touches, stand tall between steps.", "Swap: walking lunge with dumbbells.", [L], [G]),
  "thruster": e(CD, "Dumbbell squat to press", "Whole body", "Squat, then use the drive to press overhead in one move.", "Easier: goblet squat.", [L], [S]),
  "shadow": e(CD, "Shadow rounds", "Skill, lungs", "Move like there's someone in front of you. Hands come back to your face, feet never stop.", "Easier: walk the footwork only."),
  "bag": e(CD, "Heavy bag rounds", "Power, lungs", "Snap your punches and breathe out on each one. Wrap your hands.", "Swap: shadow rounds."),
  "sprawl": e(CD, "Sprawls", "Hips, lungs", "Drop your hips to the floor fast, legs back, pop straight up to your stance.", "Easier: step back."),
};
export const MOVE_GROUPS: MoveGroup[] = [SQ, HI, PU, PL, AR, CO, JU, IN, MO, CD];
export const watchUrl = (name: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise how to form`)}`;
