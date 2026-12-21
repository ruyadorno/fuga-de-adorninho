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
  // src/game/sim.ts), so a clean phase is worth far more than a scraped one. A game
  // continued after a game over starts its score again from zero: finishing the story is
  // always possible, a place on the board has to be earned in one go.
  scoreLifeBonus: 1000,

  // --- hints ---
  paoHint: 5.5, // seconds the first phase names the pão de queijo

  // --- simulation ---
  step: 1 / 120,
} as const;

export type Tuning = typeof TUNING;

/** The helicopter boss of Scenario 1: what it throws, how fast, and how long the claw stays stuck. */
export const BOSS = {
  hp: 3,
  /** How far ahead of Adorninho thrown things and the claw come down. */
  ahead: 165,
  /** How far ahead of him the helicopter's winch hovers. Its tail must stay in the view. */
  hover: 128,
  /** Adorninho sits further left in this fight, to leave room for the helicopter. */
  cameraLead: 40,
  /** How fast thrown things travel toward him, on top of his own running. */
  throwSpeed: 46,
  /** Seconds a thrown thing takes to come down to its lane. */
  throwDrop: 0.42,
  intro: 2.6,
  clawDrop: 0.65,
  clawStuck: 2.6,
  /** Seconds the helicopter reels after an opening. */
  reel: 1.8,
  /** What is thrown in each round, and the seconds between throws. */
  rounds: [
    { throws: ['stapler', 'folder', 'stapler'], gap: 1.45 },
    { throws: ['folder', 'stapler', 'stapler', 'folder'], gap: 1.15 },
    { throws: ['stapler', 'folder', 'stapler', 'folder', 'folder', 'stapler'], gap: 0.95 },
  ],
  /** Room under a folder: a slide fits, a run does not. */
  duckClearance: 26,
  /** Game pixels of shuffled street behind the fight: five minutes of running before it settles into one place. */
  streetLength: 30_000,
  scoreOpening: 2000,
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
  /** A mattress throws him this many times as high as a full jump. */
  mattressBounce: 1.5,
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
