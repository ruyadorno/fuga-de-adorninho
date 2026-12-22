// Scenario 3, the test trail: one of each combo of the forest, then the long phrase of the
// sketches. It is not part of the game: `?level=3-0` opens it, for trying the feel of the
// dive, the hammock and the vine before the phases are laid out.
//
//   node tools/levels/build-3-0.mjs
//
// Writes public/assets/levels/3-0.json, a Tiled map.
import { HIGH, JungleBuilder, LOW } from './jungle.mjs';
import { G } from './tiled.mjs';

const L = new JungleBuilder('3-0', 4100, 46);
const pao = (list) => list.forEach(([x, up]) => L.pao(x, G - up));

// ---------- the trail, cut by three rivers ----------
L.floor(-64, 1136);
L.floor(1296, 2992); // the first river: a hammock, a vine, and two backs to land on if it goes wrong
L.floor(3144, 3560); // the river of the long phrase
L.floor(3740, 4300); // the last one is crossed on a capybara and a caiman

L.mark('spawn', 48);
L.mark('finish', 3920);
for (const x of [330, 640, 1316, 1400, 1570, 1800, 2030, 3160, 3480]) L.mark('checkpoint', x);
L.scenery('placa-trilha', 84).scenery('placa-praia', 3884);
L.mark('hint:dive', 96).mark('hint:hammock', 936).mark('hint:vine', 1118).mark('hint:rotten', 1590);

// ================= ONE AT A TIME =================

// --- the dive: off the end of a fallen trunk, with the bread going straight down
L.stand('trunk', 150);
pao([[168, 34], [188, 34], [208, 34], [228, 26], [234, 12]]);
L.way('122:jump 228:duck 244:up');

// --- thread the needle: the same dive, and stay low under the nest
L.stand('trunk', 400);
pao([[418, 34], [438, 34], [458, 34], [476, 24], [484, 10], [504, 8], [520, 8]]);
L.bough(486, 48).hazard('marimbondos', 500);
L.way('372:jump 478:duck 536:up');

// --- fungus stairs: six hops to the top floor
L.stairs(690).bough(762, 80, LOW);
L.stairs(852, 60).bough(924, 112, HIGH);
pao([[701, 30], [737, 46], [782, 58], [806, 58], [863, 74], [899, 90], [950, 102], [968, 102], [986, 102]]);
L.scenery('mico', 944, HIGH);
L.way('668:hop 708:hop 744:hop 834:hop 872:hop 908:hop');

// --- the hammock and the vine: a dive from the top bough, thrown up to the vine, across the river
L.stand('hammock', 1078);
L.life(1138, 124);
pao([[1058, 92], [1072, 70], [1084, 46], [1160, 100], [1182, 84], [1204, 76]]);
L.vine(1204, 100);
L.stand('capybara', 1160).stand('caiman', 1228);
L.way('1030:hop 1072:duck 1128:up v22:go');

// --- a second hammock on the ground: a plain bounce gets the bread, a dive gets the flower
L.stand('hammock', 1470);
pao([[1491, 50], [1491, 66], [1491, 98]]);
L.hibiscus(1491, 128);
L.way('1420:jump 1462:duck 1500:up');

// --- break through: the bough holds a step, a dive goes through to what is under it
L.bough(1600, 80, LOW).rotten(1704, LOW);
L.scenery('tucano', 1644, LOW);
pao([[1622, 58], [1640, 58], [1658, 58], [1732, 52], [1734, 30], [1738, 10]]);
L.hibiscus(1746, 14);
L.way('1678:jump 1724:duck 1766:up');

// --- a snake to hop, and the hollow trunk: slide through it
L.hazard('jararaca', 1816);
L.stand('trunk-hollow', 1880);
pao([[1896, 9], [1912, 9], [1928, 9], [1944, 9]]);
L.way('1808:hop 1862:duck 1966:up');

// ================= THE LONG PHRASE =================
// Roots, trunk, needle, stairs, hammock dive, vine, rotten bough: fourteen seconds with no place to stop.
const P = 1980; // where the phrase begins
for (const x of [140, 212, 284]) L.hazard('root', P + x);
pao([0, 1, 2].map((k) => [P + 153 + 72 * k, 26]));
L.stand('trunk', P + 372);
pao([[P + 390, 34], [P + 410, 34], [P + 430, 34], [P + 448, 24], [P + 456, 10], [P + 478, 8], [P + 492, 8]]);
L.bough(P + 458, 48).hazard('marimbondos', P + 472);
L.stairs(P + 562).bough(P + 634, 80, LOW);
L.stairs(P + 724, 60).bough(P + 796, 112, HIGH);
pao([[P + 573, 30], [P + 609, 46], [P + 660, 58], [P + 680, 58], [P + 735, 74], [P + 771, 90]]);
pao([0, 1, 2, 3].map((k) => [P + 820 + 18 * k, HIGH + 14]));
L.scenery('mico', P + 804, HIGH);
L.stand('hammock', P + 950);
pao([[P + 930, 92], [P + 944, 70], [P + 956, 46]]);
L.vine(P + 1076, 100);
L.stand('capybara', P + 1033).stand('caiman', P + 1100);
L.bough(P + 1246, 80, LOW).rotten(P + 1350, LOW);
L.scenery('tucano', P + 1290, LOW);
pao([0, 1, 2].map((k) => [P + 1268 + 18 * k, LOW + 14]));
pao([[P + 1378, 52], [P + 1380, 30], [P + 1384, 10]]);
L.hibiscus(P + 1392, 14);
L.way(`${P + 132}:hop ${P + 204}:hop ${P + 276}:hop ${P + 344}:jump ${P + 450}:duck ${P + 508}:up`);
L.way(`${P + 540}:hop ${P + 580}:hop ${P + 616}:hop ${P + 706}:hop ${P + 744}:hop ${P + 780}:hop`);
L.way(`${P + 902}:hop ${P + 944}:duck ${P + 1000}:up v22:go ${P + 1324}:jump ${P + 1370}:duck ${P + 1412}:up`);

// ================= THE RIVER ON FOOT =================
// A long jump to the capybara's back, on to the caiman, and off it before it goes under.
L.stand('capybara', 3592).stand('caiman', 3680);
pao([[3576, 40], [3611, 44], [3642, 60], [3701, 40], [3730, 52]]);
L.way('3550:jump 3623:jump 3716:jump');

L.write(new URL('../../public/assets/levels/3-0.json', import.meta.url));
