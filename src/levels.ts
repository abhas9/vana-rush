// Every level has five 360 m sections. The order, landmarks, landing
// opportunities, obstacles and approach to every split are fixed, even on retry.
export const lapsPerLevel = 5
export const levelsPerChapter = 5
export const levelLength = lapsPerLevel * 360
// Finish just before the centre of the portal, with room for the chase camera.
export const finishDistance = levelLength - 18

type Feature = 'street' | 'roof' | 'flyover' | 'truck' | 'water' | 'rail' | 'tunnel' | 'market' | 'canyon' | 'river' | 'slope'
type Beat = [kind: 'jump' | 'duck' | 'wall' | 'gate' | 'car' | 'rack' | 'tower' | 'stall' | 'pots' | 'fruit', at: number, x?: number]

export interface Segment {
  name: string
  feature: Feature
  side: number
  profile: number
  well: number | null
  ramp: boolean
  beats: Beat[]
}

// Profiles are shared with the terrain renderer: ridge, rolling hill, steps,
// timber descent, market. A signed profile also picks the gold side of a split.
function road(name: string, feature: Feature, profile: number, well: number | null, ramp: boolean, ...beats: Beat[]): Segment {
  return { name, feature, profile: Math.abs(profile), side: profile < 0 ? -1 : 1, well, ramp, beats }
}

// Leave the run-out clear for the breakables. The terraces and timber chutes
// carry their chain down the descent itself, before the last obstacle.
const ring = road('Ring Road', 'street', 0, null, false,
  ['gate', 35], ['car', 83, -1], ['car', 107, 1], ['fruit', 151], ['jump', 206], ['pots', 246], ['gate', 264])
const autos = road('Auto Stand', 'street', 1, 1, false,
  ['car', 22, -2], ['car', 52, 2], ['gate', 85], ['car', 116], ['gate', 215], ['car', 234, 2], ['wall', 264, -2.5])
const metro = road('Metro Line', 'street', -1, 0, false,
  ['duck', 94], ['car', 134, -3], ['jump', 157], ['gate', 181], ['duck', 224], ['wall', 264, 2])
const up = road('Flyover', 'flyover', 1, null, true,
  ['gate', 24], ['car', 43, -2], ['gate', 202], ['wall', 221, 2.2], ['car', 239, -2], ['jump', 258])
const south = road('South Ramp', 'flyover', -1, 0, true,
  ['gate', 17], ['duck', 211], ['car', 240, 2], ['wall', 262, -2.4], ['gate', 274])
const roof = road('Rooftops', 'roof', 1, null, true,
  ['jump', 35], ['jump', 211], ['gate', 237, -2], ['jump', 258], ['pots', 274, 2])
const high = road('Skyline', 'roof', -1, null, false,
  ['wall', 50, -2.2], ['jump', 103], ['gate', 205], ['jump', 221], ['duck', 265])
const ramp = road('Truck Ramp', 'truck', 1, null, true,
  ['gate', 32], ['car', 206, -2], ['gate', 236, 1], ['jump', 257], ['car', 274, -2])
const convoy = road('Convoy', 'truck', -1, 0, true,
  ['car', 15, -1], ['wall', 221, -2], ['car', 243, 2.4], ['duck', 264], ['gate', 275, 2])
const cargo = road('Freight', 'truck', -1, null, false,
  ['wall', 35, 2], ['car', 66, -2], ['wall', 98, -2], ['jump', 216], ['car', 239, -2], ['wall', 262, 2])
const hills = road('Rolling Hills', 'slope', 1, null, true,
  ['jump', 34], ['pots', 147, 2], ['gate', 176], ['jump', 209], ['fruit', 247], ['duck', 268])
const sprint = road('Fast Descent', 'slope', -1, 1, true,
  ['gate', 19], ['gate', 207], ['gate', 230, 2], ['gate', 250, -2], ['jump', 265])
const timber = road('Timber Chute', 'slope', 3, 1, true,
  ['gate', 32], ['gate', 281], ['duck', 326])
const logs = road('Log Run', 'slope', -3, 0, false,
  ['gate', 17], ['jump', 94], ['gate', 142], ['gate', 181, -1], ['jump', 312])
const ford = road('Flood Line', 'water', 2, null, false,
  ['jump', 42], ['fruit', 92], ['duck', 145], ['gate', 279], ['gate', 319])
const steps = road('Monsoon Steps', 'water', 2, 0, true,
  ['pots', 22], ['gate', 155], ['pots', 183, 2], ['jump', 318])
const tide = road('High Water', 'water', -2, 1, true,
  ['duck', 35], ['tower', 269, -2], ['duck', 312])
const deep = road('Deep End', 'water', -2, null, false,
  ['wall', 37, 2.3], ['duck', 100], ['jump', 153], ['gate', 277], ['wall', 323, -2.3])
const rail = road('Switch Track', 'rail', 1, null, true,
  ['gate', 14], ['gate', 202], ['jump', 219], ['wall', 265, 2.25])
const express = road('Express', 'rail', -1, 0, true,
  ['gate', 17], ['duck', 201], ['jump', 228], ['wall', 265, -2.25])
const yards = road('Sidings', 'rail', -1, null, false,
  ['wall', 44, -2.2], ['duck', 96], ['gate', 212], ['wall', 265, 2.25], ['gate', 275, -2])
const tunnel = road('Rail Tunnel', 'tunnel', 0, 0, false,
  ['gate', 16], ['duck', 98], ['gate', 145], ['duck', 214], ['gate', 236], ['jump', 259])
const under = road('Underpass', 'tunnel', 1, 1, true,
  ['jump', 39], ['duck', 202], ['wall', 237, -2], ['duck', 270])
const bazaar = road('Night Market', 'market', 4, 2, true,
  ['gate', 22], ['stall', 139, -2], ['gate', 164], ['tower', 198, 2.5], ['gate', 228], ['gate', 328])
const row = road('Shutter Row', 'market', -4, 0, false,
  ['gate', 16], ['rack', 89, 2], ['stall', 138, -2], ['gate', 177], ['duck', 216], ['gate', 268], ['jump', 327])
const pots = road('Pottery Lane', 'market', -4, 2, false,
  ['wall', 45, 2.25], ['rack', 89, -2], ['gate', 137], ['stall', 163, 2], ['gate', 187], ['pots', 223], ['gate', 329])
const crush = road('Demolition Row', 'market', 4, null, true,
  ['jump', 34], ['gate', 157], ['gate', 196, 2], ['gate', 226, -2], ['gate', 256, 2], ['gate', 286, -2], ['duck', 336])
const gorge = road('Marble Gorge', 'canyon', -1, null, true,
  ['wall', 38, -2.4], ['jump', 206], ['wall', 245, 2.3], ['duck', 272])
const ridge = road('Canyon Rim', 'canyon', 1, 0, false,
  ['gate', 19], ['jump', 99], ['duck', 201], ['jump', 235], ['duck', 271])
const rapids = road('River Leap', 'river', -2, null, true,
  ['jump', 34], ['gate', 277], ['jump', 329])
const climb = road('Far Bank', 'river', 2, 0, true,
  ['gate', 17], ['duck', 310])

type Skill = 'fruit' | 'smash' | 'vehicle' | 'duck' | 'shortcut' | 'axle' | 'gate' | 'perfect' | 'cascade'
  | 'combo' | 'glide' | 'tide' | 'timber' | 'bridge' | 'train' | 'chain' | 'well' | 'route' | 'pralay' | 'score'
export interface Level {
  name: string
  par: number
  skill: Skill
  target: number
  goal: string
  tip: string
  sections: readonly Segment[]
}

function level(name: string, par: number, skill: Skill, target: number, goal: string, tip: string,
  ...sections: [Segment, Segment, Segment, Segment, Segment]): Level {
  return { name, par, skill, target, goal, tip, sections }
}

export const levels: readonly Level[] = [
  // Dilli: soft opening, tight streets, then the split flyovers.
  level('Ring Road', 82, 'fruit', 75, 'Collect 75 fruit', 'Follow the fruit. Gold stripes break; dodge red crosses.',
    ring, autos, up, metro,
    road('City Limits', 'flyover', 1, null, true, ['fruit', 32], ['car', 217, -2], ['fruit', 252], ['gate', 296])),
  level('Under the Metro', 79, 'duck', 4, 'Duck under 4 beams', 'Stay low until the beam passes overhead.',
    metro, south, tunnel, high,
    road('Last Pillar', 'flyover', -1, null, false, ['duck', 48], ['duck', 98], ['duck', 215], ['gate', 252], ['duck', 294])),
  level('Auto Alley', 76, 'vehicle', 9, 'Smash 9 vehicles', 'Hit unmarked parked autos. Avoid the red X.',
    autos, ring, south, up,
    road('Taxi Rank', 'street', 0, 1, false, ['car', 32, 2], ['car', 56], ['car', 78, -2], ['car', 214, 2], ['car', 239], ['car', 264, -2], ['gate', 305])),
  level('High Society', 74, 'shortcut', 2, 'Take 2 gold shortcuts', 'Jump over the gap or open it with an axle hit.',
    high, roof, hills, up,
    road('Skywalk', 'roof', -1, null, true, ['jump', 36], ['jump', 212], ['jump', 261], ['jump', 310])),
  level('Last Exit', 72, 'axle', 2, 'Stomp 2 cart axles', 'Aim for the gold ring and Stomp in midair.',
    up, metro, roof, south,
    road('Outer Ring', 'roof', 1, 0, true, ['car', 18, -2], ['duck', 211], ['wall', 258, -2], ['car', 282, 2], ['jump', 310])),
  // Highway: alternate full-flight arcs with low, early impact lines.
  level('Mustard Mile', 75, 'glide', 3, 'Glide off 3 ramps', 'Take the middle ramp. Let the jump carry you.',
    hills, sprint, ramp, convoy,
    road('Field Run', 'slope', 1, null, true, ['fruit', 35], ['jump', 159], ['gate', 203], ['fruit', 234], ['jump', 289])),
  level('Horn OK', 73, 'vehicle', 6, 'Smash 6 trucks', 'Break the parked trucks along the highway.',
    ramp, cargo, convoy, hills,
    road('Road Train', 'truck', 1, null, true, ['car', 26], ['car', 212, 2], ['car', 238], ['car', 265, -2], ['gate', 300])),
  level('Dhaba Dash', 72, 'cascade', 2, 'Start 2 wheel combos', 'Stomp the cart axle to roll through both screens.',
    sprint, ramp, timber, convoy,
    road('Double Impact', 'slope', -3, null, true, ['gate', 24], ['gate', 153], ['gate', 181], ['duck', 303])),
  level('Rolling Thunder', 70, 'perfect', 4, 'Land 4 perfect jumps', 'Jump before a downhill. Land on your feet, not a Stomp.',
    hills, convoy, sprint, ramp,
    road('Freefall', 'slope', 1, null, false, ['jump', 34], ['jump', 94], ['jump', 195], ['jump', 274])),
  level('Toll Free', 68, 'route', 2, 'Build 2 shortcuts', 'Stomp the axle before a split to repair the gold road.',
    ramp, convoy, cargo, sprint,
    road('Last Toll', 'truck', -1, 0, true, ['gate', 19], ['wall', 216, 2], ['car', 237, -2], ['wall', 269, -2], ['gate', 310, 2])),
  // Baoli: learn water, then put the pool immediately after a route decision.
  level('First Rain', 76, 'well', 2, 'Clear 2 wells cleanly', 'Jump or take the wide shoulder. Stay off the rim.',
    ford, steps, hills, tide,
    road('Flood Gates', 'water', 2, 1, true, ['gate', 18], ['gate', 49], ['gate', 276], ['gate', 305])),
  level('Three Ripples', 74, 'tide', 2, 'Land 2 tidal Stomps', 'On the third drop, Stomp the ring in the pool.',
    steps, ford, tide, deep,
    road('Cloud Pool', 'water', -2, 0, true, ['gate', 151], ['pots', 182, 2], ['tower', 268], ['jump', 310])),
  level('Spillway', 73, 'gate', 8, 'Smash 8 gold gates', 'Ride the steps into the gates before the water rises.',
    steps, sprint, ford, rapids,
    road('Sluice', 'water', 2, null, true, ['gate', 20, 2], ['gate', 49, -2], ['gate', 142, 2], ['gate', 177, -2], ['gate', 298])),
  level('Blue Current', 71, 'combo', 5, 'Reach a 5x combo', 'Link clean moves within 4 seconds. Saves reset your chain.',
    tide, climb, deep, rapids,
    road('Riptide', 'water', 2, null, true, ['jump', 39], ['gate', 141], ['gate', 174], ['stall', 272], ['duck', 311])),
  level('Cloudburst', 70, 'tide', 3, 'Land 3 tidal Stomps', 'Stay near the middle on the last drop; aim for gold.',
    rapids, tide, deep, climb,
    road('High Tide', 'river', -2, 0, true, ['gate', 16], ['tower', 269, 3], ['tower', 269, -3], ['jump', 307])),
  // Chambal: alternate marked switching sidings with low tunnel clearance.
  level('Platform One', 74, 'train', 2, 'Dodge 2 trains', 'Read the red cross and take the other track.',
    yards, tunnel, rail, under,
    road('Last Coach', 'rail', -1, null, true, ['duck', 40], ['gate', 209], ['wall', 265, -2.4], ['gate', 305, 2])),
  level('Signal Red', 72, 'duck', 5, 'Duck under 5 beams', 'Duck as you enter the tunnel; watch the far exit.',
    tunnel, rail, under, yards,
    road('Low Clearance', 'tunnel', 1, null, false, ['duck', 38], ['jump', 94], ['duck', 156], ['duck', 214], ['jump', 264], ['duck', 311])),
  level('Parcel Express', 70, 'timber', 2, 'Stomp 2 log jams', 'Follow the wagon log through both fences. Stomp the pile.',
    timber, yards, under, logs,
    road('Loading Dock', 'slope', 3, null, true, ['wall', 36, 2], ['rack', 135, -2], ['gate', 177], ['gate', 286])),
  level('Track Switch', 69, 'shortcut', 3, 'Take 3 gold shortcuts', 'Watch for the missing roof. A cart Stomp fills it in.',
    rail, express, tunnel, yards,
    road('Junction', 'rail', -1, null, true, ['gate', 22], ['wall', 210, -2.5], ['wall', 265, 2.5], ['gate', 301, -2])),
  level('Aakhri Train', 67, 'train', 3, 'Dodge 3 trains', 'Follow the signals. Watch for low beams between trains.',
    express, rail, tunnel, yards,
    road('Terminus', 'rail', 1, null, true, ['jump', 37], ['duck', 212], ['wall', 265, 2.25], ['jump', 310])),
  // Indore: cause chains instead of just collecting as many objects as possible.
  level('Shutters Up', 73, 'smash', 85, 'Break 85 objects', 'Hit market stands to topple the goods behind them.',
    row, bazaar, pots, crush,
    road('Back Alley', 'market', -4, null, true, ['stall', 26, 2], ['gate', 140], ['rack', 166, -2], ['tower', 272], ['gate', 303])),
  level('Lakdi Ka Pul', 71, 'bridge', 2, 'Build & cross 2 log bridges', 'Smash the wagon on the left. Cross in the middle.',
    bazaar, row, pots, crush,
    road('The Last Plank', 'market', 4, 2, true, ['gate', 25], ['duck', 152], ['gate', 195], ['gate', 236, -2])),
  level('Five Pots', 70, 'chain', 10, 'Trigger 10 chain reactions', 'Hit a loaded cart or stall to knock over the row.',
    pots, crush, row, bazaar,
    road('Domino Row', 'market', -4, null, false, ['rack', 36, -2], ['rack', 70, 2], ['stall', 143], ['rack', 270, -2], ['stall', 307, 2])),
  level('Pralay', 69, 'pralay', 2, 'Trigger Pralay twice', 'Combine Guard, Lotus and Wind. Recharge with a later blessing.',
    crush, row, bazaar, timber,
    road('Titan Square', 'market', 4, null, true, ['gate', 27], ['tower', 148, 2], ['tower', 151, -2], ['gate', 183], ['tower', 261], ['gate', 304])),
  level('Closing Time', 67, 'score', 35000, 'Score 35,000 points', 'Link smashes, shortcuts and clean landings to multiply points.',
    row, crush, timber, pots,
    road('Night Parade', 'market', -4, null, true, ['jump', 37], ['gate', 143], ['gate', 170], ['gate', 212], ['stall', 273], ['duck', 312])),
  // Narmada: alternate canyon, water and the skills learned on the way south.
  level('Marble Rocks', 72, 'shortcut', 3, 'Take 3 gold shortcuts', 'Find the split above the gorge. Gold is faster.',
    gorge, ridge, rapids, climb,
    road('White Cliffs', 'canyon', 1, null, true, ['gate', 24], ['jump', 215], ['gate', 246], ['jump', 285])),
  level('Whitewater', 71, 'tide', 2, 'Land 2 tidal Stomps', 'Cross the bridge, then Stomp on the last drop.',
    climb, rapids, ford, ridge,
    road('Undertow', 'river', 2, null, true, ['duck', 37], ['pots', 269, -2], ['gate', 286], ['gate', 312])),
  level('Stone Memory', 70, 'route', 2, 'Build 2 shortcuts', 'Aim for axle rings on the gorge and river approaches.',
    gorge, climb, ridge, rapids,
    road('Carved Path', 'canyon', -1, 0, true, ['gate', 18], ['gate', 209], ['wall', 255, -2], ['duck', 307])),
  level('Twin Tracks', 68, 'perfect', 5, 'Land 5 perfect jumps', 'Let the hills catch your feet. Take the high line.',
    hills, ridge, sprint, gorge,
    road('Two Horizons', 'canyon', 1, null, false, ['jump', 34], ['duck', 95], ['jump', 210], ['jump', 266], ['gate', 310])),
  level('Akela Nahi', 66, 'score', 25000, 'Score 25,000 points', 'Keep your combo through the last run to the river.',
    gorge, timber, ridge, rapids,
    road('The Last Leap', 'river', 2, 0, true, ['gate', 19], ['tower', 272, -2], ['tower', 272, 2], ['gate', 298])),
]

export function segmentAt(lap: number) {
  return levels[Math.floor(lap / lapsPerLevel)]?.sections[lap % lapsPerLevel]
}
