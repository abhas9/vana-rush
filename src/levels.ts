export const lapsPerLevel = 6
export const levelsPerChapter = 5
export const levelLength = lapsPerLevel * 360
export const finishDistance = levelLength - 18

type Feature = 'street' | 'roof' | 'flyover' | 'truck' | 'water' | 'rail' | 'tunnel' | 'market' | 'canyon' | 'river' | 'slope'
type Beat = [kind: 'jump' | 'duck' | 'high' | 'wall' | 'train' | 'gate' | 'car' | 'rack' | 'fan' | 'tower' | 'stall' | 'pots' | 'fruit' | 'sweep', at: number, x?: number]
export type Pattern = 'matka' | 'rainbow' | 'zipper' | 'wall' | 'domino'

export interface Segment {
  name: string
  feature: Feature
  side: number
  profile: number
  well: number | null
  ramp: boolean
  blessing: number
  beats: Beat[]
  // A sprint borrows another stretch's roadside, mirrored.
  art?: number
}

// Signed profile chooses the gold side. A fork is a physical crossing,
// not a consequence of a station or truck appearing beside the road.
function road(name: string, feature: Feature, profile: number, well: number | null, ramp: boolean,
  blessing: number, ...beats: Beat[]): Segment {
  return { name, feature, profile: Math.abs(profile), side: profile < 0 ? -1 : 1, well, ramp, blessing, beats }
}

// The fifth stretch of every level, taken flat out. By now most of what is in
// the way will break, so it is built as a rhythm: smash, smash, duck, smash.
function sprint(art: number, segment: Segment): Segment { return { ...segment, art } }

type Skill = 'fruit' | 'smash' | 'vehicle' | 'duck' | 'shortcut' | 'axle' | 'gate' | 'perfect' | 'cascade'
  | 'combo' | 'glide' | 'tide' | 'timber' | 'bridge' | 'train' | 'chain' | 'well' | 'route' | 'pralay' | 'damage'
export interface Level {
  name: string
  par: number
  skill: Skill
  target: number
  goal: string
  tip: string
  smashes: readonly Pattern[]
  sections: readonly Segment[]
}

function level(name: string, par: number, skill: Skill, target: number, goal: string, tip: string,
  smashes: [Pattern, Pattern, Pattern, Pattern, Pattern], ...sections: [Segment, Segment, Segment, Segment, Segment, Segment]): Level {
  return { name, par, skill, target, goal, tip, smashes, sections }
}

export const levels: readonly Level[] = [
  // Dilli: the last stretch of each street reveals the next elevation.
  level('Ring Road', 71, 'fruit', 75, 'Collect 75 fruit', 'Follow the fruit. Gold stripes break; dodge red crosses.',
    ['matka', 'rainbow', 'zipper', 'wall', 'domino'],
    road('Ring Road', 'street', 0, null, false, 130, ['gate', 35], ['sweep', 60, -2.8], ['car', 83, -1], ['car', 107, 1], ['sweep', 164, 3], ['jump', 206], ['fruit', 241], ['gate', 264]),
    road('Fruit Mandi', 'street', 1, 1, false, 83, ['sweep', 44, 3], ['gate', 110], ['sweep', 218, -3], ['wall', 264, -2.5]),
    road('Split Median', 'flyover', 1, null, true, 37, ['gate', 17], ['fruit', 220], ['jump', 258]),
    road('Inner Ring', 'street', -1, null, false, 154, ['duck', 55], ['sweep', 106, -3], ['high', 127], ['gate', 191], ['fruit', 226], ['wall', 265, 2]),
    sprint(1, road('Bus Lane', 'street', -1, null, false, 127, ['wall', 38, 2.2], ['jump', 86], ['sweep', 120, 3], ['high', 168], ['fruit', 205], ['wall', 236, -2.3])),
    road('City Limits', 'street', 1, null, false, 96, ['fruit', 32], ['high', 47], ['sweep', 154, 3], ['jump', 206], ['sweep', 252, -3], ['gate', 296])),
  level('Under the Metro', 72, 'duck', 4, 'Duck under 4 beams', 'Read the low girders. Release Duck in the open bays.',
    ['wall', 'domino', 'zipper', 'matka', 'rainbow'],
    road('Twin Piers', 'street', -1, null, false, 148, ['duck', 56], ['duck', 107], ['gate', 196], ['duck', 244]),
    road('Service Bay', 'tunnel', 0, null, false, 74, ['gate', 28], ['jump', 127], ['duck', 206], ['duck', 263]),
    road('Raised Track', 'flyover', -1, null, false, 103, ['duck', 43], ['duck', 218], ['gate', 254]),
    road('Cable Gallery', 'tunnel', 1, 0, false, 158, ['duck', 104], ['duck', 214], ['wall', 258, -2.4]),
    sprint(0, road('Interchange', 'street', 1, null, false, 129, ['duck', 40], ['high', 96], ['duck', 162], ['gate', 200], ['high', 246])),
    road('Last Pillar', 'street', -1, null, false, 174, ['duck', 48], ['duck', 98], ['high', 147], ['duck', 222], ['gate', 252], ['duck', 294])),
  level('Auto Alley', 71, 'vehicle', 9, 'Smash 9 vehicles', 'Hit unmarked parked autos. Avoid the red X.',
    ['zipper', 'wall', 'matka', 'domino', 'rainbow'],
    road('Fare Booth', 'street', 0, null, false, 151, ['car', 31, -1], ['car', 56, -2], ['car', 83, 1], ['car', 109, 2], ['wall', 205, -2], ['car', 238, 2]),
    road('Meter Down', 'street', -1, 1, false, 97, ['wall', 42, 2.4], ['car', 75, -3], ['car', 207, 2], ['car', 232], ['car', 257, -2]),
    road('Garage Ramp', 'street', 1, null, false, 183, ['car', 49, 2], ['duck', 97], ['car', 137, -2], ['jump', 220], ['car', 264]),
    road('Double Rank', 'street', -1, null, false, 91, ['car', 30], ['car', 54, -2], ['car', 125, 2], ['wall', 163, -2.4], ['car', 203, 2], ['car', 229], ['car', 254, -2], ['high', 269]),
    sprint(1, road('Auto Stand', 'street', -1, null, false, 125, ['car', 30, -2], ['car', 56, 2], ['wall', 96, 2.2], ['car', 154, -2], ['high', 192], ['car', 228, 2], ['car', 254])),
    road('Taxi Rank', 'street', 0, 1, false, 111, ['car', 32, 2], ['car', 56], ['car', 78, -2], ['car', 214, 2], ['car', 239], ['car', 264, -2], ['gate', 305])),
  level('High Society', 71, 'shortcut', 2, 'Take 2 gold shortcuts', 'Jump over the gap or open it with an axle hit.',
    ['rainbow', 'matka', 'wall', 'zipper', 'domino'],
    road('Water Tanks', 'roof', 1, null, false, 101, ['jump', 47], ['gate', 211], ['jump', 254]),
    road('Washing Lines', 'roof', -1, null, false, 57, ['duck', 100], ['jump', 221], ['pots', 260, 2]),
    road('Courtyard', 'street', 0, 1, false, 83, ['jump', 42], ['gate', 211], ['wall', 261, 2]),
    road('Terrace Leap', 'roof', 1, null, true, 226, ['gate', 26], ['duck', 266]),
    sprint(2, road('Back Stairs', 'street', -1, null, false, 112, ['jump', 38], ['wall', 84, -2.2], ['high', 140], ['jump', 196], ['wall', 244, 2])),
    road('Skywalk', 'roof', -1, null, false, 103, ['jump', 36], ['jump', 212], ['jump', 261], ['jump', 310])),
  level('Last Exit', 72, 'axle', 2, 'Stomp 2 cart axles', 'Aim for the gold ring and Stomp in midair.',
    ['domino', 'matka', 'rainbow', 'zipper', 'wall'],
    road('Missing Span', 'flyover', 1, null, true, 215, ['gate', 24], ['wall', 254, 2.2]),
    road('Detour', 'street', -1, 0, false, 143, ['duck', 92], ['gate', 186], ['jump', 237]),
    road('Divergence', 'flyover', -1, null, true, 231, ['car', 39, 2], ['gate', 206], ['jump', 265]),
    road('Service Road', 'street', 1, null, false, 81, ['wall', 44, -2], ['jump', 133], ['high', 181], ['car', 196, -2], ['duck', 251]),
    sprint(3, road('Old Slip Road', 'street', -1, null, false, 151, ['wall', 42, 2.2], ['car', 76, -2], ['high', 122], ['jump', 180], ['car', 214, 2], ['wall', 252, -2.2])),
    road('Outer Ring', 'flyover', 1, 0, true, 301, ['gate', 18], ['duck', 211], ['wall', 258, -2], ['car', 282, 2])),

  // Highway: flying, driving the ground line, bowling and crest timing.
  level('Mustard Mile', 71, 'glide', 3, 'Glide off 3 ramps', 'Follow the petals for a high glide. Stay central for the cart.',
    ['zipper', 'matka', 'domino', 'rainbow', 'wall'],
    road('First Flight', 'slope', 1, null, true, 167, ['sweep', 39, 2.2], ['sweep', 211, 2.8], ['jump', 261]),
    road('Field Path', 'slope', -1, null, true, 229, ['jump', 36], ['gate', 148], ['duck', 190]),
    road('Windbreak', 'slope', 0, 1, false, 91, ['jump', 39], ['fruit', 216], ['duck', 265]),
    road('High Arc', 'slope', 1, null, true, 195, ['gate', 17], ['jump', 155], ['fruit', 234], ['high', 254]),
    sprint(2, road('Second Harvest', 'slope', -1, null, false, 106, ['fruit', 40], ['jump', 78], ['high', 134], ['wall', 190, 2.2], ['jump', 240])),
    road('Field Run', 'slope', -1, null, true, 256, ['fruit', 35], ['jump', 159], ['gate', 203], ['high', 228], ['jump', 298])),
  level('Horn OK', 66, 'vehicle', 6, 'Smash 6 trucks', 'Break parked trucks. Dodge the marked wrecks.',
    ['wall', 'zipper', 'domino', 'matka', 'rainbow'],
    road('Lorry Queue', 'street', 0, null, false, 125, ['car', 33, 1], ['car', 62, -1], ['car', 87, -2], ['wall', 170, 2], ['car', 206, -2], ['jump', 251]),
    road('High Load', 'truck', 1, null, true, 238, ['car', 27, -1], ['car', 209, 2], ['duck', 270]),
    road('Passing Bay', 'street', -1, 1, false, 94, ['wall', 47, -2.3], ['car', 70, 2], ['car', 203, 2], ['car', 233], ['car', 260, -2]),
    road('Tarpaulins', 'truck', -1, null, false, 58, ['car', 24, 1], ['wall', 101, 2], ['jump', 216], ['car', 260, -2]),
    sprint(2, road('Blue Diesel', 'street', 1, null, false, 128, ['car', 30, -2], ['wall', 66, 2.3], ['car', 100, -2], ['high', 156], ['car', 196, 2], ['car', 224], ['wall', 258, -2.2])),
    road('Road Train', 'truck', 1, null, false, 111, ['car', 26], ['high', 41], ['car', 63, 2], ['car', 212, 2], ['car', 238], ['car', 265, -2], ['gate', 300])),
  level('Dhaba Dash', 72, 'cascade', 2, 'Start 2 wheel combos', 'Stomp the cart axle to roll through both screens.',
    ['matka', 'domino', 'zipper', 'rainbow', 'wall'],
    road('Charpai Court', 'slope', 1, null, true, 177, ['rack', 28, -1.4], ['pots', 151, 1], ['duck', 219], ['gate', 258]),
    road('Tea Stop', 'slope', -1, 1, true, 235, ['pots', 30], ['jump', 205], ['gate', 260]),
    road('Kitchen Lane', 'street', 0, null, false, 90, ['rack', 35, -2], ['duck', 134], ['rack', 172, 2], ['wall', 241, -2.5]),
    road('Second Serve', 'slope', -1, null, true, 157, ['jump', 34], ['rack', 184, -2], ['high', 203], ['duck', 258]),
    sprint(2, road('Late Order', 'street', -1, null, false, 114, ['rack', 34, 2], ['jump', 86], ['high', 142], ['rack', 180, -2], ['wall', 240, 2.3])),
    road('Double Impact', 'slope', 1, null, true, 244, ['gate', 24], ['gate', 153], ['rack', 181, -2], ['high', 200], ['duck', 303])),
  level('Rolling Thunder', 67, 'perfect', 4, 'Land 4 perfect jumps', 'Jump before a downhill. Land on your feet, not a Stomp.',
    ['rainbow', 'wall', 'zipper', 'domino', 'matka'],
    road('First Crest', 'slope', 1, null, false, 137, ['jump', 34], ['jump', 83], ['gate', 168], ['jump', 223]),
    road('Pylon Pass', 'slope', 0, null, false, 113, ['jump', 38], ['gate', 76], ['jump', 164], ['jump', 227]),
    road('Twin Peaks', 'slope', -1, null, false, 141, ['jump', 35], ['jump', 76], ['jump', 202], ['gate', 259]),
    road('Storm Front', 'slope', 1, null, false, 171, ['jump', 34], ['duck', 104], ['jump', 214], ['jump', 263]),
    sprint(1, road('Tailwind', 'slope', -1, null, false, 116, ['jump', 36], ['jump', 86], ['high', 146], ['jump', 206], ['gate', 258])),
    road('Freefall', 'slope', 1, null, false, 149, ['jump', 34], ['jump', 94], ['jump', 195], ['jump', 274])),
  level('Toll Free', 70, 'route', 2, 'Build 2 shortcuts', 'Stomp the axle before a split to repair the gold road.',
    ['domino', 'rainbow', 'matka', 'wall', 'zipper'],
    road('Open Lane', 'flyover', -1, null, true, 229, ['gate', 27], ['gate', 205], ['wall', 264, 2.3]),
    road('Queue Jump', 'street', 0, null, false, 139, ['wall', 36, -2.4], ['duck', 87], ['wall', 190, 2], ['car', 219, -2], ['jump', 258]),
    road('Bypass', 'flyover', 1, null, true, 250, ['gate', 37], ['jump', 212]),
    road('Rain Check', 'slope', -1, 0, false, 122, ['duck', 86], ['gate', 165], ['wall', 205, -2.4], ['gate', 250], ['high', 271]),
    sprint(1, road('Contraflow', 'street', -1, null, false, 117, ['wall', 38, 2.2], ['jump', 88], ['high', 146], ['wall', 200, -2.2], ['gate', 232], ['jump', 266])),
    road('Last Toll', 'flyover', -1, null, true, 301, ['gate', 19], ['wall', 216, 2], ['wall', 269, -2])),

  // Baoli: from the rim to the pools. Only the stepped profiles auto-launch.
  level('First Rain', 68, 'well', 2, 'Clear 2 wells cleanly', 'Jump or take the wide shoulder. Stay off the rim.',
    ['zipper', 'domino', 'matka', 'rainbow', 'wall'],
    road('Upper Lip', 'water', 0, null, false, 113, ['gate', 36], ['gate', 84], ['fruit', 167], ['duck', 218]),
    road('Spout', 'water', 1, 1, false, 74, ['jump', 40], ['gate', 106], ['wall', 222, -2.3]),
    road('Wash Steps', 'water', -1, null, false, 166, ['duck', 44], ['jump', 103], ['pots', 202], ['gate', 249]),
    road('Overflow', 'water', -1, 0, false, 139, ['jump', 101], ['gate', 178], ['high', 193], ['duck', 258]),
    sprint(2, road('Lower Gallery', 'water', 1, null, false, 105, ['gate', 34], ['jump', 76], ['high', 134], ['wall', 190, 2.2], ['gate', 226], ['duck', 262])),
    road('Flood Gates', 'water', 2, null, false, 89, ['gate', 18], ['gate', 49], ['gate', 126], ['high', 141], ['gate', 276], ['gate', 305])),
  level('Three Ripples', 66, 'tide', 2, 'Land 2 tidal Stomps', 'On the third drop, Stomp the ring in the pool.',
    ['rainbow', 'zipper', 'domino', 'zipper', 'matka'],
    road('First Basin', 'water', 2, null, false, 87, ['fruit', 39], ['jump', 147], ['gate', 312]),
    road('Descending Court', 'water', -2, 0, false, 144, ['duck', 98], ['gate', 170], ['jump', 315]),
    road('Landing Stones', 'water', 0, 1, false, 96, ['jump', 49], ['gate', 202], ['duck', 259]),
    road('Echo Chamber', 'water', 2, null, false, 106, ['wall', 51, -2.5], ['jump', 156], ['duck', 320]),
    sprint(2, road('Fourth Basin', 'water', -1, null, false, 157, ['jump', 42], ['gate', 72], ['high', 130], ['wall', 184, -2.2], ['jump', 240])),
    road('Cloud Pool', 'water', -2, null, false, 127, ['gate', 46], ['jump', 89], ['gate', 166], ['tower', 281, -2], ['jump', 310])),
  level('Spillway', 65, 'gate', 8, 'Smash 8 gold gates', 'Follow the line of gates through the sluices.',
    ['wall', 'domino', 'zipper', 'wall', 'matka'],
    road('Release', 'water', 0, null, false, 150, ['gate', 30], ['gate', 58], ['gate', 84], ['gate', 106], ['duck', 205], ['gate', 247]),
    road('Side Channel', 'water', -1, 1, false, 76, ['gate', 28, -2], ['gate', 118, 1], ['gate', 204, 2], ['gate', 233], ['gate', 258, -2]),
    road('Flood Door', 'water', 2, null, false, 117, ['duck', 48], ['gate', 77], ['gate', 151, 1], ['gate', 171], ['jump', 313]),
    road('Lock House', 'water', 1, null, false, 176, ['jump', 42], ['gate', 88, 2], ['gate', 120, -2], ['high', 135], ['duck', 222], ['gate', 257]),
    sprint(1, road('Mill Race', 'water', 1, null, false, 125, ['gate', 28, 2], ['gate', 58, -2], ['jump', 98], ['high', 152], ['gate', 188], ['gate', 214, 2], ['wall', 254, -2.2])),
    road('Sluice', 'water', 2, null, false, 99, ['gate', 20, 2], ['gate', 49, -2], ['high', 64], ['gate', 142, 2], ['gate', 177, -2], ['gate', 298])),
  level('Blue Current', 68, 'combo', 5, 'Reach a 5x combo', 'Link clean moves within 4 seconds. Saves reset your chain.',
    ['matka', 'zipper', 'rainbow', 'domino', 'wall'],
    road('Inlet', 'water', 1, null, false, 132, ['gate', 25, 1], ['jump', 61], ['gate', 96, -1], ['gate', 168], ['duck', 214], ['gate', 256]),
    road('Two Channels', 'river', -1, null, false, 76, ['gate', 21], ['gate', 47], ['jump', 107], ['gate', 209], ['duck', 258]),
    road('Eddy', 'water', -1, null, false, 157, ['jump', 38], ['gate', 80], ['duck', 122], ['gate', 195], ['wall', 247, -2.2]),
    road('Confluence', 'river', 1, null, false, 104, ['duck', 53], ['gate', 82], ['gate', 217], ['jump', 259]),
    sprint(2, road('Fast Water', 'water', 1, null, false, 123, ['gate', 26], ['jump', 64], ['gate', 96], ['high', 150], ['gate', 186], ['wall', 222, 2.2], ['gate', 256])),
    road('Riptide', 'water', 0, null, false, 116, ['gate', 22], ['jump', 58], ['gate', 87], ['gate', 149], ['high', 164], ['gate', 179], ['duck', 221], ['gate', 271], ['jump', 307])),
  level('Cloudburst', 68, 'tide', 3, 'Land 3 tidal Stomps', 'Stay near the middle on the last drop; aim for gold.',
    ['domino', 'rainbow', 'zipper', 'rainbow', 'matka'],
    road('Open Shaft', 'water', 2, 1, false, 90, ['jump', 42], ['gate', 117], ['duck', 313]),
    road('Rain Gallery', 'water', -2, null, false, 141, ['duck', 42], ['wall', 86, -2], ['gate', 176], ['jump', 317]),
    road('Sluice Leap', 'river', 2, null, true, 308, ['gate', 32], ['gate', 276]),
    road('Last Descent', 'water', -2, 0, false, 116, ['gate', 85], ['jump', 165], ['duck', 326]),
    sprint(1, road('Second Flood', 'water', 2, null, false, 121, ['jump', 40], ['wall', 92, 2], ['high', 150], ['duck', 318])),
    road('High Tide', 'river', 2, null, false, 83, ['jump', 39], ['tower', 269, -3], ['tower', 269, 3], ['jump', 307])),

  // Chambal: crossing trains, tunnel clearances, freight, rooftops, viaduct.
  level('Platform One', 68, 'train', 2, 'Dodge 2 trains', 'Read the red cross and take the other track.',
    ['domino', 'zipper', 'wall', 'matka', 'rainbow'],
    road('Station Clock', 'street', 0, null, false, 154, ['train', 86, 2.3], ['gate', 188], ['duck', 246]),
    road('Opposite Platform', 'street', -1, null, false, 91, ['duck', 43], ['train', 154, -2.25], ['gate', 217], ['jump', 262]),
    road('Ticket Hall', 'street', 0, null, false, 140, ['wall', 43, 2], ['jump', 98], ['duck', 196], ['gate', 243]),
    road('Diagonal Crossing', 'street', 1, null, false, 124, ['gate', 33], ['train', 80, -2.3], ['high', 151], ['wall', 214, 2.3], ['gate', 264]),
    sprint(1, road('Express Line', 'street', 1, null, false, 127, ['wall', 40, -2.2], ['train', 98, 2.3], ['high', 156], ['jump', 206], ['wall', 256, 2.2])),
    road('Last Coach', 'street', -1, null, false, 165, ['duck', 40], ['gate', 108, 1], ['high', 138], ['gate', 209], ['train', 265, -2.4], ['gate', 305])),
  level('Signal Red', 69, 'duck', 5, 'Duck under 5 beams', 'Duck as you enter the tunnel. Watch the light wells.',
    ['wall', 'rainbow', 'domino', 'zipper', 'matka'],
    road('Signal Box', 'tunnel', 0, null, false, 146, ['duck', 50], ['duck', 104], ['duck', 206], ['gate', 258]),
    road('Vent Shafts', 'tunnel', -1, null, false, 91, ['gate', 35], ['jump', 147], ['duck', 209], ['duck', 262]),
    road('Light Wells', 'tunnel', 1, 0, false, 166, ['duck', 95], ['gate', 132], ['duck', 219], ['wall', 258, 2]),
    road('Open Cutting', 'street', 0, null, false, 106, ['jump', 47], ['gate', 145], ['duck', 184], ['jump', 237]),
    sprint(3, road('Catch Siding', 'street', -1, null, false, 122, ['jump', 40], ['high', 94], ['duck', 150], ['high', 206], ['wall', 256, 2.2])),
    road('Low Clearance', 'tunnel', 1, null, false, 128, ['duck', 38], ['jump', 87], ['duck', 168], ['duck', 214], ['jump', 264], ['duck', 311])),
  level('Parcel Express', 64, 'timber', 2, 'Stomp 2 log jams', 'Follow the wagon log through both fences. Stomp the pile.',
    ['domino', 'wall', 'zipper', 'domino', 'matka'],
    road('Gantry Yard', 'slope', 3, null, false, 119, ['tower', 36, 1.6], ['duck', 75], ['gate', 152], ['jump', 314]),
    road('Dispatch', 'street', 0, 1, false, 99, ['rack', 40, -2], ['gate', 213], ['wall', 263, 2]),
    road('Sleeper Stack', 'slope', -3, 0, false, 123, ['jump', 89], ['gate', 171, 2], ['duck', 315]),
    road('Crane Hook', 'slope', 3, null, false, 84, ['wall', 43, 2], ['jump', 144], ['gate', 288], ['jump', 325]),
    sprint(1, road('Fast Freight', 'street', -1, null, false, 105, ['rack', 32, 2], ['wall', 76, -2.2], ['high', 134], ['jump', 190], ['rack', 218, -2], ['wall', 262, 2.2])),
    road('Loading Dock', 'slope', -3, null, false, 136, ['duck', 46], ['gate', 91], ['high', 109], ['gate', 177, -2], ['gate', 286])),
  level('Track Switch', 70, 'shortcut', 3, 'Take 3 gold shortcuts', 'Watch for the missing roof. A cart Stomp fills it in.',
    ['zipper', 'domino', 'rainbow', 'wall', 'matka'],
    road('Coach Tops', 'rail', 1, null, false, 82, ['jump', 40], ['gate', 215], ['wall', 258, 2.25]),
    road('Crossover', 'rail', -1, null, false, 54, ['duck', 99], ['jump', 218], ['gate', 260]),
    road('Parcel Roofs', 'rail', 1, null, true, 244, ['gate', 37], ['duck', 210]),
    road('Passing Loop', 'rail', -1, null, false, 112, ['wall', 51, -2.5], ['duck', 212], ['gate', 250], ['high', 271]),
    sprint(1, road('Down Line', 'rail', 1, null, false, 68, ['jump', 38], ['high', 98], ['jump', 216], ['wall', 262, -2.2])),
    road('Junction', 'rail', 1, null, true, 301, ['gate', 22], ['train', 222, -2.5], ['gate', 264])),
  level('Aakhri Train', 69, 'train', 3, 'Dodge 3 trains', 'Follow the signals. Watch the track ahead as the train passes.',
    ['rainbow', 'wall', 'matka', 'domino', 'zipper'],
    road('Pursuit', 'street', 1, null, false, 163, ['train', 57, 2.25], ['train', 117, -2.25], ['jump', 213], ['gate', 251]),
    road('Ravine', 'flyover', -1, null, false, 98, ['duck', 52], ['train', 251, 2.3]),
    road('Blind Bend', 'street', -1, null, false, 172, ['jump', 42], ['train', 118, 2.3], ['duck', 211], ['gate', 263]),
    road('Overtake', 'rail', 1, null, false, 39, ['train', 94, -2.35], ['jump', 218], ['wall', 264, -2.4]),
    sprint(2, road('Last Signal', 'street', 1, null, false, 145, ['train', 60, -2.3], ['high', 118], ['jump', 172], ['train', 232, 2.3])),
    road('Terminus', 'street', -1, null, false, 129, ['jump', 38], ['train', 87, -2.3], ['duck', 179], ['train', 253, 2.25], ['gate', 303])),

  // Indore: light the shutters, rebuild the canal crossings, then hit the
  // heads of independent clay fans. Loaded stands, not scenery, earn chains.
  level('Shutters Up', 66, 'smash', 100, 'Break 100 objects', 'Smash the stands to light the street. Follow the long sweep.',
    ['zipper', 'domino', 'matka', 'rainbow', 'wall'],
    road('Silver Lane', 'market', 4, null, false, 128, ['rack', 27], ['stall', 54, -2.7], ['rack', 89, -3.3], ['gate', 158], ['stall', 183, 2.7], ['rack', 210, 3.3]),
    road('Crescent', 'market', -4, null, false, 88, ['stall', 25, 2.7], ['rack', 56, 3.3], ['duck', 129], ['rack', 159, -2.8], ['stall', 186, -3.4], ['rack', 211, -2.7], ['jump', 329]),
    road('Awning Row', 'market', 4, null, false, 151, ['rack', 28, -2.7], ['rack', 58, -3.3], ['duck', 103], ['gate', 127], ['rack', 180, 2.8], ['stall', 207, 3.4], ['duck', 330]),
    road('Two Streets', 'market', -4, null, false, 123, ['stall', 29, 2.9], ['rack', 58, 3.3], ['jump', 90], ['rack', 151, -1], ['stall', 179, -2.9], ['rack', 208, -3.4]),
    sprint(1, road('Night Shift', 'market', 4, null, false, 125, ['stall', 28, -2.8], ['rack', 58, 3.2], ['jump', 98], ['high', 152], ['rack', 178, -2.8], ['stall', 204, 3.3], ['jump', 330])),
    road('Back Alley', 'market', 4, null, false, 107, ['stall', 26, -2.8], ['high', 45], ['rack', 60, -1], ['wall', 151, -2.4], ['rack', 195, 2.8], ['stall', 228, 3.3], ['rack', 261], ['gate', 304])),
  level('Lakdi Ka Pul', 65, 'bridge', 2, 'Build & cross 2 log bridges', 'Smash the wagon on the left. Cross in the middle.',
    ['zipper', 'rainbow', 'domino', 'zipper', 'matka'],
    road('Canal Bank', 'market', -4, 2, false, 123, ['sweep', 45, -3], ['gate', 88], ['pots', 132, 2]),
    road('Warehouse', 'market', 4, 2, false, 80, ['duck', 40], ['wall', 126, 2.25], ['gate', 236, -2]),
    road('Dry Dock', 'slope', 3, null, false, 151, ['jump', 48], ['rack', 89, 2], ['gate', 177], ['duck', 326]),
    road('Quayside', 'market', 4, 2, false, 108, ['wall', 41, -2.35], ['rack', 70, 2], ['gate', 134], ['high', 149], ['tower', 241, 2.8]),
    sprint(1, road('Timber Yard', 'market', -4, null, false, 102, ['rack', 30, -2.4], ['wall', 74, 2.2], ['high', 130], ['jump', 184], ['tower', 212, -2], ['gate', 326])),
    road('The Last Plank', 'market', -4, 2, false, 94, ['gate', 25], ['jump', 59], ['duck', 152], ['gate', 195], ['high', 217], ['gate', 236, -2])),
  level('Five Pots', 65, 'chain', 8, 'Trigger 8 chain reactions', 'Hit a loaded cart at the head of each fan. The pots fall behind you.',
    ['matka', 'rainbow', 'zipper', 'domino', 'wall'],
    road('Kiln Court', 'market', 4, null, false, 90, ['fan', 36], ['gate', 66], ['fan', 128, -2], ['duck', 191]),
    road('Left to Right', 'market', -4, 1, false, 122, ['fan', 31, -2.9], ['fan', 80, 2.9], ['fan', 203, -2.8], ['jump', 332]),
    road('Cassette Lane', 'market', 4, null, false, 115, ['fan', 45, 2.8], ['wall', 87, 2.2], ['fan', 164, -2.8], ['gate', 209]),
    road('Aftershock', 'market', -4, null, false, 78, ['fan', 28, 2.9], ['high', 47], ['fan', 125, -2.9], ['fan', 175, 2.9], ['duck', 210]),
    sprint(2, road('Second Firing', 'market', -4, null, false, 145, ['fan', 30, -2.8], ['fan', 74, 2.8], ['jump', 118], ['high', 172], ['fan', 198, -2.8], ['gate', 322])),
    road('Domino Row', 'market', 4, null, false, 159, ['fan', 28, -2.8], ['fan', 75, 2.8], ['jump', 121], ['fan', 198, -2.9], ['high', 220], ['fan', 245, 2.9], ['fan', 292, -1])),
  level('Pralay', 64, 'pralay', 1, 'Trigger Pralay', 'Take a different blessing each time. All three at once set it off.',
    ['rainbow', 'wall', 'zipper', 'domino', 'matka'],
    road('Solar Square', 'market', 4, null, false, 61, ['tower', 112, -2], ['gate', 153], ['duck', 202]),
    road('Ignition', 'market', -4, null, false, 95, ['gate', 32], ['rack', 123, -2], ['stall', 149, 2], ['tower', 179, 2], ['gate', 212]),
    road('Dark Passage', 'market', -4, null, false, 182, ['duck', 42], ['jump', 93], ['wall', 138, 2.3], ['gate', 215]),
    road('Recharge', 'market', 4, null, false, 159, ['gate', 35], ['wall', 78, -2.5], ['tower', 116, 2], ['stall', 193, 1], ['high', 212]),
    sprint(1, road('Blackout', 'market', 4, null, false, 101, ['stall', 30, 2.6], ['wall', 74, -2.2], ['high', 128], ['rack', 164, -2], ['jump', 208], ['gate', 322])),
    road('Titan Square', 'market', 4, 1, false, 74, ['gate', 21], ['high', 38], ['rack', 110, 2], ['gate', 197], ['tower', 213, 2], ['tower', 216, -2], ['stall', 243, -2], ['gate', 304])),
  level('Closing Time', 64, 'damage', 1_10_00_000, 'Cause ₹1.1 crore of damage', 'Tap through every stall, then bring the hall down.',
    ['domino', 'matka', 'rainbow', 'zipper', 'wall'],
    road('First Bulb', 'market', 4, null, false, 117, ['gate', 25], ['rack', 51, 2.7], ['stall', 83, -2.7], ['jump', 148], ['gate', 178], ['rack', 205, 2.7], ['fan', 275], ['stall', 325, -2.8]),
    road('Supper Lane', 'market', -4, null, false, 88, ['fan', 27, -2.8], ['gate', 57], ['duck', 118], ['rack', 152, 2.7], ['fan', 190, -2.7], ['gate', 218], ['rack', 309, 2.7], ['gate', 343]),
    road('Lantern Bridge', 'flyover', -1, null, true, 242, ['gate', 25], ['stall', 205, -2], ['gate', 266]),
    road('Last Order', 'market', 4, null, false, 150, ['rack', 25, 2], ['high', 44], ['gate', 63], ['jump', 106], ['stall', 179, -2], ['rack', 207, 1], ['fan', 274, -2], ['stall', 325, 2]),
    sprint(1, road('Midnight Rush', 'market', 4, null, false, 123, ['fan', 28, 2.8], ['stall', 60, -2.6], ['wall', 96, 2.2], ['high', 150], ['rack', 176, 2.6], ['stall', 204, -2.6], ['gate', 320])),
    road('Night Parade', 'market', -4, 1, false, 111, ['jump', 37], ['fan', 67, 2], ['gate', 126], ['gate', 198], ['gate', 219], ['stall', 243], ['rack', 274, 2], ['duck', 312])),

  // Narmada: the river gives way to dry fossil beds and two sets of tracks.
  level('Marble Rocks', 62, 'shortcut', 3, 'Take 3 gold shortcuts', 'Find the split above the gorge. Gold is faster.',
    ['matka', 'zipper', 'rainbow', 'domino', 'wall'],
    road('Narrow Gorge', 'canyon', -1, null, false, 91, ['wall', 45, 2.4], ['gate', 208], ['jump', 253]),
    road('High Shelf', 'canyon', 1, null, false, 45, ['jump', 95], ['duck', 219], ['gate', 262]),
    road('Stone Ladder', 'slope', 1, 0, false, 148, ['jump', 98], ['wall', 191, -2.2], ['gate', 225], ['jump', 265]),
    road('Pale Edge', 'canyon', -1, null, true, 245, ['gate', 22], ['jump', 211]),
    sprint(2, road('Chalk Run', 'slope', -1, null, false, 118, ['jump', 40], ['wall', 90, 2.2], ['high', 146], ['jump', 200], ['gate', 240])),
    road('White Cliffs', 'canyon', 1, null, false, 105, ['gate', 24], ['jump', 54], ['jump', 215], ['gate', 246], ['jump', 285])),
  level('Whitewater', 62, 'tide', 2, 'Land 2 tidal Stomps', 'Cross the bridge, then Stomp on the last drop.',
    ['zipper', 'domino', 'matka', 'rainbow', 'wall'],
    road('Sandbar', 'water', -2, null, false, 119, ['sweep', 37, -3], ['duck', 73], ['gate', 148], ['jump', 313]),
    road('Reed Beds', 'river', 2, null, false, 92, ['jump', 41], ['gate', 277], ['duck', 324]),
    road('Still Reach', 'water', 1, 1, false, 105, ['duck', 46], ['gate', 203], ['jump', 249]),
    road('Cataracts', 'water', 2, null, true, 158, ['gate', 21], ['gate', 285], ['jump', 326]),
    sprint(2, road('Long Rapid', 'water', -1, null, false, 100, ['gate', 30], ['jump', 72], ['high', 128], ['wall', 184, 2.2], ['gate', 216], ['jump', 252])),
    road('Undertow', 'river', -2, null, false, 106, ['duck', 37], ['pots', 269, -2], ['gate', 286], ['gate', 312])),
  level('Stone Memory', 67, 'route', 2, 'Build 2 shortcuts', 'Aim for the axle rings between the survey decks.',
    ['wall', 'domino', 'zipper', 'matka', 'rainbow'],
    road('Survey Deck', 'canyon', 1, null, true, 229, ['pots', 33, -2], ['gate', 205], ['duck', 269]),
    road('Outcrop', 'slope', 0, null, false, 128, ['wall', 43, 2], ['jump', 86], ['duck', 175], ['gate', 208], ['jump', 250]),
    road('Dig Site', 'flyover', -1, null, true, 218, ['pots', 41], ['wall', 262, 2.4]),
    road('Nest Shelf', 'slope', -1, 1, false, 80, ['jump', 37], ['high', 107], ['gate', 122], ['duck', 222], ['pots', 255]),
    sprint(1, road('Bone Road', 'slope', -1, null, false, 118, ['wall', 40, -2], ['jump', 90], ['high', 146], ['wall', 202, 2.2], ['gate', 244])),
    road('Carved Path', 'canyon', -1, 0, true, 298, ['gate', 18], ['gate', 209], ['wall', 255, -2])),
  level('Twin Tracks', 61, 'perfect', 5, 'Land 5 perfect jumps', 'Follow the prints. Land on the slopes without a Stomp.',
    ['matka', 'domino', 'rainbow', 'zipper', 'wall'],
    road('Little Stride', 'slope', 1, null, false, 135, ['jump', 34], ['fruit', 80], ['jump', 189], ['gate', 237]),
    road('Long Stride', 'slope', 0, null, false, 120, ['jump', 35], ['jump', 85], ['gate', 163], ['jump', 219], ['duck', 266]),
    road('Two Crests', 'slope', -1, null, false, 175, ['jump', 37], ['wall', 88, -2.4], ['jump', 129], ['jump', 228]),
    road('Side by Side', 'slope', 1, 1, false, 111, ['jump', 34], ['gate', 76], ['jump', 208], ['jump', 259]),
    sprint(1, road('Catching Up', 'slope', -1, null, false, 118, ['jump', 36], ['jump', 88], ['high', 148], ['jump', 206], ['gate', 244])),
    road('Two Horizons', 'slope', 0, null, false, 143, ['jump', 34], ['duck', 95], ['jump', 210], ['jump', 266], ['gate', 310])),
  level('Akela Nahi', 66, 'damage', 1_15_00_000, 'Cause ₹1.15 crore of damage', 'Grow all the way. The rockfall is the last thing between you.',
    ['zipper', 'wall', 'domino', 'matka', 'rainbow'],
    road('Distant Light', 'river', 1, null, false, 99, ['gate', 20], ['jump', 55], ['gate', 207], ['rack', 234, 2], ['gate', 264]),
    road('Two Banks', 'slope', -1, 1, false, 117, ['jump', 35], ['gate', 70], ['duck', 91], ['gate', 204], ['jump', 251]),
    road('Signal Bridge', 'canyon', -1, null, true, 242, ['gate', 23], ['rack', 207, -2], ['gate', 268]),
    road('Last Chain', 'canyon', 1, 0, false, 111, ['gate', 78], ['jump', 214], ['rack', 236, 2], ['duck', 268]),
    sprint(1, road('Almost There', 'slope', 1, null, false, 98, ['gate', 30], ['jump', 70], ['high', 126], ['wall', 182, -2.2], ['rack', 214, 2], ['jump', 258])),
    road('The Last Leap', 'river', 2, 0, false, 91, ['gate', 19], ['duck', 118], ['gate', 283])),
]

export function segmentAt(lap: number) {
  return levels[Math.floor(lap / lapsPerLevel)]?.sections[lap % lapsPerLevel]
}
