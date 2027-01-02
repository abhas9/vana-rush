// Everyone turned into chickens. Each level adds one new idea: you meet it on the
// road first, and then face a whole crowd of it at the end.

export type Breed = 'desi' | 'saur' | 'bones'
export type Prop = 'kadhai' | 'umbrella' | 'charpai' | 'door' | 'trumpet' | 'drum' | 'lamp' | 'cap' | 'bag' | 'bat' | 'parcel' | 'auto' | 'shades'

// How they turn up.
export type Entrance = 'ring' | 'stream' | 'drop' | 'parachute' | 'rain' | 'tip' | 'rise' | 'surf' | 'parcel' | 'line' | 'hatch'
// What they do once they are there.
export type Manner = 'mob' | 'drive' | 'throw' | 'shield' | 'roll' | 'sync' | 'zap' | 'queue' | 'kabaddi' | 'beat' | 'copy' | 'cricket'
  | 'float' | 'bite' | 'pack' | 'again' | 'big'
// What they are doing when he first meets them.
export type Habit = 'stand' | 'cross' | 'ride' | 'drop' | 'parachute' | 'throw' | 'march' | 'rise' | 'line' | 'surf' | 'copy' | 'pack' | 'float' | 'stack'
export type BossKind = 'hawaldar' | 'mahamurga' | 'bada' | 'mail' | 'disco' | 'puppet'

export interface Mob {
  // For a level where he smashed about as much as most people do.
  count: number
  habit: Habit
  enter: Entrance
  manner: Manner
  props?: readonly Prop[]
  // How many of them carry one.
  share?: number
  breed?: Breed
  boss?: BossKind
}

export const mobs: readonly Mob[] = [
  // Dilli. They're just chickens.
  { count: 154, habit: 'stand', enter: 'ring', manner: 'mob' },
  { count: 202, habit: 'cross', enter: 'stream', manner: 'mob', props: ['bag'], share: .5 },
  { count: 208, habit: 'ride', enter: 'ring', manner: 'drive' },
  { count: 222, habit: 'drop', enter: 'drop', manner: 'mob' },
  { count: 196, habit: 'stand', enter: 'stream', manner: 'mob', boss: 'hawaldar' },
  // Purani Highway. They're organised.
  { count: 184, habit: 'throw', enter: 'ring', manner: 'throw' },
  { count: 228, habit: 'ride', enter: 'tip', manner: 'mob' },
  { count: 198, habit: 'march', enter: 'ring', manner: 'shield', props: ['charpai', 'kadhai'], share: 1 },
  { count: 212, habit: 'cross', enter: 'ring', manner: 'roll' },
  { count: 242, habit: 'stack', enter: 'stream', manner: 'mob', props: ['kadhai'], share: .3, boss: 'mahamurga' },
  // Baoli. They come from everywhere.
  { count: 228, habit: 'parachute', enter: 'parachute', manner: 'mob', props: ['umbrella'], share: 1 },
  { count: 242, habit: 'rise', enter: 'rise', manner: 'sync' },
  { count: 256, habit: 'surf', enter: 'surf', manner: 'mob', props: ['door'], share: 1 },
  { count: 284, habit: 'stand', enter: 'ring', manner: 'zap' },
  { count: 326, habit: 'drop', enter: 'rain', manner: 'mob', boss: 'bada' },
  // Aakhri Train. They've been studying him.
  { count: 212, habit: 'line', enter: 'line', manner: 'queue', props: ['bag'], share: .4 },
  { count: 256, habit: 'march', enter: 'ring', manner: 'kabaddi' },
  { count: 256, habit: 'cross', enter: 'parcel', manner: 'mob' },
  { count: 256, habit: 'march', enter: 'stream', manner: 'mob', boss: 'puppet' },
  { count: 298, habit: 'line', enter: 'stream', manner: 'mob', props: ['bag'], share: .3, boss: 'mail' },
  // Raat ka Bazaar. They're having a better night than you.
  { count: 284, habit: 'march', enter: 'stream', manner: 'beat', props: ['trumpet', 'lamp', 'trumpet', 'drum'], share: .6 },
  { count: 284, habit: 'copy', enter: 'ring', manner: 'copy' },
  { count: 270, habit: 'throw', enter: 'ring', manner: 'cricket', props: ['bat', 'cap'], share: .5 },
  { count: 298, habit: 'float', enter: 'rise', manner: 'float' },
  { count: 326, habit: 'march', enter: 'hatch', manner: 'beat', props: ['shades'], share: .5, boss: 'disco' },
  // Narmada. It's working.
  { count: 270, habit: 'stand', enter: 'ring', manner: 'bite', breed: 'saur' },
  { count: 284, habit: 'pack', enter: 'ring', manner: 'pack', breed: 'saur' },
  { count: 156, habit: 'rise', enter: 'rise', manner: 'again', breed: 'bones' },
  { count: 46, habit: 'stand', enter: 'ring', manner: 'big', breed: 'saur' },
  { count: 554, habit: 'stand', enter: 'ring', manner: 'mob' },
]

// The last crowd is everyone he has met, in the order he met them.
export const everyone: readonly Pick<Mob, 'enter' | 'manner' | 'props' | 'share' | 'breed'>[] = [0, 2, 7, 10, 12, 16, 20, 23, 25].map(i => mobs[i])

export const bossNames: Record<BossKind, string> = {
  hawaldar: 'Hawaldar', mahamurga: 'Mahamurga', bada: 'Bada Murga', mail: 'Murga Mail', disco: 'Disco Didi', puppet: 'Asli Dinosaur',
}

// What is different about this crowd, said once as it comes out.
export const advice: Partial<Record<Manner, string>> = {
  drive: 'Swipe the autos over', throw: 'Hit the eggs back!', shield: 'Charpais down first', roll: 'Hit the big eggs back!', zap: 'Wet feathers! Hit one, get four',
  kabaddi: 'Break the chain', queue: 'They are queueing. Politely', beat: 'Hit on the beat for double', copy: 'They copy whatever you do', cricket: 'Hit them for six!',
  float: 'No gravity tonight', bite: 'These ones bite', pack: 'They hunt in threes', again: 'Knock them down twice', big: 'Keep hitting. They are big',
}

// Radio Raasta, one line a level. Each sets up that level's joke, and from the
// fourth chapter they look after the egg as well. She never says that anything is strange.
export const bulletin: readonly (readonly [words: string, meaning: string])[] = [
  ['Yeh Radio Raasta hai. Sab theek hai.', 'This is Radio Raasta. Everything is fine.'],
  ['Metro samay par hai. Kripya dhakka na dein.', 'The metro is on time. Please do not push.'],
  ['Saare auto chal rahe hain. Meter se.', 'All autos are running. By the meter.'],
  ['Chhat par bheed na lagayein. Log gir rahe hain.', 'Please do not crowd the rooftops. People are falling off.'],
  ['Aakhri pul par thoda jam hai. Seeti ka intezaar karein.', 'There is a small jam at the last bridge. Please wait for the whistle.'],
  ['Sarson pak gayi hai. Khet mein koi nahi hai.', 'The mustard is ready. There is nobody in the field.'],
  ['Ek truck mein assi log aate hain. Humne gina hai.', 'A truck holds eighty people. We have counted.'],
  ['Dhaba khula hai. Charpai saath laayein.', 'The dhaba is open. Please bring your own charpai.'],
  ['Dhalaan par kuch na rakhein. Kuch bhi gol.', 'Leave nothing on the slope. Nothing round.'],
  ['Toll dena zaroori hai. Aaj sab ek saath denge.', 'The toll must be paid. Today we will all pay together.'],
  ['Aaj baarish hogi. Chhata lekar niklein.', 'Rain today. Please carry an umbrella.'],
  ['Baoli mein tairaki ki class shuru ho gayi hai.', 'Swimming class has begun in the stepwell.'],
  ['Jinke darwaze beh gaye the, woh wapas aa rahe hain.', 'If your door was washed away, it is on its way back.'],
  ['Bheege hon toh taar na chhuein. Hum chhoo chuke hain.', 'If you are wet, do not touch the wire. We have tried.'],
  ['Bhaari baarish hogi. Kahin kahin pankh bhi girenge.', 'Heavy rain. Feathers are likely in some areas.'],
  ['Line mein rahein. Ande ko aage jaane dein.', 'Please stay in line. Let the egg go first.'],
  ['Signal laal hai. Tab tak kabaddi chalegi.', 'The signal is red. There will be kabaddi until it changes.'],
  ['Jinka parcel hil raha hai, woh use na kholein.', 'If your parcel is moving, please do not open it.'],
  ['Ek dinosaur dekha gaya hai. Humne bhi ek bana liya hai.', 'A dinosaur has been seen. We have made one too.'],
  ['Aakhri train chal padi hai. Apne pairon par.', 'The last train has left. On its own feet.'],
  ['Aaj shaadi hai. Shor mat kijiye, koi so raha hai.', 'There is a wedding tonight. No noise, please. Someone is asleep.'],
  ['Pul par jo aap karenge, hum bhi karenge.', 'Whatever you do on the bridge, we will do too.'],
  ['Gendein khatam ho gayi hain. Ande hain. Woh wala nahi.', 'We have run out of cricket balls. There are eggs. Not that one.'],
  ['Aaj raat zameen ka khinchav band rahega.', 'There will be no gravity tonight.'],
  ['Yeh aakhri gaana hai. Iske baad ek aur hai.', 'This is the last song. There is one more after it.'],
  ['Uske daant nikal rahe hain. Mere bhi.', 'Her teeth are coming in. So are mine.'],
  ['Nadi kinare akele na jaayein. Hum jhund mein hain.', 'Do not walk by the river alone. We are in packs.'],
  ['Jo patthar mein soye the, woh uth gaye hain.', 'Those who were asleep in the rock are awake.'],
  ['Woh dahaadna seekh rahi hai. Hum bhi.', 'She is learning to roar. So are we.'],
  ['Woh bahut chhoti hai. Use daraiye mat.', 'She is very small. Please do not frighten her.'],
]
