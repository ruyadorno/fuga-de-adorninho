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
  startLives: 3,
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
  scoreTimeBonusPerSecond: 200, // for each second under the phase's par time
  scoreLifeBonus: 1000,

  // --- simulation ---
  step: 1 / 120,
} as const;

export type Tuning = typeof TUNING;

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
