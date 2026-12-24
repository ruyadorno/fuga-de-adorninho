// Scenario 1, Phase 1: out of the office. The open-plan floor, the back corridor,
// the lift down, the lobby, and out through the glass doors.
//
//   node tools/levels/build-1-1.mjs
//
// Writes public/assets/levels/1-1.json, a Tiled map. This script seeded the level; from
// here it can be edited either here or by hand in the Tiled editor (then stop running this).
//
// The phase teaches one move at a time: jumps only, then ducks only, then both mixed.
// The corridor adds floors: furniture with a pale top can be climbed, and the best
// things (the second hibiscus, the extra life) are up there.
//
// Where the way forks, the pão de queijo are on the upper branch only, so that one run can
// take every one of them (the sticker "Café da manhã"). `node tools/levels/every-pao.mjs 1-1`
// finds that run and writes it down for tests/every-pao.test.ts.
import { LevelBuilder } from './tiled.mjs';

const MID = 44; // the middle floor: bookcase tops and low shelves
const TOP = 88; // the top floor

const L = new LevelBuilder('1-1', 7200, 76);
L.floor(-64, 7400);

L.mark('spawn', 48);
L.mark('finish', 6960);
L.mark('checkpoint', 2676);
L.mark('checkpoint', 4410);
L.mark('checkpoint', 5482);

/** Pão de queijo along the top of something he can stand on. */
const crumbs = (x, count, up) => L.paoRow(x, count, up + 14);

// ================= OPEN-PLAN OFFICE =================
L.place('office', 0);
L.scenery('own-desk', 20);
L.paoRow(140, 6);

// --- jumps only
L.hazard('file-box', 300).paoArc(286, 44, 30, 4);
L.hazard('plant', 450).paoArc(432, 52, 42, 5);
L.hazard('desk', 600).paoRow(608, 3, 24 + 12);
L.pao(636, 204 - 74); // a hint above the desk, within a jump from its top...
L.hibiscus(636, 112); // ...and the first hibiscus: a full jump from the desk top
L.hazard('file-box', 770).hazard('file-box', 787).paoArc(756, 62, 46, 5);

// --- ducks only
L.paoRow(900, 3);
L.hazard('lamp', 980).paoRow(964, 4, 8);
L.hazard('lamp', 1100).paoRow(1084, 4, 8);
L.hazard('cabinet', 1230).paoRow(1214, 5, 8);
L.hazard('printer', 1380).paoRow(1370, 5, 8);

// --- the first way up: a cabinet, a bookcase, a long shelf. It skips the rolling chair.
L.perch('cabinet-low', 1476);
L.perch('bookcase', 1522);
L.perch('shelf', 1570, MID).perch('shelf', 1618, MID);
L.paoRow(1482, 2, 24 + 14);
crumbs(1530, 9, MID);

// --- both mixed. The low road under the shelf has the rolling chair and no pão.
L.hazard('rolling-chair', 1700);
L.hazard('lamp', 1800).paoRow(1784, 4, 8);
L.hazard('desk', 1920).paoRow(1928, 3, 24 + 12);
L.hazard('coworker', 2140).paoArc(2060, 56, 46, 5);
L.hazard('coworker-high', 2330).paoRow(2262, 4, 8);
L.hazard('file-box', 2440).paoArc(2426, 44, 30, 4);
L.hazard('lamp', 2560).paoRow(2544, 4, 8);

// ================= CORRIDOR =================
L.scenery('partition', 2640);
L.place('corridor', 2640);
L.paoRow(2690, 5);

// --- pairs: one answer straight after another
L.hazard('file-box', 2800).paoArc(2786, 44, 30, 4);
L.hazard('lamp', 2884).paoRow(2868, 4, 8);
L.hazard('plant', 3010).paoArc(2992, 52, 42, 5);
L.hazard('coworker-high', 3230).paoRow(3150, 4, 8);
L.hazard('printer', 3310).paoRow(3300, 5, 8);
L.hazard('rolling-chair', 3560).paoArc(3470, 50, 34, 4);

// --- the archive: three floors. Low road, shelves in the middle, and a top shelf walk.
L.perch('cabinet-low', 3600);
L.perch('bookcase', 3650);
L.perch('shelf', 3698, MID).perch('shelf', 3746, MID);
L.perch('bookcase-tall', 3820); // a jump up from the end of the middle shelf
L.perch('shelf', 3868, TOP).perch('shelf', 3916, TOP).perch('shelf', 3964, TOP);
L.perch('shelf', 4052, TOP).perch('shelf', 4100, TOP); // after a gap to jump
L.perch('shelf', 3900, MID).perch('shelf', 3948, MID); // a second way up for whoever missed the first
L.paoRow(3606, 2, 24 + 14);
crumbs(3658, 9, MID);
crumbs(3828, 12, TOP);
L.paoArc(4016, 32, 14, 3, TOP + 24);
crumbs(4060, 6, TOP);
L.life(4190, TOP + 58); // the extra life: a full jump off the very end of the top shelf
// one more shelf further on, and the second hibiscus a full jump above it
L.perch('shelf', 4216, MID);
crumbs(4224, 3, MID);
L.hibiscus(4240, MID + 70);
// the low road under it all, with no pão. Nothing stands where a drop from a shelf lands.
L.hazard('file-box', 3690);
L.hazard('plant', 3770);
L.hazard('coworker', 3990);
L.hazard('file-box', 4336).hazard('file-box', 4353).paoArc(4322, 62, 46, 5);

// --- desk hopping, then the mixed run to the lift
L.paoRow(4400, 4);
L.hazard('desk', 4470).paoRow(4478, 3, 24 + 12);
L.hazard('desk', 4552).paoRow(4560, 3, 24 + 12);
L.paoArc(4508, 50, 24, 3, 24 + 22);
L.hazard('cabinet', 4700).paoRow(4684, 5, 8);
L.hazard('coworker', 4900).paoArc(4820, 56, 46, 5);
L.hazard('coworker-high', 5060).paoRow(4990, 4, 8);
L.hazard('file-box', 5120).paoArc(5106, 44, 30, 4);

// --- the first sprint gate: the lift is closing
L.scenery('sprint-sign', 5230, 44);
L.scenery('exit-sign', 5330);
L.paoRow(5270, 9, 14, 18);
L.hazard('elevator', 5420);

// ================= LOBBY =================
L.place('lobby', 5460);
L.paoRow(5530, 5);
L.scenery('flag-pair', 5610, 7); // the one pair of flags in the building, on poles against the wall
L.hazard('wet-sign', 5690).paoArc(5674, 44, 30, 4);
L.hazard('plant', 5830).paoArc(5812, 52, 42, 5);
L.scenery('sprint-sign', 5870, 44);
L.paoRow(5910, 8, 14, 18);
L.hazard('turnstile', 6060);
L.hazard('coworker-high', 6250).paoRow(6180, 4, 8);
// a sofa to land on, and the third hibiscus: a sprint jump off its far end
L.hazard('sofa', 6360).paoRow(6370, 3, 20 + 12);
L.paoArc(6420, 90, 62, 5, 40);
L.hibiscus(6475, 108);
L.hazard('wet-sign', 6560);
L.scenery('sprint-sign', 6510, 44);
L.paoRow(6580, 6, 14, 18);
L.hazard('turnstile', 6700);

// ================= OUT OF THE DOOR =================
L.scenery('glass-doors', 6840);
L.place('street', 6840);
L.paoRow(6870, 5);

L.write(new URL('../../public/assets/levels/1-1.json', import.meta.url));
