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

const L = new LevelBuilder('1-1', 7520, 79);
L.floor(-64, 7720);

L.mark('spawn', 48);
L.mark('finish', 7280);
L.mark('checkpoint', 2996);
L.mark('checkpoint', 4730);
L.mark('checkpoint', 5802);

/** Pão de queijo along the top of something he can stand on. */
const crumbs = (x, count, up) => L.paoRow(x, count, up + 14);

// ================= OPEN-PLAN OFFICE =================
L.place('office', 0);
L.scenery('own-desk', 20);
// Nothing stands in his way for as long as the first words of the game are up (TUNING.paoHint): six
// seconds at a run, with the pão de queijo they speak of to take on the way.
L.paoRow(140, 6);
L.paoRow(300, 6);
L.paoRow(460, 6);

// --- jumps only
L.hazard('file-box', 620).paoArc(606, 44, 30, 4);
L.hazard('plant', 770).paoArc(752, 52, 42, 5);
L.hazard('desk', 920).paoRow(928, 3, 24 + 12);
L.pao(956, 204 - 74); // a hint above the desk, within a jump from its top...
L.hibiscus(956, 112); // ...and the first hibiscus: a full jump from the desk top
L.hazard('file-box', 1090).hazard('file-box', 1107).paoArc(1076, 62, 46, 5);

// --- ducks only
L.paoRow(1220, 3);
L.hazard('lamp', 1300).paoRow(1284, 4, 8);
L.hazard('lamp', 1420).paoRow(1404, 4, 8);
L.hazard('cabinet', 1550).paoRow(1534, 5, 8);
L.hazard('printer', 1700).paoRow(1690, 5, 8);

// --- the first way up: a cabinet, a bookcase, a long shelf. It skips the rolling chair.
L.perch('cabinet-low', 1796);
L.perch('bookcase', 1842);
L.perch('shelf', 1890, MID).perch('shelf', 1938, MID);
L.paoRow(1802, 2, 24 + 14);
crumbs(1850, 9, MID);

// --- both mixed. The low road under the shelf has the rolling chair and no pão.
L.hazard('rolling-chair', 2020);
L.hazard('lamp', 2120).paoRow(2104, 4, 8);
L.hazard('desk', 2240).paoRow(2248, 3, 24 + 12);
L.hazard('coworker', 2460).paoArc(2380, 56, 46, 5);
L.hazard('coworker-high', 2650).paoRow(2582, 4, 8);
L.hazard('file-box', 2760).paoArc(2746, 44, 30, 4);
L.hazard('lamp', 2880).paoRow(2864, 4, 8);

// ================= CORRIDOR =================
L.scenery('partition', 2960);
L.place('corridor', 2960);
L.paoRow(3010, 5);

// --- pairs: one answer straight after another
L.hazard('file-box', 3120).paoArc(3106, 44, 30, 4);
L.hazard('lamp', 3204).paoRow(3188, 4, 8);
L.hazard('plant', 3330).paoArc(3312, 52, 42, 5);
L.hazard('coworker-high', 3550).paoRow(3470, 4, 8);
L.hazard('printer', 3630).paoRow(3620, 5, 8);
L.hazard('rolling-chair', 3880).paoArc(3790, 50, 34, 4);

// --- the archive: three floors. Low road, shelves in the middle, and a top shelf walk.
L.perch('cabinet-low', 3920);
L.perch('bookcase', 3970);
L.perch('shelf', 4018, MID).perch('shelf', 4066, MID);
L.perch('bookcase-tall', 4140); // a jump up from the end of the middle shelf
L.perch('shelf', 4188, TOP).perch('shelf', 4236, TOP).perch('shelf', 4284, TOP);
L.perch('shelf', 4372, TOP).perch('shelf', 4420, TOP); // after a gap to jump
L.perch('shelf', 4220, MID).perch('shelf', 4268, MID); // a second way up for whoever missed the first
L.paoRow(3926, 2, 24 + 14);
crumbs(3978, 9, MID);
crumbs(4148, 12, TOP);
L.paoArc(4336, 32, 14, 3, TOP + 24);
crumbs(4380, 6, TOP);
L.life(4510, TOP + 58); // the extra life: a full jump off the very end of the top shelf
// one more shelf further on, and the second hibiscus a full jump above it
L.perch('shelf', 4536, MID);
crumbs(4544, 3, MID);
L.hibiscus(4560, MID + 70);
// the low road under it all, with no pão. Nothing stands where a drop from a shelf lands.
L.hazard('file-box', 4010);
L.hazard('plant', 4090);
L.hazard('coworker', 4310);
L.hazard('file-box', 4656).hazard('file-box', 4673).paoArc(4642, 62, 46, 5);

// --- desk hopping, then the mixed run to the lift
L.paoRow(4720, 4);
L.hazard('desk', 4790).paoRow(4798, 3, 24 + 12);
L.hazard('desk', 4872).paoRow(4880, 3, 24 + 12);
L.paoArc(4828, 50, 24, 3, 24 + 22);
L.hazard('cabinet', 5020).paoRow(5004, 5, 8);
L.hazard('coworker', 5220).paoArc(5140, 56, 46, 5);
L.hazard('coworker-high', 5380).paoRow(5310, 4, 8);
L.hazard('file-box', 5440).paoArc(5426, 44, 30, 4);

// --- the first sprint gate: the lift is closing
L.scenery('sprint-sign', 5550, 44);
L.scenery('exit-sign', 5650);
L.paoRow(5590, 9, 14, 18);
L.hazard('elevator', 5740);

// ================= LOBBY =================
L.place('lobby', 5780);
L.paoRow(5850, 5);
L.scenery('flag-pair', 5930, 7); // the one pair of flags in the building, on poles against the wall
L.hazard('wet-sign', 6010).paoArc(5994, 44, 30, 4);
L.hazard('plant', 6150).paoArc(6132, 52, 42, 5);
L.scenery('sprint-sign', 6190, 44);
L.paoRow(6230, 8, 14, 18);
L.hazard('turnstile', 6380);
L.hazard('coworker-high', 6570).paoRow(6500, 4, 8);
// a sofa to land on, and the third hibiscus: a sprint jump off its far end
L.hazard('sofa', 6680).paoRow(6690, 3, 20 + 12);
L.paoArc(6740, 90, 62, 5, 40);
L.hibiscus(6795, 108);
L.hazard('wet-sign', 6880);
L.scenery('sprint-sign', 6830, 44);
L.paoRow(6900, 6, 14, 18);
L.hazard('turnstile', 7020);

// ================= OUT OF THE DOOR =================
L.scenery('glass-doors', 7160);
L.place('street', 7160);
L.paoRow(7190, 5);

L.write(new URL('../../public/assets/levels/1-1.json', import.meta.url));
