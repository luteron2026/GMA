# Grand Mustang Auto 🐎

A free, fan-made parody open-world browser game set at The Master's University in Placerita Canyon (Santa Clarita, CA).
It's a GTA-style game played backwards: you do good deeds instead of crimes. But sin still has consequences: knock someone down, ram a car or bonk a classmate with a Bible and your red **SIN** ★ level goes up, and like the police in GTA, the more stars you have, the more Campus Safety officers come after you.

> Fan-made parody. Not affiliated with or endorsed by The Master's University or The Babylon Bee. All characters are fictional.

## Play

When GitHub Pages is on, the game is live at **https://luteron2026.github.io/GMA/** (the URL follows the repo name, so it changes if you rename the repo).

Runs in any modern browser on desktop and phone. There's nothing to install and no account.

**Jumping:** you can jump onto and over most things: stair walls, fences, benches, parked cars, low roofs. Whatever you land on holds you up, anything lower than your feet no longer blocks you, and walking off an edge drops you to whatever is below. Pull yourself up onto a ledge just above your jump. Tall chain-link, buildings and trees still stop you.

New players get a short **tutorial** (walk, sprint, jump, throw a Bible at a demon, help a student, hop on a bike, how sin works). It can be skipped, and replayed from the pause menu; finishing it the first time is worth 50 Chapel Credits.

The pause menu has **Main menu**, which saves and goes back to the title screen (**Continue** picks up where you were; in multiplayer it leaves multiplayer first).

### Single player or multiplayer

Pick **Single Player** on the title screen to play alone, or **Multiplayer** to play online with everyone else who's on. There are no rooms or codes: type your name, press **Play online**, and you're on campus with the other players.

You see each other walking and driving around campus, with each player's name over their head, a different shirt color for each player, and a colored dot for each one on the minimap. When someone goes inside a building they disappear from the map until they come back out.

The pause menu lists who's online (and which building each one is in), with **Mute** next to each player, **Turn chat off**, **Invite a friend** (a link that puts them on campus with you) and **Leave multiplayer**. The HUD shows how many players are online.

What's shared and what isn't, for now:

- **Shared:** where everyone is, on foot (jumps included), riding a bike or scooter (you see them on it), or in a vehicle, and the **chat**.
- **Not shared:** students, imps, missions, Chapel Credits and parked cars. Each player has their own, and progress saves on each player's own device as it does in single player. So when someone drives off in a parked golf cart, your copy of that cart is still in its parking spot.

**Playing with strangers:** anyone can join, so the game has a **Mute** button for each player in the pause menu (remembered on that device), a **Show chat** switch on the Multiplayer screen and **Turn chat off** in the pause menu, and the bad-word filter below.

**Chat:** press `T` (or `/`, or 💬 on a phone, or **💬 Chat** in the pause menu), type, and press Enter; `Esc` closes it. A faint "Press T to chat" stays under the messages, and a red count on 💬 shows messages that came in while the box was closed. Bad words are masked with `****`: on your device before it's sent, again by the hub, and again on every device before it's shown, so a modified copy of the game can't slip them through. The filter sees through caps, stretched letters (fuuuck), look-alike numbers and symbols (sh1t, @ss), accents and spaced-out letters, and short words only count as whole words so "class" and "assess" are fine. Player names go through the same filter. The word lists are in `src/filter.js` (ROT13-encoded so the file doesn't read like a wall of swearing). The hub (below) drops messages from anyone sending more than one every 0.7 seconds.

How it connects: there's no game server. The players' browsers talk straight to each other (WebRTC), through [PeerJS](https://peerjs.com), whose free public server only introduces the browsers to each other.

- **Rooms, behind the scenes.** One player's browser can only pass along so much, so players are grouped 8 to a room (room 1, room 2, ...), and one browser in each room is its **hub**: the others connect to it, and it passes each player's moves to the rest. Players never see rooms. **Play online** joins the first room with space; the first player into an empty room becomes its hub. While 8 or fewer are on, everyone is together. A player alone in a room looks for a room with players and space every 30 seconds, so players don't stay spread out as people leave. An invite link puts your friend in your room if it has space.
- **When the hub leaves**, the player who's been in the room longest takes over and the others reconnect to them. Nobody loses anything (each player's game is their own); the other players just disappear for a few seconds. If a hub's tab is closed or loses its connection without saying goodbye, the others notice within about 7 seconds.
- **Relays.** If a network blocks direct connections (school and work Wi-Fi often do), a relay (TURN) server carries the traffic instead. PeerJS's own free relay is unreliable, so the game uses a free [Metered Open Relay](https://www.metered.ca/tools/openrelay/) account: its app name and API key are `METERED_APP` and `METERED_KEY` at the top of `src/net.js`. That key is made to be used from web pages, and the free plan stops at 20 GB a month, so it can't run up a bill, but when it runs out, players on those networks can't connect until the next month. To make it last, players only send their position when they've moved (plus a heartbeat every 2 seconds), and players more than 150 m apart on campus get each other's position once a second instead of 10 times.
- **Privacy.** Like any game that connects players directly, the hub can see the IP address of each player in its room (and they can see the hub's). The Multiplayer screen says so.
- **Limits.** 12 rooms of 8, so up to 96 players at once. The room size and count are `ROOM_SIZE` and `ROOMS` in `src/net.js`. Changing how the players talk to each other means bumping `PROTOCOL` there, which also moves everyone to new room names, so an old cached copy of the game can't join the new one.

### Controls

| Action | Keyboard / mouse | Phone |
|---|---|---|
| Walk / ride / drive | `W` `A` `S` `D` or arrow keys | Left joystick |
| Jump (on foot): onto or over anything up to about 2 m | `Space` | ⤴ |
| Climb a fence (on foot) | keep walking into it | stick |
| Throw a Bible (on foot) | Click, `Q` or `J` | 📖 |
| Hallelujah Horn (driving) · bike bell (riding) | `Space`, click, `Q` | 📖 |
| Talk, help, talk to a professor, borrow a bike or car, get off, shove past a dizzy officer, kick stunned imps, repent | `E` | ✋ |
| Go into a building (blue ring at the door) · come back out | `E` | ✋ |
| Sprint · handbrake | `Shift` | ⚡ |
| Camera distance (and back behind you) | `C` | 🎥 |
| Look around (the camera eases back behind you once you're moving) | drag the mouse · hold `B` to look behind | drag a finger anywhere off the controls |
| Chopper: climb · descend | `Space` · `Shift` (W/S fly, A/D turn) | 📖 · ⚡ |
| Forklift: raise/lower forks · Tank: fire | `Space` | 📖 |
| Pickleball: slide · serve/smash · quit | `A` `D` · `Space` (tap it right before the ball reaches you to smash) · `E` | stick · 📖 · ✋ |
| Beach volleyball: run · hit · aim · quit | `WASD` (run to the ring) · `Space` as it comes down (near the net on a high set it jumps and spikes) · `A`/`D` pick the line, `W` send it over, `S` dink · `E` | stick · 📖 · ✋ |
| Soccer: run · shoot · pass · quit | `WASD` · hold and release `Space` to shoot (`A`/`D` aim), `Space` to tackle · `Shift` pass or call for it (hold to sprint) · `E` | stick · 📖 · ⚡ · ✋ |
| Put every vehicle back where it started | 🔄 button, or **Reset vehicles** in the pause menu | 🔄 |
| Player menu: your look and the shop | `I` | 👤 |
| Chat (multiplayer) | `T` or `/` | 💬 |
| Sound · pause | `M` · `Esc` | 🔊 · ⏸ |

## What's in it

- **The real campus, at real scale:** The map is built from OpenStreetMap data, so buildings have their real outlines and sit where they really are. Streets, parking lots and fields follow the real layout too. That includes the MacArthur Center (where chapel meets in Bross Court), the Dunkin Student Center / Mustang Grill, Powell Library, the Reese Center, King Hall, the six dorms (Hotchkiss, Dixon, Slight, Sweazy, Waldock, C.W. Smith), North Campus (Biblical Studies, Music, Business, Humanities), Lou Herwaldt Stadium / Reese Field with its baseball diamond, the intramural field, Placerita Bible Church, the Placeritos neighborhood, Placerita Creek, and the trails up the hill behind campus.
- **Real hills, trees and roofs from LiDAR:** The ground is the real ground, from a 2023 USGS airborne LiDAR survey (about 17 laser points per square meter). The ridge behind campus rises about 50 m, Prayer Hill sits on the real hilltop, and the cut slopes, terraces and creek channel are where they really are. Roads climb, so cars slow down uphill and pitch and roll with the slope, and walking uphill is slower. All ~2,000 trees stand where the LiDAR found them, at their measured height and crown width, sorted into broadleaf trees, palms and conifers. Chaparral and hedges grow where the survey found low brush. Each roof's height and shape (pitched or flat, single or multi-level) is fitted to the points that hit it. Carports and sheds the map doesn't have show up too. The mountains around the canyon come from USGS elevation data.
- **What it looks like, from Street View notes:** Buildings have the real wall and roof colors, materials and window styles, written down from Google Street View (descriptions only, no images copied). The campus style is tan stucco, brown shingle roofs and dark-brown trim, with stacked-stone piers and bases, timber gable entrances (Education, Powell Library), the Mustang Grill's deck on the Dunkin Student Center (from photos of it: a tall timber gable pavilion with an open king-post truss on stacked-stone piers that run from the lower patio up past the deck, lantern sconces on the piers, a pergola deck running east along the building, a deep brown fascia, wood-post railings with black picket panels, patio heaters and slatted tables up top, a warm-lit cafe patio underneath, and stone lantern bollards among ornamental grasses, red yucca and boulders), the church bell tower and spire, the chapel's long stucco stair, Biblical Studies' brick columns and railed walkway, the round fountain plaza in front of Rutherford (placed on the aerial photo: a stacked-stone basin with a pale cap, a stone pedestal and a spilling bowl, a terracotta paving ring, wooden benches and the flagpole with the American flag), the Hotchkiss pool (measured on the aerial photo: its deck runs from the pool house at the west end to a white corrugated-metal shade canopy with cafe tables along the Placerita side, with a fence, lounge chairs and a lifeguard chair), the octagonal Oaks Pavilion gazebo on the Under the Oaks lawn and the stone entrance monument. Doors are on the real entrance sides. The streets have their real center lines, shoulders, crosswalks, speed bumps (cars bounce over them), red curbs, wooden utility poles with wires and streetlights, stop/dead-end/bump/pedestrian-beacon/do-not-enter signs, painted STOP and BUMP, the block walls, rail and ranch fences, brick-and-iron fences, stone gate pillars with lanterns, directory signs, a row of blue and white flagpoles along Placerita by the stadium, palms, stone pines, crape myrtles and flower beds. Houses take the colors typical of their street.
- **Street names:** Green street signs stand at intersections (Placerita Canyon Rd, Placeritos Blvd, Meadview Ave, Quigley Canyon Rd, Amelia Ln). The HUD shows the name of the street you're on, or else the area you're in.
- **Names from the university's own campus map:** Buildings OpenStreetMap leaves unnamed (IT Administration Center, Wismer Technology Center, Disability Services, Sport Management Center, Plant Operations, the Soccer & Baseball Clubhouse) and the Kinesiology Center (a building only the LiDAR has) carry their names from the university's interactive campus map, whose markers have coordinates. So do the lawns (Louis Herwaldt, North Campus, RCSM, Swixon), the Oaks Pavilion under the oaks, and the parking lots (Visitor's Lot P1, Residence P1, P2 along Reese Field, Trophy Coffee P2, Reese Center, North Campus, Intramural Field).
- **From the campus map's photos:** The university's map also has about 200 photos of its buildings, and the looks were refined from them (written notes again, no images copied): the dorms' dark brown window bays running floor to floor with a window AC unit under each window (Hotchkiss, Dixon, Sweazy), Dixon's and Sweazy's lap siding, Waldock's gray siding with its brown floor bands, Slight's balcony walkway, the board-and-batten Chancellor's House, the sage siding at Vider, the cream ranch houses (Events & Production, the Oaks Lounge with its stone base), King Hall's river-rock base, the modular offices' panel siding, the music building's brick pilasters and railed walkway, the pool's white corrugated shade canopy, the Reese Center's row of tall stucco arches standing out from both long sides over its second-floor walkway, and the Business Center's stacked-stone piers, black-railed upper walkway and navy sign.
- **Go inside:** Walk up to a door with a soft blue ring and press E to go in (E at the door inside to come back out). The interiors are laid out from the campus map's photos:
  - **Trophy Coffee:** white walls under a vaulted ceiling with dark timber trusses, a white-brick back wall with black barn sconces, deep-teal cabinets, the flag over the bar, a long counter faced in navy patterned tile, black metal shelving, rattan bistro chairs. Order a cold brew at the counter.
  - **Bross Court** (MacArthur Center): the maple floor with navy keys, BROSS COURT along the baselines and the navy-and-gold M at center court, navy bleachers full of students for chapel, the worship team on stage, championship banners, timber trusses and glass backboards. Shoot free throws (+5 Chapel Credits for each make).
  - **Dunkin Student Center:** The Trough (snack shelves, coolers, cherry counters; buy a snack), the UE bookstore (herringbone floor, charcoal bookcases, the big UE letters on white brick, the POST OFFICE sign), the brass mailboxes (check your mail for a care package), and the Mustang Grill upstairs, laid out from photos of the dining hall: a black gable ceiling on tan-painted trusses with skylights along the ridge, white prismatic-glass pendants, navy carpet tiles, white tables with bentwood chairs, the curved serving counter and pastry case under a curved soffit of amber pendants with queue stanchions in front, the open kitchen at the back (grab a plate), the salad island on the right (build a salad), the dish return (bus your tray), and a stacked-stone fireplace between French doors. Walk out through the doors onto the deck: patio heaters, slatted tables, the timber roof on stone piers, and the view over Placerita Canyon.
  - **Powell Library:** a reading room lined with books (sit and read, return an overdue book) and the Legacy Room through the side door: dark wood, a stone wall, a balcony walkway, glass cases and a long conference table.
  - **ImpactOrtho Fitness Center:** white racks with black plates on wood platforms, the dumbbell wall and mirrors, med balls on a truss rig. Lift for joy.
  - **MRH Recital Hall** (Plew School of Music): gray acoustic panels between maroon pillars, choir risers, the grand piano (play the Doxology) and the orchestra's chairs and stands.
  - **Hotchkiss, Dixon and Waldock lounges:** stacked-stone fireplaces (Dixon's has its XO), built-in benches, couches, and a dorm room off each one with wood beds, shelves and desks. Warm up by the fire or take a nap.
- **The Player menu:** the 👤 button (or `I`) opens it anywhere, and pauses the game while it's open. It's also on the title screen and in the pause menu. It shows your Chapel Credits and has two tabs: 👕 **Look** (the Dressing Room, below) and 🛒 **Shop**, the Mustang Market, where you spend your Chapel Credits:
  - **Snacks:** an apple (2, +20 Joy), an everything bagel (4, +45 Joy) and a can of Kingdom Fuel (10: run 30% faster for a minute).
  - **Rent a golf cart** (25): it's dropped off right beside you (outdoors, on foot, once you're playing). Renting another sends the first one back, and the 🔄 button takes it away.
  - **Upgrades you keep** (saved with your progress): running shoes (150, walk and sprint 15% faster), a Study Bible (200, throw Bibles almost twice as fast) and the Breastplate of Righteousness (350, lose 30% less Joy when you're hurt).
  - Indulgences are not for sale.
- **Trophy North:** the walk-up coffee window in the Stead Center's south wall on North Campus, under the big oak: a navy face with ORDER HERE and PICK UP HERE windows over a white counter ledge, a menu board, a timber shed canopy on braced posts, a black railing and a stone pillar lantern. Order a cold brew there too.
- **The guard shack ("25"):** Campus Safety's booth at the entrance drive off Placerita, placed from the campus map's marker and the aerial photo and built from photos of it: khaki board siding on a stacked-stone base with a pale ledge, a dark shingle gable roof, "25 / CAMPUS SAFETY" in black letters over the front window facing the lot, a security camera under the peak, an AC unit and satellite dish on the side, a raised red-and-white gate arm, the officer at the window (say hi) and the black Campus Safety utility cart.
- **The stairs up to Hotchkiss:** From the plaza at the west end of the entrance lot all the way up to the pavement in front of Hotchkiss Hall, built from photos and the LiDAR (its ground points show every flight and landing, its low returns the walls): a curved fan of concrete steps between stacked-stone walls with pale caps, flights and landings southwest up the slope, then a walled corridor south-southwest to a landing, two more flights west up to a landing by the pool, and two last flights southwest through the trees to the pavement along Hotchkiss's front, black handrails, stone piers with lanterns and navy banners (the university crest, "100", PRIVATE RESIDENCES), ivy on the banks, three stone bollards, a striped crossing from Placerita's north curb that runs over asphalt the whole way (the grass strip between the road and the drive ends at the tree west of it), and the walk on along the lot's south edge with a lantern pier, a trash can and the campus directory. The south row of the entrance lot sits where the aerial photo shows the parked cars.
- **Made up for the game:** The interiors' floor plans (the photos show what's inside, not how the rooms fit together, so sizes and layouts are approximate), Prayer Hill's clearing and its rocks (the hill and its white cross are real: the knob above the Chancellor's House, where the trail crosses it, as seen from the main entrance), the stands behind home plate (squared up with the parking behind them), and the looks of buildings the Street View notes couldn't see (trees hide many dorms), which use the campus style.
- **Good deeds:** Students with a **!** need help (dropped textbooks, lost lanyards, ring-by-spring plans). Students with a 🚗 want a ride across campus. Each good deed earns Chapel Credits and knocks a star off your SIN level ("love covers a multitude of sins").
- **Professors:** Eight made-up professors (Old Testament, Biology, Greek, History, Music, English, Theology, Business; five on phones and slower computers) walk their rounds between the academic buildings in blazers and glasses, carrying briefcases or stacks of books, with a name tag up close and a maroon dot on the minimap. Press E to chat: each has their own lines, and office hours are worth +5 Chapel Credits (once every minute and a half per professor).
- **Bikes and scooters:** Campus bikes (with a wicker basket) and electric scooters stand outside the dorms and the busy buildings, and students ride them along the walks and service roads. You see the rider: pedaling on a bike, standing on a scooter, leaning into turns. Borrow one with E like a car (or ask a rider for theirs); Space rings the bell, which stuns officers and imps nearby like the horn. On a bike you're out in the open, so they hit you harder than in a car.
- **Sin and Campus Safety (GTA's wanted level):** Sins raise your red **SIN** ★ level, worse sins more:

  | Sin | Stars | Chapel Credits |
  |---|---|---|
  | Scaring a pedestrian (they dive out of the way of your car) | +½ | −5 |
  | Ramming a car someone's driving | +1 | −10 |
  | Hitting a classmate with a thrown Bible | +1 | −10 |
  | Hitting a professor with a Bible | +2 | −20 |
  | Knocking a classmate down with a car (come in fast and they may freeze in the headlights) | +2 | −25 |
  | Knocking a professor down | +3 | −40 |
  | Running over a Campus Safety officer | +1 | −15 |

  The more stars, the more Campus Safety officers hunt you (2, 4, 6, 8, then 11; blue dots on the minimap) and the faster they come. Officers wear hi-vis vests; from 3 stars some hang back with a citation pad and throw parking tickets at you, and from 4 stars white-shirted sergeants show up who shrug off the first hit. A Bible makes an officer dizzy; hit them again, shove them (E) or jump on them and they give up the chase (no credits for that). Officers climb low fences after you, just like you can (walk into one and keep going); tall chain-link and windscreens stop everyone. Run one over and that's a sin of its own. Go a while without sinning and get away from them and the stars blink and wear off. A good deed takes a star off, and pressing E at Placerita Bible Church or the cross on Prayer Hill clears them all. Fainting clears them too. Knocked-down people get back up after a few seconds. The numbers are in `src/sins.js`.
- **Paved like the real thing:** Streets, drives, parking lots, walkways, the double yellow line, crosswalks, stall lines and the helipad are real geometry laid exactly on the LiDAR ground, so edges stay sharp up close. The concrete walks and plazas are traced from the USDA aerial photo (cross-checked with the LiDAR so roofs and tree crowns aren't mistaken for concrete, then tidied by `tools/clean_walks.py`: smoothed, scraps dropped, nothing on the sports fields or sand), and every entrance has a short walk to the nearest one. Under the oaks, where the photo can't see the ground, walks are missing. Speed bumps are striped humps that follow the road. Solar panel carports shade the parking rows in the North Campus lot and along the dorm drive in front of C.W. Smith and Waldock, like the real ones (you can drive and park under them). Nose-in parking rows line both sides of the dorm drive, in front of C.W. Smith and Waldock and across from them by Sweazy and Dixon. Angled parking lines both sides of the one-way drive east of the MacArthur Center and its top by the Kinesiology Center, and runs herringbone along the drive south of Reese Field. OpenStreetMap doesn't have these rows, so they're placed where the LiDAR caught parked cars and the painted stall lines (in the laser intensity).
- **Dress yourself:** the **Look** tab of the Player menu is the Dressing Room, with a turning preview you can drag around. Pick a skin tone, ten hair styles (short, long, buzz cut, curly, afro, ponytail, bun, spiky, mohawk, bald) in thirteen colors, a T-shirt in twelve colors, plain or printed (TMU, arched MUSTANGS, TMU Est. 1927, a #27 jersey numbered front and back, a varsity stripe, a cross with FOR CHRIST & SCRIPTURE, or "I made it to CHAPEL 9:10 AM"), pants, and a hat (TMU cap, worn backwards, beanie, bucket hat, cowboy hat, grad cap) in nine colors. Your look is saved on the device apart from your progress, so a new game keeps it, and in multiplayer everyone sees what you're wearing. Students around campus wear the TMU tees and caps too.
- **Borrowing cars:** Golf carts, commuter sedans, the facilities truck, the outreach van, and Dean Placerita's golden cart. You get them by asking nicely. Parked carts, bikes and scooters wait on level paving near their buildings.
- **The tank, the chopper and the forklift:** An ROTC-surplus tank is parked on the North Campus lawn. Its tracks turn in place, nothing shoves it around, and the horn button fires a Hallelujah Shell (blanks). The Prayer Chopper sits on its own concrete pad on the grass just south of the Reese Center, across its drive by the palms and really flies: climb, cruise over campus, and set it down anywhere, rooftops included, to get out (from a roof you climb down the ladder). The Trophy Coffee forklift steers with its back wheels and lifts a pallet of coffee sacks. The 🔄 button puts every vehicle back where it started.
- **Trophy Coffee and the MacArthur Center's front:** The coffee shop at the south end of the MacArthur Center, from photos of the patio: a deep navy front with TROPHY in white letters and gooseneck lamps, black-gridded glass garage doors, and four stacked-stone piers with pale caps carrying a timber pergola with speakers and sconces. Beside it the MacArthur entrance: a big brown gable portico on two tall stone piers with an open timber truss, over two stories of dark-framed glass. The patio has marble bistro tables with blue-and-white woven chairs, furled navy umbrellas, gray picnic tables and tan domed trash cans. Along Placerita Canyon Rd, laid out as in a photo from across the road: the big blue TMU letters ("FOR CHRIST & SCRIPTURE") on a low curved stone wall on the lawn at the corner of the drive, a lantern pillar with a crest plaque, beds of grasses, red flax and golden shrubs with a stone bench, a low stone planter and a big raised one with a tree in front of the portico, a yellow hydrant at the curb, and more beds in front of Trophy Coffee. Across the road, the stone 1927 crest pillar faces west with a lower wall running east from it, among purple lantana. Order a cold brew to top up your joy, outside or at the counter inside.
- **The Oaks Pavilion:** On the Under the Oaks lawn, a big open timber gable roof on six stacked-stone piers with timber posts, open trusses and speakers hung under them, over a raised concrete stage (walk up the steps) with Adirondack chairs. Picnic tables, a bench, cornhole boards and a low seat wall sit on the lawn around it.
- **The Dixon fireplace:** An outdoor stacked-stone fireplace with a crackling fire and smoke curling out of its chimney, in the courtyard by Dixon's fountain, with Adirondack chairs around it. Press E there to warm up (joy +40).
- **Pickleball and sand volleyball:** Four fenced pickleball courts at West Campus, with tall light poles in the fence line. Walk in through the gate (on the side facing the lot, in front of the north courts, like the real one: heavy posts, a rail across the top, and the chain-link door standing open against the fence; a short walk leads up to it) and press E to play a campus regular, Pong style: slide side to side along your baseline, the ball comes off your paddle at an angle that depends on where it hits (off the edge sends it sharply across, maybe wide) and gets faster with every return. Nothing walls it in: it bounces once on the other side, and if it lands outside the sidelines it's out and the point goes the other way. The opponent places shots away from you and lets balls that are going out go. First to 7, win by 2. Two sand volleyball courts with nets sit next to them: walk onto the sand and press E for two-on-two beach volleyball with a teammate. Get to the ring (it shows where to stand to play the ball, and you're pulled the last step or two onto it) and press Space as the ball comes down: the press holds for a second, so you don't need perfect timing; the receiver passes, the partner sets and the receiver attacks, and near the net on a high set Space jumps and spikes. Steer hits with A/D, W and S. Rally scoring, first to 11, win by 2.
- **Soccer:** The Intramural Sports Field has goals with nets, corner flags and painted lines. Walk onto it and press E for a four-a-side game (three outfield players and a keeper a side). Run with the ball to dribble, hold and release Space to shoot (A/D aims), Shift to pass to the open teammate or call for the ball, Space to tackle. Keepers make saves and parry shots, and the ball goes out for throw-ins, corners and goal kicks. First to 3 goals, or whoever leads after 5 minutes.
- **From the air:** Green yards and backyard pools in the neighborhoods, and gray-green chaparral on the hills, like the aerial photos.
- **Imps (demons):** Some missions bring them, and the final showdown is full of them. Throw Bibles to stun them, then hit them again, kick them, drive into them, or jump on them. Your car's Hallelujah Horn (or the bike bell) stuns every imp (and officer) nearby.
- **8 missions:**
  1. **The 9:10 Sprint:** run from Waldock Hall to chapel at the MacArthur Center before the doors close.
  2. **Apple Pie Night:** carry pies from the Mustang Grill to the Hotchyard. Every bump costs a pie.
  3. **Classy Off Campus:** find a tie (Business Center), a blazer (Schaffer Center), and dress shoes (Placeritos Blvd), then get to class at the Reese Center.
  4. **Commuter Carpool:** pick up stranded commuters in the West, North, and C.W. Smith lots and drive them to chapel.
  5. **Gratitouille:** gather the ingredients for Dixon's Italian Thanksgiving.
  6. **Stadium Cleanse:** clear the imps out of Lou Herwaldt Stadium.
  7. **Quiet in the Library:** catch and shush the loud students on the King Hall lawn.
  8. **Showdown on Prayer Hill:** the final boss. Unlocks after 5 other missions.
- **Share & earn:** **🎁 Share & earn** (title screen and pause menu) gives you a personal invite link. Sharing it is worth +50 Chapel Credits once a day; a brand-new player who starts from your link gets +100; and the first time a friend from your link plays multiplayer with you, you both get +250 (once per friend). The **Invite a friend** link in the multiplayer pause menu carries your code too. Without the online service (below) this runs on the honor system (see `src/referral.js`). With it, every bonus is checked by the server and the panel shows a **🏆 Top inviters** leaderboard. Players still never make an account.
- **Saves automatically.** Chapel Credits, finished missions, upgrades from the Mustang Market, stats, your spot on campus, the car you're driving, the time of day, and your SIN level are all kept on your device. The game saves every few seconds and whenever you close or leave the page. Coming back shows **Continue**. A mission you were in the middle of starts over. Saves stay in that browser on that device, so private browsing or clearing site data erases them. Saves from before the real-campus map keep their credits and missions, but start you back at the spawn point.

## Verified invites and the leaderboard (optional, free, with Supabase)

Out of the box, the Share & earn bonuses run on the honor system. To have a server check them and show a Top Inviters leaderboard, connect a free [Supabase](https://supabase.com) project:

1. Sign up at supabase.com and create a **New project** (any name, e.g. `grand-mustang-auto`; pick a region near your players; save the database password somewhere, though the game doesn't need it).
2. In the project, open **Authentication → Sign In / Providers** and turn on **Allow anonymous sign-ins**, then save.
3. Open the **SQL Editor**, start a new query, paste in all of `supabase/setup.sql`, and press **Run**. (Running it again later is safe.)
4. Open **Project Settings → API Keys** and copy the **Project URL** and the **publishable key** (`sb_publishable_…`; the legacy "anon public" key works too).
5. Put them in `SUPABASE_URL` and `SUPABASE_KEY` at the top of `src/online.js`. Both are meant to be public: with that key, players can only call the game's own functions, never read or change the tables directly.

How it works: each browser signs itself in anonymously (no email, no password), and the game asks the database's functions for every bonus. The functions enforce the rules: who invited you is fixed the first time a brand-new player connects, you can't invite yourself, the welcome bonus is paid once, the share bonus once a day, and the play-together bonus once per pair, only after both players' games report meeting each other within 30 minutes. The only thing stored about a player is the name they pick for the leaderboard (the same as their multiplayer name; every game filters bad words out of the names it shows). Chapel Credits stay saved on each device, as before.

Leaderboard score: 1 point for each new player who starts from your link, 2 more for each of them who plays multiplayer with you.

On Supabase's free plan, a project pauses after a week with no activity. If that happens, press **Restore** in the dashboard; meanwhile the game keeps working and bonuses wait until it's back. Anonymous players share the free plan's 50,000 monthly users.

## Publish it (free, with GitHub Pages)

1. Merge the pull request into `main`.
2. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` deploys automatically on every push to `main`. The URL shows in **Settings → Pages** and on the workflow run.

On the free plan, GitHub Pages only works for **public** repositories.

## Run it locally

The game is plain HTML, CSS, and JavaScript modules, with no build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

To test multiplayer without the internet, run your own PeerJS server (`npx peer --port 9000`) and add `?signal=localhost:9000` to the game's address in each window.

## Project layout

```
index.html            page, HUD, menus, touch controls
style.css             all styling
src/main.js           boot + menu wiring, the multiplayer panel
src/net.js            multiplayer: finding a room, the hub and its handoff, sending positions, drawing the other players
src/game.js           game loop, camera, spawning, interactions, good deeds
src/world.js          builds the campus (ground, roads, buildings, trees, hills)
src/data/campus.js    campus layout, generated from OpenStreetMap (don't edit by hand)
src/data/terrain.js   ground heights, trees, shrubs, roofs, generated from USGS LiDAR (don't edit by hand)
src/terrain.js        ground-height lookups (groundY) shared by everything that stands on the ground
src/data/looks.js     building colors, windows and details from Street View notes (edit freely)
src/data/streetscape.js  signs, fences, gates, poles, house colors, trees, props as [lat, lon] (edit freely)
src/buildings.js      builds building looks and details (porches, piers, towers, walkways, signs, fountains, the pool)
src/surfaces.js       pavement, painted lines, stalls, speed bumps and walkways, draped on the ground mesh
src/solar.js          solar panel carports over the parking rows
src/sports.js         pickleball and volleyball courts, the Pong-style pickleball game and beach volleyball
src/soccer.js         the intramural field's goals and markings, and the soccer game
src/trophy.js         the Trophy Coffee shop front and pergola
src/macarthur.js      the MacArthur Center's entry portico, patio furniture, road planting, TMU sign, 1927 pillar
src/grill.js          the Mustang Grill's deck, pavilion, pergola and lower patio on the Dunkin Student Center
src/interiors.js      the walk-in interiors (Trophy Coffee, Bross Court, Dunkin, the library, the gym, the recital hall, dorm lounges)
src/shack.js          the Campus Safety guard shack at the entrance drive
src/playermenu.js     the Player menu: its Look and Shop tabs, opening it and pausing the game
src/market.js         the Shop tab (the Mustang Market): what it sells and what the upgrades do
src/stairs.js         the stairs from the entrance lot up to Hotchkiss, their plaza, bollards and the crossing from Placerita
src/fireplace.js      the outdoor fireplace in Dixon's courtyard
src/pavilion.js       the Oaks Pavilion: timber gable roof on stone piers, stage, chairs, picnic tables
src/streetscape.js    builds streets, signs, poles and wires, fences, gates and props
src/player.js         on-foot movement, jumping, climbing fences and Bible throwing
src/wardrobe.js       the Look tab (the Dressing Room): character customization, its preview, saving your look
src/data/wardrobe.js  the clothes, hair and hats to pick from (edit freely)
src/vehicles.js       driving physics + AI traffic (cars, carts, bikes and scooters)
src/npcs.js           students, their requests, and dialogue
src/profs.js          the professors and their office-hours lines
src/sins.js           the sins, how many stars each is worth, and how many Campus Safety officers come at each level
src/enemies.js        imps (and their brute and fire-thrower kinds), The Tempter, projectiles
src/tutorial.js       the first-time tutorial
src/chat.js           multiplayer chat box, muting players, chat on/off
src/filter.js         the bad-word filter for chat and player names
src/referral.js       Share & earn: invite links and their bonuses
src/online.js         the optional online service (Supabase): anonymous sign-in and calls to the database
supabase/setup.sql    the database for verified invites and the leaderboard (paste into Supabase's SQL Editor)
src/missions.js       all mission scripts
src/hud.js            HUD + minimap
src/input.js          keyboard + touch
src/audio.js          synthesized sound effects (no audio files)
vendor/three/         Three.js r170 (MIT)
vendor/peerjs/        PeerJS 1.5.5 (MIT), loaded only when you pick Multiplayer
tools/osm_to_campus.py  turns an OpenStreetMap export into src/data/campus.js
tools/data/tmu.osm    the OpenStreetMap export of the campus
tools/fetch_lidar.py  downloads the USGS LiDAR points around campus
tools/naip_walks.py   traces the real walks and plazas from the USGS aerial photo into src/data/walks.js
tools/clean_walks.py  tidies that trace (smooths it, drops scraps and anything on a field); run it after naip_walks.py
tools/lidar_to_terrain.py  turns them (plus terrain tiles for the mountains) into src/data/terrain.js
tools/data/streetview_*.json  the raw Street View notes behind looks.js and streetscape.js
```

### Changing the map

`src/data/campus.js` is generated. Coordinates are in meters at real scale, with x pointing east and y pointing north. To change the map:

1. To pick up newer map data, export the area again at [openstreetmap.org](https://www.openstreetmap.org/) (zoom to the campus, then **Export**) and save it over `tools/data/tmu.osm`.
2. To rename a building or move a mission spot, edit the `NAMED` table or the `places` block in `tools/osm_to_campus.py`.
3. Regenerate:

```bash
pip install shapely
```

```bash
python3 tools/osm_to_campus.py tools/data/tmu.osm src/data/campus.js
```

4. Rebuild the terrain, trees and roofs (roofs are matched to building ids, so do this after step 3). The LiDAR download is about 12 million points and isn't kept in the repo:

```bash
pip install 'laspy[lazrs]' numpy scipy pillow
```

```bash
python3 tools/fetch_lidar.py /tmp/lidar.npz
```

```bash
python3 tools/lidar_to_terrain.py /tmp/lidar.npz src/data/campus.js src/data/terrain.js
```

5. Retrace the walks and plazas from the aerial photo (uses the LiDAR download from step 4 to tell concrete from roofs and tree crowns):

```bash
pip install numpy opencv-python-headless scikit-image shapely pillow
```

```bash
mkdir -p /tmp/walks && cp /tmp/lidar.npz /tmp/walks/all.npz
```

```bash
node -e "import('./src/data/campus.js').then(({CAMPUS})=>require('fs').writeFileSync('/tmp/walks/campus.json',JSON.stringify(CAMPUS)))"
```

```bash
python3 tools/naip_walks.py /tmp/walks src/data/walks.js
```

## Credits

- Built with [Three.js](https://threejs.org) (MIT license, included in `vendor/three/`).
- Multiplayer uses [PeerJS](https://peerjs.com) (MIT license, included in `vendor/peerjs/`) and its free public matchmaking and relay servers.
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/).
- Terrain, trees and roof shapes: USGS 3D Elevation Program LiDAR, *CA_LosAngeles_1_B23* (public domain), via the [USGS LiDAR Public Dataset on AWS](https://registry.opendata.aws/usgs-lidar/).
- Walks, plazas and open lawn: USDA NAIP aerial photography (public domain), via [The National Map](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer).
- Building and place names, and the notes behind the interiors and many building looks: the university's [interactive campus map](https://cdn.maps.moderncampus.net/nucloudmap/index.html?map=530) and its photos (written observations only; no images are copied into the game).
- Surrounding mountains: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen/Tilezen). 3DEP data courtesy of the U.S. Geological Survey.
- All models, textures, and sounds are generated in code. There are no third-party art assets.
- Inspired by the "good deeds instead of crimes" premise of the Babylon Bee's *Grand Faith Auto*. All characters, missions, and art here are original.



Notes:
https://cdn.maps.moderncampus.net/nucloudmap/index.html?map=530&marker=13058&zoom=3&x=4915.96343408198&y=-2309.221764348892&layer=all%2Crecreational+area#
https://www.masters.edu/life-at-tmu/housing-and-dining/
