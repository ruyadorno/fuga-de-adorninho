import { TILE } from './config';

/**
 * Every speed, height and timing window in the game. A feel change is a one-line
 * edit here. Distances are game pixels (16 to a tile), times are seconds.
 */
export const TUNING = {
  // --- running ---
  runSpeed: 6 * TILE, // 96 px/s
  sprintSpeed: 9.5 * TILE, // 152 px/s
  accel: 420, // how fast he reaches sprint speed
  decel: 260, // how fast he settles back to run speed
  sprintBurst: 0.4, // a tap on Sprint lasts this long

  // --- jumping ---
  jumpHeight: 3.5 * TILE, // a held jump
  hopHeight: 1.5 * TILE, // a tapped jump
  jumpRiseTime: 0.42, // seconds from take-off to the top of a full jump
  fallGravityScale: 1.55, // falling is faster than rising
  maxFallSpeed: 420,
  jumpMinTime: 0.07, // a release earlier than this still gives the full hop
  jumpBuffer: 0.12, // a jump pressed this early still fires on landing
  coyoteTime: 0.09, // a jump pressed this late after a ledge still counts

  // --- ducking ---
  slideMin: 0.38, // a tap on Duck slides for this long
  slideCarry: 0.5, // a slide started at sprint speed keeps it this long with nothing held
  fastFallSpeed: 380, // Duck in the air drops straight down

  // --- body ---
  bodyHalfWidth: 6,
  standHeight: 40,
  lowHeight: 18,

  // --- getting hit ---
  startLives: 5,
  clearLives: 1, // lives handed over at the end of each phase, on top of the ones kept
  hitInvulnerable: 1.5,
  hitStun: 0.22, // he staggers this long before running again
  respawnInvulnerable: 1.2,
  fallDelay: 0.9, // seconds between falling out of the world and standing at the checkpoint

  // --- camera ---
  cameraLead: 60, // Adorninho sits this far from the left edge
  cameraSprintLead: 44, // and a little further back in a sprint, to show more road
  cameraEase: 3.5, // how quickly the camera moves between the two

  // --- scoring ---
  scorePerTile: 10,
  scorePao: 100,
  scoreHibiscus: 1000,
  scoreLife: 500,
  scoreTimeBonusPerSecond: 200, // for each second under the phase's par time
  // Lives left at the end of a phase pay 1, 3, 6, 10, 15... times this (see lifeBonus in
  // src/game/sim.ts), so a clean phase is worth far more than a scraped one. Lives beyond
  // `lifeBonusMost` pay nothing more: they pile up from phase to phase, and uncapped they
  // were 85% of a clean game's score. A game
  // continued after a game over starts its score again from zero: finishing the story is
  // always possible, a place on the board has to be earned in one go.
  scoreLifeBonus: 1000,
  lifeBonusMost: 10,

  // --- obstacles and pickups ---
  wakeDistance: 15 * TILE, // obstacles start moving one view width ahead
  pickupRadius: 9,
  duckClearance: 26, // room left under anything he has to duck: a slide fits, a run does not

  // --- hints ---
  paoHint: 5.5, // seconds the first phase names the pão de queijo

  // --- simulation ---
  step: 1 / 120,
} as const;

export type Tuning = typeof TUNING;

/** The end of a phase and the ride in the office's lift: moments in seconds from the start of each. */
export const SCENE = {
  /** He tears his shirt off or celebrates, then the count-up comes; or, out of lives, the menu does. */
  end: { celebrate: 0.7, tally: 2.2, menu: 1.6 },
  /** Between one line of the count-up and the next, and before the first. */
  tallyLine: 0.42,
  tallyFirst: 0.2,
  /** Each is from when to when: he fades out and in, the doors shut, the floors count down, the view goes dark and light, the doors open. */
  lift: { out: [0, 0.2], shut: [0.1, 0.45], floors: [0.45, 1.35], dark: [1.2, 1.4], arrive: 1.45, light: [1.5, 1.7], open: [1.75, 2.1], in: [2.05, 2.25], end: 2.3 },
} as const;

/** The obstacles of Scenario 1 that move. Speeds are toward him, in pixels a second. */
export const CITY = {
  chairSpeed: 36,
  coworkerSpeed: 18,
  dogSpeed: 60,
  ballSpeed: 70,
  /**
   * Doors that shut as he comes: how far ahead he sets them off, seconds from open to shut, how
   * far beyond them he is past, and how much of the way they open again each second.
   */
  gate: { trigger: 150, closeTime: 1.2, past: 6, reopen: 2.5 },
} as const;

/**
 * How every boss fight is put together. A round ends with the opening, the one moment the
 * boss can be hit. Before it comes an attack that can only be lived through, a stretch of
 * level to cross, or both. `form` is which of the attack's two forms (the one that teaches
 * it, then the hard one) and which of the fight's two stretches.
 */
export const FIGHT = {
  rounds: [
    [{ kind: 'attack', form: 0 }, { kind: 'opening', form: 0 }],
    [{ kind: 'stretch', form: 0 }, { kind: 'opening', form: 1 }],
    [{ kind: 'attack', form: 1 }, { kind: 'stretch', form: 1 }, { kind: 'opening', form: 2 }],
  ],
} as const;

/** The helicopter boss of Scenario 1: what it drops, how fast, and how long the claw stays stuck. */
export const BOSS = {
  hp: 3,
  /** How far ahead of Adorninho thrown things and the claw come down. */
  ahead: 165,
  /** How far ahead of him the helicopter's winch hovers, and how high over the street. Its tail must stay in the view. */
  hover: 128,
  hoverUp: 120,
  /** Adorninho sits further left in this fight, to leave room for the helicopter. */
  cameraLead: 40,
  /** How fast thrown things travel toward him, on top of his own running. */
  throwSpeed: 46,
  /** Seconds a thrown thing takes to come down to its lane. */
  throwDrop: 0.42,
  intro: 2.6,
  clawDrop: 0.65,
  clawStuck: 2.6,
  /** Seconds the helicopter reels after an opening that hit, and after a missed one. */
  reel: 1.8,
  reelMiss: 1.08,
  /** What is thrown in each round, and the seconds between throws. */
  rounds: [
    { throws: ['tyre', 'spanner', 'tyre'], gap: 1.45 },
    { throws: ['spanner', 'tyre', 'tyre', 'spanner'], gap: 1.15 },
    { throws: ['tyre', 'spanner', 'tyre', 'spanner', 'spanner', 'tyre'], gap: 0.95 },
  ],
  /**
   * How high the tyre bounces off the street, and how high over it the spanner flies: a slide
   * fits under it, a run does not. This is the first fight, so the tyre bounces half as high
   * as on the road and hurts a little further in: a tapped jump has 124 ms to clear it, and
   * one held for a tenth of a second has 206.
   */
  tyreBounce: 2,
  spannerUp: TUNING.duckClearance + 2,
  /** How far in from its picture's edges each of them hurts. */
  inset: { tyre: 3, spanner: 2 },
  /** What he bounces off the claw with, as a part of a jump. */
  bounce: 0.8,
  /** Seconds before the first throw of an opening. */
  firstThrow: 0.5,
  /** How wide and tall what comes down is: the tyre and the spanner are the ones of the road. */
  size: { tyre: [16, 16], spanner: [18, 9], claw: [32, 30] },
  /** The claw's sides hurt: this far in from each side, and from this far below its top. */
  clawHurt: { inset: 6, below: 14 },
  /** A landing on the claw counts from this far above its top to this far below, and this far beyond each side. */
  clawLanding: { above: 3, below: 13, side: 4 },
  /** Game pixels of shuffled street behind the fight: five minutes of running before it settles into one place. */
  streetLength: 30_000,
  scoreOpening: 2000,
  /**
   * The rasante: the helicopter itself sweeps the street. Low, nose down, its skids pass at
   * head height (slide). High, with a hook on a chain dragging along the pavement (jump).
   */
  rasante: {
    /** Seconds it shows where it will pass before it comes, in the form that teaches and in the hard one. */
    tell: [1.0, 0.8],
    /** How fast it closes on him, in pixels a second, whatever his own speed. */
    speed: [300, 350],
    /** Where it waits ahead of him for the tell, and how far the other side of him a pass ends. */
    from: 150,
    past: 130,
    /** Seconds to climb back over him to the front, and how high over the street the winch goes on the way. */
    back: 1.0,
    backUp: 176,
    /** The winch's height over the street on a low pass (the skids hang 8 under it) and on a high one. */
    lowUp: 34,
    highUp: 112,
    /** What hurts on a low pass: this far behind the winch, this far ahead of it, and this high from the skids up. */
    body: [30, 34, 58],
    /** The hook: how wide and tall it is, and how far behind the winch it drags. */
    hook: [14, 14],
    hookTrail: 10,
    /** The passes of each form, in order: where from, and at which height. */
    passes: [
      [
        { from: 'ahead', low: true },
        { from: 'ahead', low: false },
      ],
      [
        { from: 'ahead', low: true },
        { from: 'ahead', low: false },
        { from: 'behind', low: true },
      ],
    ],
  },
  /** A stretch of street is laid this far ahead of him, out of the view, when its turn comes. */
  stretchLead: 210,
  /**
   * Every press of a stretch can come this many milliseconds early or late, taken together, and
   * still work. The sprint and jump over a vendor table is the tightest thing act 1 has, at 184.
   */
  stretchWindow: 180,
} as const;

/** The road of Scenario 2: two lanes of moving traffic, and a view that keeps a pace. */
export const ROAD = {
  /** The far lane is drawn this much higher, and its roofs are this much higher with it. */
  farLane: 16,
  /** Adorninho sits this far from the left edge while he keeps up with the traffic. */
  cameraLead: 72,
  /** Brake lights come on this long before a vehicle starts to slow. */
  brakeWarning: 0.5,
  /** How hard a motoboy pulls away once he has had enough of a passenger, in pixels a second each second. */
  riderAway: 520,
  /** How fast the road sweeps him back once he has fallen on to it. */
  sweptBack: 260,
  /** A fast vehicle coming up from behind flashes its lights at the left edge from this far out of the view. */
  overtakeCue: 170,
  /**
   * A mattress throws him this many times as high as a full jump: on a plain landing, and
   * after a dive, as a hammock does. From the Kombi in the far lane the dive takes his head
   * to 6 pixels under the top of the view: any more and he leaves it.
   */
  mattressBounce: 1.5,
  mattressDive: 2,
  /** A vehicle about to leave the road blinks its indicator this long before it goes. */
  exitWarning: 2.6,
  /** Leaving takes this long: it slides off toward the verge, this many pixels down the view, and drops behind. */
  exitTime: 1.2,
  exitDrop: 76,
  exitBack: 50,
  /** Something that crosses the whole road (a footbridge) is announced this long before it arrives. */
  landWarning: 1.4,
  /** Room under a footbridge, above the road of each lane: a slide on a lorry fits, standing does not. */
  bridgeClearance: 106,
  /** A lapwing hangs over its spot this long, then takes this long to come down on it, and sits this long. */
  queroHover: 1.2,
  queroDive: 0.3,
  queroSit: 0.6,
  /** How high over its spot it hangs, and how fast it goes up and away afterwards. */
  queroUp: 62,
  queroLeave: { up: 130, on: 90 },
  /** What crosses the whole road stays in play from this long before its warning to this long after it. */
  crossing: { before: 0.4, after: 1.5 },
  /**
   * What flies back along a roof. `up` is how high its underside is above the roof, `swing` and
   * `bounce` how far it goes up from there, `freq` how fast, `v` its speed along the roof (below
   * zero is toward him) and `life` the seconds it is in play.
   */
  flyers: {
    owl: { up: 27, swing: 1.5, freq: 3, v: -64, life: 8 },
    bat: { up: 21, swing: 8, freq: 4.2, v: -58, life: 8 },
    tyre: { up: 0, bounce: 4, freq: 6, v: -72, life: 8 },
    can: { up: 0, bounce: 4, freq: 9, v: -90, life: 6 },
    bag: { up: 27, swing: 2.5, freq: 2.2, v: -34, life: 12 },
    pizza: { up: 0, v: -120, life: 4 },
    spanner: { up: 28, v: -150, life: 4 },
  },
} as const;

/**
 * The lorry boss of Scenario 2. He drives in the near lane, just ahead. A line of coaches
 * in the far lane is the floor: their roofs are a little higher than his box, and the cap
 * of his exhaust stack stands a little higher than their roofs.
 */
export const TRUCK = {
  hp: 3,
  /** Both lanes against the average of the traffic. He runs forward along roofs that fall back, so the view creeps ahead. */
  laneSpeed: -56,
  /** Road between one coach and the next. */
  coachGap: 6,
  /** How many coaches the line has: enough for ten minutes without a fall. */
  coaches: 300,
  /** The coach he starts on, with a few behind it for the view. */
  startCoach: 3,
  pace: 30,
  /** How fast the land goes by, for the scenery. */
  roadSpeed: 480,
  /** He sits further left in this fight, to leave room for the lorry. */
  cameraLead: 34,
  /** How far ahead of him the lorry's tail keeps while he throws, and how stiffly it keeps it. */
  ahead: 50,
  follow: 5,
  intro: 2.4,
  /** After a fall the fight picks up again this soon. */
  again: 1.2,
  /** When it brakes it falls back past him this fast, until its cap is this far behind him. Then it gives up. */
  drift: 54,
  giveUp: 46,
  /** Where on a coach roof the cap should come level with him, from the start of the roof: he needs roof to jump from. */
  capMeets: [64, 104],
  /** How fast it pulls ahead again, after a hit or a miss. */
  recover: 96,
  /** Seconds it reels after a hit before it throws again. */
  reel: 1.8,
  /** A hit throws him up this hard, as a share of a full jump's take-off, and he comes down on a coach roof with this much room. */
  bounce: 0.8,
  landRoom: [18, 30],
  /** Where thrown things leave his hand: from the lorry's tail, and above the near lane's road. */
  hand: [126, 82],
  /** Seconds a thrown thing takes to reach the height it flies at. It cannot hurt on the way. */
  throwRise: 0.32,
  /** How high a tyre bounces off the roofs, and how high over them a spanner flies: a slide fits under it, a run does not. */
  tyreBounce: 4,
  spannerUp: 28,
  /** Where on a coach roof a thrown thing may reach him, from the start of the roof: never at a gap, where he has to jump. */
  meets: { tyre: [34, 70], spanner: [26, 100] },
  /** What is thrown in each round, the least seconds between throws, and how fast it comes back along the roofs. */
  rounds: [
    { throws: ['tyre', 'spanner', 'tyre'], gap: 1.3, speed: 72 },
    { throws: ['spanner', 'tyre', 'spanner', 'tyre'], gap: 1.1, speed: 92 },
    { throws: ['tyre', 'spanner', 'spanner', 'tyre', 'spanner'], gap: 0.62, speed: 112 },
  ],
  /**
   * The fechada: he pulls up beside the next coach, leans on it and holds it back, and a
   * hole opens at the end of it as the line ahead goes on. A coach gap is 32 pixels; this
   * much wider, a held jump at a run never clears it, and one at a sprint has 250 ms.
   */
  shove: {
    widen: 52,
    /** Seconds the hole takes to open. */
    surge: 0.5,
    /** How many holes, one coach apart, in each form. */
    gaps: [1, 2],
    /** Where his tail is from the tail of the coach he holds: his nose stops short of the end of its roof. */
    pin: 8,
    /** How far up the view the lorry leans on it, and how fast. */
    lean: 7,
    leanSpeed: 28,
  },
  /** The plaza's sign goes by this long after he is on the first vehicle of its stretch. */
  tollSign: 0.5,
  /** In a stretch he keeps this far ahead, out of sight, and the piece is put where coaches this far ahead were. */
  hide: 330,
  layAhead: 226,
  /** The shortest press of a stretch, in milliseconds. */
  stretchWindow: 180,
  /** How hard it can change its speed, in pixels a second each second, and how far from his own pace it goes to keep its place. */
  pull: 420,
  slower: 160,
  faster: 180,
  /** Once beaten it loses this much speed each second, down to this far under the lane's, and slides this far toward the verge, this fast. */
  stall: 90,
  stallMost: 220,
  pullOver: 14,
  pullOverSpeed: 16,
  scoreOpening: 2000,
} as const;

/**
 * The forest of Scenario 3: what the dive (Duck in the air) does there, and the vines.
 */
/** The jaguar boss of Scenario 3: the boss rides her and leads her with a steak on a fishing rod. */
export const JAGUAR = {
  hp: 3,
  intro: 2.4,
  /** How far behind Adorninho she stalks, and how far ahead of him she comes down on the steak. */
  behind: 74,
  ahead: 92,
  /** He sits further right in this fight, so that she shows behind him. */
  cameraLead: 100,
  /** And further still while the boss talks before the fight, so that all of her and of him are in the view. */
  talkLead: 136,
  /** How far the trail of the fight goes on: a quarter of an hour of running. */
  trailLength: 96_000,
  /** Seconds: he points the rod at a floor, the steak swings out to it, she leaps. */
  point: 0.9,
  cast: 0.5,
  leap: 0.85,
  /** How high over the higher of the two floors her leap goes. */
  leapHeight: 96,
  /** The arena repeats: a low bough and a high bough every this many pixels. A round starts at the same place of it each time. */
  period: 320,
  lowAt: 230,
  highAt: 286,
  /**
   * The opening goes by where Adorninho is, not by the clock, so a sprint does not spoil it:
   * the boss points for this much of his way, the steak hangs for this much, and her leap
   * lasts this much. She comes down this far ahead of him, at a set place, and stays there
   * with the steak.
   */
  open: {
    point: 86,
    cast: 48,
    leap: 82,
    ahead: 150,
    /** While she leaps and while she eats, the view shows more of what is ahead. */
    lead: 60,
    /** Her seat in the period, on the trail: under the far end of the long low bough. */
    seat: 356,
    /** He is this far past her when the opening is given up as missed. */
    past: 110,
    /**
     * The round on the boughs gets boughs of its own, laid ahead out of the view: a hammock
     * on the trail, a long low run for her, and a long high run for him. The boss points
     * 88 pixels before the hammock, and a dived bounce off it goes straight up to the high
     * run; a jump on to the low run and another from there get up as well. All from the hammock.
     */
    rig: {
      low: [
        ['bough-112', 50],
        ['bough-112', 162],
        ['bough-112', 274],
      ],
      high: [
        ['bough-112', 56],
        ['bough-112', 168],
        ['bough-24', 280],
      ],
      seat: 278,
      length: 400,
    },
  },
  /** The two floors of boughs, above the trail, and how high a hammock hangs over it. */
  low: 44,
  high: 88,
  hammock: 12,
  /** Her and the rider as the rules see them, around the seat and above her feet. The rider's top is `under` the helmet's. */
  body: { back: 40, front: 38, h: 30 },
  rider: { back: 7, front: 11, under: 7 },
  /** How quickly she settles behind him and comes down to the trail, while she stalks and while she bucks. */
  settle: { stalk: [6, 8], reel: [2.5, 5] },
  /** The helmet's top above her feet, and half its width. Only a dive on it counts. */
  helmet: 72,
  helmetHalf: 10,
  /** Where the helmet is ahead of the seat. */
  helmetAhead: 4,
  /** He is thrown this high off the helmet, as a part of a jump. */
  bounce: 0.85,
  /** Seconds she bucks after a hit, and before the same round again after a miss. */
  reel: 1.8,
  again: 1.0,
  scoreHit: 1500,
  /** Each round: the floor the steak goes to (0 the trail, 1 the low boughs), and whether the rod first points at the other floor. */
  rounds: [
    { floor: 0, feint: false },
    { floor: 1, feint: false },
    { floor: 0, feint: true },
  ],
  /**
   * The bote: with the boss lying flat on her neck she charges along one floor, and whoever is
   * on that floor is run down. From behind she comes along the trail, and in the hard form she
   * turns in the trees and comes back along the low boughs, then along the trail once more.
   * The last charge of a bote is always one back from ahead, along the trail under the next
   * low bough, so she ends behind him, where the opening wants her.
   */
  bote: {
    /** Seconds she shows the floor she will run before she runs it, in each form. Never under 0.8. */
    tell: [1.0, 0.8],
    /** How fast she closes on him, in each form. */
    speed: [220, 240],
    /** How far from him she is out of the view, on either side. */
    out: 200,
    /** Seconds she takes to turn in the trees, and to come down behind him after the river. */
    turn: 0.15,
    drop: 0.7,
    /** How high she and the boss are as the rules see them, lying flat: under the low boughs. */
    flat: 40,
    /** Where in the arena's period the first charge reaches him, if he only runs: on the long low bough. */
    meets: 284,
    /**
     * The floors she runs in each form, and from which side. A charge with `meets` waits in
     * the trees until it will reach him at that place, counted from the period of the first:
     * on the long low bough of a later period.
     */
    charges: [
      [
        { floor: 0, from: 'behind' },
        { floor: 0, from: 'ahead', meets: 604 },
      ],
      [
        { floor: 0, from: 'behind' },
        { floor: 1, from: 'ahead' },
        { floor: 0, from: 'behind' },
        { floor: 0, from: 'ahead', meets: 924 },
      ],
    ],
    /** For the hard form the short low bough of that period is taken away, and rotten boughs go from there on: where each starts. */
    rotten: [342, 406, 470],
    /** A short bough joins the last of them to the long bough of the next period. */
    bridge: 526,
  },
  /** A stretch is laid this far ahead of him, and the boughs of the arena are cleared from this far ahead: both out of the view. */
  stretchLead: 190,
  viewAhead: 150,
  /** A fall in the river puts him back this far before the bank. */
  bankBack: 70,
  /** While he crosses the river she is up in the trees. Seconds she takes to leap up there. */
  away: 0.6,
  /**
   * The chase: she runs him down along the trail. Her speed is between his run and his sprint.
   * She starts this far behind him and never falls further back. After she, or a root, has
   * hurt him she drops back and gives him this long.
   */
  chase: { speed: 132, far: 100, rest: 1.7 },
  /** Every press of a stretch works for at least this many milliseconds, early and late together: the river, and the chase. */
  stretchWindow: [150, 130],
} as const;

export const JUNGLE = {
  /** A hammock throws him this many times as high as a full jump: on a plain landing, and after a dive. */
  hammockBounce: 1,
  hammockDive: 1.5,
  /** A vine waits hooked back at this angle from straight down, in degrees, and swings as far the other way. */
  vineSwing: 38,
  /** Seconds for a whole swing, there and back. */
  vinePeriod: 2.1,
  /** He takes a vine when his hands come this close to its knot. */
  vineGrab: 13,
  /** Where his hands are while he hangs: this far above his feet, and this far ahead of them. */
  vineHands: 30,
  vineReach: 4,
  /** Letting go on the back swing still carries him forward at least this fast. */
  vineMinSpeed: 40,
  /** Letting go of a vine with Jump is a small jump of its own: this much speed upward on top of the swing's. */
  vineKick: 110,
  /** How quickly a vine he has left comes to rest: its swing halves about every this many seconds. */
  vineSettle: 1.4,
  /** Seconds a line of advice stays up (a level asks for one with a mark named "hint:dive"). */
  hint: 2.4,
  /** A caiman holds this long under him, stays under this long, and is back. */
  caimanHold: 0.5,
  caimanUnder: 1.6,
} as const;

/** The beach of Scenario 4. A parasol and an inner tube are the forest's hammock, and an air mattress its caiman. */
export const BEACH = {
  /** The ice lolly cart is pushed toward him at this speed, pixels a second. */
  cartSpeed: 20,
  /** The ghost crab: seconds out of its burrow and seconds in it, and how far it scuttles from the burrow and back. */
  crabOut: 1.1,
  crabIn: 0.9,
  crabReach: 26,
  /** A coconut lets go when he is this far from where it lands, and takes this long to fall: its shadow is the warning. */
  cocoTrigger: 78,
  cocoFall: 0.9,
  /** How high up the palm it hangs, above the sand. */
  cocoHeight: 100,
  /** A gap in the sand narrower than this is a hole a child dug. Anything wider is the tide. */
  holeMax: 58,
  /**
   * Behind a high tide the beach is deserted. An island shorter than this, with water on both
   * sides, does not bring the people back.
   */
  quietJoin: 400,
  /** Whoever is out on the sea goes and comes back over this many pixels of running. */
  quietRamp: 300,
} as const;

/**
 * The final boss, at the end of Scenario 4: the boss on an excavator, with nine lives in three
 * phases. The machine as it is, the machine gone wrong (red, and everything sooner), and a
 * small one that drives out of it and runs in his lane.
 */
export const DIGGER = {
  hp: 9,
  /**
   * Three rounds to a phase, each ending with the opening: an attack; a stretch of beach and
   * then an attack, because the opening never comes straight after obstacles; another attack.
   * A phase has three attacks (form 0 the one that teaches, 1 the hard one, 2 the variation:
   * the ball on its chain in the first two phases, what the small machine throws in the
   * third), and a won fight shows all three. A stretch's form is the phase: the second
   * phase's is always the one over the water, however often that round is played.
   */
  rounds: [0, 1, 2].flatMap((phase) => [
    [{ kind: 'attack', form: 0 }, { kind: 'opening', form: phase * 3 }],
    [{ kind: 'stretch', form: phase }, { kind: 'attack', form: 2 }, { kind: 'opening', form: phase * 3 + 1 }],
    [{ kind: 'attack', form: 1 }, { kind: 'opening', form: phase * 3 + 2 }],
  ]) as ReadonlyArray<ReadonlyArray<{ kind: 'attack' | 'stretch' | 'opening'; form: number }>>,
  /**
   * After a missed opening, by phase: what comes before the opening is offered again. One
   * entry to a miss, in this order and round again, and never with the attack he has just
   * been through. An entry is an attack, or a stretch (3, 4 and 5, the short dry ones) and
   * then an attack: it always ends with an attack.
   */
  after: [
    [[['attack', 1]], [['stretch', 3], ['attack', 2]], [['attack', 0]], [['stretch', 4], ['attack', 1]], [['attack', 2]], [['stretch', 5], ['attack', 0]]],
    [[['attack', 2]], [['stretch', 4], ['attack', 0]], [['attack', 1]], [['stretch', 5], ['attack', 2]], [['attack', 0]], [['stretch', 3], ['attack', 1]]],
    [[['attack', 1]], [['stretch', 5], ['attack', 2]], [['attack', 0]], [['stretch', 3], ['attack', 1]], [['attack', 2]], [['stretch', 4], ['attack', 0]]],
  ] as ReadonlyArray<ReadonlyArray<ReadonlyArray<readonly ['attack' | 'stretch', number]>>>,
  /** He sits further left in this fight, to leave room for the machine ahead of him. */
  cameraLead: 40,
  intro: 2.4,
  /** How far the sand of the fight goes on. */
  length: 200_000,
  /** How far ahead of him the cab of the big machine drives, and where the small one waits out of the view. */
  ahead: 150,
  hidden: 280,
  /** How fast, over his own speed, a machine drives to where it keeps ahead of him (the ball, the throws). */
  keep: 200,
  /** How far ahead of him the view ends, and how far ahead a stretch is laid. */
  viewAhead: 205,
  stretchLead: 250,
  /** A fall in the water of a stretch puts him back this far beyond the stretch; a fall in a hole, this far beyond the hole. */
  bankBack: 60,
  holeOn: 34,
  /** Seconds: the machine shakes its bucket free after a hit, waits before trying an opening again, and changes between phases. */
  reel: 1.5,
  again: 0.9,
  change: 2.6,
  /** How high the hard hat throws him, as a part of a jump, and what a hit is worth. */
  bounce: 0.8,
  scoreHit: 500,
  /** He has gone by the opening when he is this far beyond the hat. */
  past: 46,
  /**
   * The bucket stuck in the sand hurts whoever runs into it: all of it but `inset` pixels at
   * each side and the top `below` pixels, so that his feet on its back are clear of it.
   */
  bucket: { inset: 2, below: 5 },
  /**
   * Em pane, the exhaust coughs dark smoke: two puffs close together every `every` seconds,
   * `gap` apart. A puff lives `life` seconds, rises at `rise` pixels a second and trails behind
   * the machine at `back`, a little more and a little less (`sway`) for one puff and the next. It
   * is full grown at `grown` of its life and fades over the last `fade` of it. What is left of the
   * machine once the small one has driven out of it smokes too, at `wreck` times the pace.
   */
  smoke: { every: 0.46, gap: 0.12, life: 1.3, rise: 27, back: 20, sway: 6, grown: 0.62, fade: 0.45, wreck: 0.5 },
  /**
   * The opening of each phase. The bucket is shown for `tell` seconds (and `feint` more, when
   * it stops halfway to fool him) and comes down `ahead` of where he will be by then. It stays
   * `stuck` seconds. `step` is its back as he can stand on it: from the cab's seat, its width,
   * its height. `hat` is the top of the hard hat above the sand, `half` half its width.
   */
  open: [
    { tell: 0.9, feint: 0, ahead: 112, stuck: 2.5, hat: 72, half: 9, step: [-58, 21, 26] },
    { tell: 0.9, feint: 0.5, ahead: 100, stuck: 1.6, hat: 72, half: 9, step: [-58, 21, 26] },
    { tell: 0.9, feint: 0, ahead: 126, stuck: 2.5, hat: 50, half: 9, step: [-45, 13, 13] },
  ],
  /**
   * A caçamba: the bucket bites a hole out of the lane. The mark shows the place `tell`
   * seconds before, `ahead` of where he will be by then. `reach` is from the cab's seat to the
   * middle of the bite, `box` how high the bucket hurts while it bites, for `bite` seconds.
   * `forms` are the moments of the bites, in seconds from the start: one at a time, then in
   * pairs with `pair` pixels of sand left between the two holes.
   */
  strike: { tell: 0.9, ahead: 40, hole: 50, reach: 103, bite: 0.18, box: 44, pair: 44, after: 1.3, forms: [[1.5, 3.2, 4.9], [1.5, 2.05, 4.1, 4.65, 6.7, 7.25]] },
  /**
   * O rompedor: a hammer on the arm. Every blow sends a wave of sand along the lane at him.
   * `reach` is from the seat to the hammer's point, `speed` how fast the wave travels.
   */
  hammer: { tell: 0.8, first: 1.3, every: 1.05, blows: 5, reach: 80, speed: 20, wave: [30, 14], after: 1.4 },
  /**
   * What passes through his lane: the big machine's arm (a varredura), the small machine
   * itself (a investida) and its arm as it spins (o pião). A mark at the edge it comes from
   * shows the height for `tell` seconds: low is jumped, high is slid under. `speed` is along
   * the sand from ahead, and from behind. `low` and `high` are the boxes that hurt.
   */
  pass: {
    tell: 0.9,
    gap: 0.5,
    after: 0.8,
    /** `reach` is from the big machine's seat to the middle of its bucket held out, `body` how far the machine goes on behind its seat. */
    arm: { speed: [150, 300], low: [40, 22], high: [40, 44], reach: 110, body: 100 },
    mini: { speed: [170, 290], low: [44, 28], high: [44, 28] },
    spin: { speed: [190, 310], low: [46, 20], high: [46, 44] },
    /** By phase and form: what passes, in order. Form 2 of the first two phases is the ball; phase 0 has no other. */
    forms: [
      [[], [], [['ball', 'ahead', 'low'], ['ball', 'behind', 'low'], ['ball', 'ahead', 'high'], ['ball', 'behind', 'high']]],
      [
        [],
        [['arm', 'ahead', 'low'], ['arm', 'behind', 'high'], ['arm', 'ahead', 'high'], ['arm', 'behind', 'low']],
        [['ball', 'ahead', 'high'], ['ball', 'behind', 'low'], ['ball', 'ahead', 'low'], ['ball', 'behind', 'high'], ['ball', 'ahead', 'low'], ['ball', 'behind', 'low']],
      ],
      [
        [['mini', 'ahead', 'low'], ['mini', 'behind', 'low'], ['mini', 'ahead', 'low'], ['mini', 'behind', 'low']],
        [['spin', 'ahead', 'high'], ['spin', 'behind', 'low'], ['spin', 'ahead', 'low'], ['spin', 'behind', 'high']],
      ],
    ] as ReadonlyArray<ReadonlyArray<ReadonlyArray<readonly [string, string, string]>>>,
  },
  /**
   * A bola: a ball on a chain made fast to the top of the machine's body at the back, thrown
   * out through his lane and hauled back in from behind him. Low it skims the sand (jump),
   * high it comes at his head (slide). While it is shown the machine keeps `ahead` of him,
   * near enough for its back to be in the view, with the ball hanging from `anchor` (behind
   * its seat, and above the sand) at the height it will fly at. `speed` is out and back, by phase.
   */
  ball: { ahead: 96, anchor: [78, 67], speed: [[150, 250], [185, 290]], low: [22, 22], high: [22, 26] },
  /**
   * O arremesso: the small machine keeps `ahead` of him and its driver throws what the lorry's
   * driver threw: a tyre that bounces along the sand (jump) and a spanner at his head (slide).
   * A thing leaves the cab `hand` before the seat and above the sand, takes `rise` seconds to
   * come down to where it flies (it cannot hurt on the way), and travels at `speed`.
   */
  throw: {
    ahead: 184,
    hand: [8, 40],
    rise: 0.3,
    speed: 30,
    first: 1.1,
    gap: 1.15,
    after: 2.2,
    tyre: [16, 16],
    tyreBounce: 4,
    spanner: [18, 9],
    forms: [['tyre', 'spanner', 'tyre', 'tyre', 'spanner', 'spanner', 'tyre']],
  },
  /** The shortest a press may be in each stretch, in milliseconds: the three of the phases, then the short ones. */
  stretchWindow: [130, 130, 120, 130, 130, 130],
} as const;

/**
 * How far past its edge an action button still hears a finger, so that a thumb landing a little
 * off still presses. In the frame's design pixels (1080 across an upright phone, so 60 is about
 * 4 mm there, and the leather beside the row): `src/styles/frame.css` has the buttons themselves.
 * The gap between two buttons is 36, so it is shared between them. Up is short, because the
 * sound, pause and options buttons sit 42 above the row.
 */
export const TOUCH = { reach: { up: 20, side: 60, down: 60 } } as const;

/**
 * The browser lets the sound start only once the first press is over, so the sound of that press
 * is kept and played when it does. `keep` is how old it may be by then, in milliseconds: longer
 * than a tap and the moment a phone takes to start its sound, and short enough to still belong
 * to the press. `patience` is how long after a press asked for it the sound may still be starting:
 * past that it is stuck, as an iPhone back from another app can leave it, and the next press makes
 * it anew.
 */
export const SOUND = { keep: 500, patience: 1500 } as const;

/** The splash he makes when he falls into water: how long it lasts, in seconds. */
export const SPLASH = { seconds: 0.56 };

/** What the stickers of the album ask for, where it is a number. */
export const STICKER = {
  /**
   * "Early for once": the most seconds a phase that is not a fight may take beyond its own fast
   * time (`Level.fastTime`: its written way, or a sprint from end to end in the office and the
   * city). So every phase can give it, to a run that keeps going: a hit costs a quarter of a
   * second and a fall most of this, and in the office and the city it takes a sprint nearly all
   * the way, where a run without one is over twenty seconds behind.
   */
  early: 5,
  /** "Half a million": points in one run. A game with no life lost passes it at the end of the forest's second phase. */
  figures: 500000,
  /** "Rotten luck": the most seconds between breaking the bough and taking the flower under it. */
  rottenWindow: 2.5,
  /** Seconds a new sticker stays in the corner of the view. */
  toast: 2.6,
} as const;

/**
 * The talk before a boss fight (src/game/talk.ts, `STR.talk`): the boss and Adorninho say a few
 * things to each other in a box at the top of the view, and then the fight begins. Seconds, and letters.
 */
export const TALK = {
  /** A talk is this many messages, no fewer and no more. */
  messages: [3, 5],
  /** A message is at most this many lines of this many letters: the room beside a face in the box. */
  rows: 3,
  columns: 23,
  /** Seconds of the phase before the first word: by then the boss is in the view. */
  enter: 0.9,
  /** Letters typed a second. */
  letters: 30,
  /** How long a message stays once it is all there, if nobody presses anything: so long, and so much more for each letter of it. */
  rest: 1.3,
  restPerLetter: 0.04,
  /** Between the last word and the fight's first move. */
  beat: 0.5,
  /** While somebody speaks, his mouth opens and shuts this many times a second. */
  mouth: 7,
} as const;

/** The title's TIPS, where Adorninho shows each move by himself (src/scenes/TipsScene.ts). Seconds, and game pixels. */
export const TIP = {
  /** A small button stays lit this long after its press is over: a tap lasts one step of the rules. */
  glow: 0.16,
  /** A tip comes out of the dark in this long, and goes back into it over this much ground before its end. */
  fadeIn: 0.25,
  fadeOut: 30,
  /** EXTRA LIFE! stays up this long. */
  toast: 1.2,
  /** A tip that has not reached its end by now is started again. */
  longest: 20,
} as const;

/** Values worked out from the ones above. */
export function derived(t: Tuning = TUNING): { gravity: number; jumpSpeed: number; jumpCutSpeed: number } {
  const gravity = (2 * t.jumpHeight) / (t.jumpRiseTime * t.jumpRiseTime);
  const jumpSpeed = gravity * t.jumpRiseTime;
  // Height already gained when the earliest cut can happen.
  const early = jumpSpeed * t.jumpMinTime - 0.5 * gravity * t.jumpMinTime * t.jumpMinTime;
  const rest = Math.max(0, t.hopHeight - early);
  const jumpCutSpeed = Math.sqrt(2 * gravity * rest);
  return { gravity, jumpSpeed, jumpCutSpeed };
}
